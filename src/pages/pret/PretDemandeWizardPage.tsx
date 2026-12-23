import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type {
    AmortizationPreview,
    CatalogDetail,
    UploadedFileResponse,
    WizardStepItem,
} from '../../model/pret/pretFrontTypes';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatDateFr,
    formatDh,
    getWizardDraftKey,
    repaymentModeLabel,
    resolveSelectedVersionId,
} from './pretFrontUtils';

export const PretDemandeWizardPage: React.FC = () => {
    const location = useLocation();
    const versionId = resolveSelectedVersionId((location.state as any)?.versionId);
    const navigate = useNavigate();
    const { refreshAll } = usePretFront();

    const [detail, setDetail] = useState<CatalogDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [stepIdx, setStepIdx] = useState(0);
    const [maxReachedStep, setMaxReachedStep] = useState(0);
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    const [saveToast, setSaveToast] = useState<string | null>(null);
    const [stepError, setStepError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const stepperViewportRef = useRef<HTMLDivElement | null>(null);
    const activeStepElRef = useRef<HTMLDivElement | null>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    // Dynamic form state
    const [requestedAmount, setRequestedAmount] = useState<number>(0);
    const [selectedRangeId, setSelectedRangeId] = useState<number | null>(null);
    const [declaredBaseAmount, setDeclaredBaseAmount] = useState<number>(0);
    const [instalments, setInstalments] = useState<number>(12);
    const [repaymentMode, setRepaymentMode] = useState<string>('PRIME');
    const [purpose, setPurpose] = useState<string>('');

    // Notary fields
    const [notarySurname, setNotarySurname] = useState('');
    const [notaryGivenName, setNotaryGivenName] = useState('');
    const [notaryEmail, setNotaryEmail] = useState('');
    const [notaryPhone, setNotaryPhone] = useState('');
    const [notaryAddress, setNotaryAddress] = useState('');
    const [notaryRib, setNotaryRib] = useState('');
    const [notaryDocFile, setNotaryDocFile] = useState<UploadedFileResponse | null>(null);
    const [uploadingNotaryDoc, setUploadingNotaryDoc] = useState(false);

    // Custom parameters (code -> value)
    const [customValues, setCustomValues] = useState<Record<string, string>>({});

    // Uploaded files (requiredDocumentId -> UploadedFileResponse)
    const [uploadedDocs, setUploadedDocs] = useState<Record<number, UploadedFileResponse>>({});
    const [uploadingDocId, setUploadingDocId] = useState<number | null>(null);

    // Consents (stepType -> boolean)
    const [consents, setConsents] = useState<Record<string, boolean>>({});

    // Amortization simulation
    const [simulation, setSimulation] = useState<AmortizationPreview | null>(null);
    const [simLoading, setSimLoading] = useState(false);

    // Draft persistence guard
    const draftHydratedRef = useRef(false);

    useEffect(() => {
        if (!versionId) return;
        let active = true;
        draftHydratedRef.current = false;
        const load = async () => {
            setLoading(true);
            setLoadError(null);
            try {
                const data = await pretFrontApi.getCatalogDetail(Number(versionId));
                if (!active) return;
                setDetail(data);

                const allMatching =
                    data.matchingFormulas && data.matchingFormulas.length > 0
                        ? data.matchingFormulas
                        : data.resolvedFormula
                        ? [data.resolvedFormula]
                        : [];
                let chosenFormula = allMatching[0] || data.resolvedFormula || null;

                let initAmount = 0;
                let initBase = 0;
                if (chosenFormula) {
                    if (
                        chosenFormula.calculationMode === 'FIXED' ||
                        chosenFormula.calculationMode === 'RANGE'
                    ) {
                        initAmount = Number(chosenFormula.minAmount || 0);
                    } else {
                        initBase = 2000;
                    }
                }

                const findPoolForRange = (rId?: number | null) => {
                    const linked =
                        rId != null
                            ? (data.repaymentOptions || []).filter((o) => o.rangeId === rId)
                            : [];
                    if (linked.length > 0) return linked;
                    const globals = (data.repaymentOptions || []).filter((o) => o.rangeId == null);
                    return globals.length > 0 ? globals : data.repaymentOptions || [];
                };

                let firstRep = findPoolForRange(chosenFormula?.rangeId)[0];
                let initRepMode = firstRep ? firstRep.mode : 'PRIME';
                let initInst = firstRep ? firstRep.maxInstalments : 12;

                const defaults: Record<string, string> = {};
                (data.customParameters || []).forEach((cp) => {
                    if (cp.category === 'SAISIE' && cp.defaultValue) {
                        defaults[cp.code] = cp.defaultValue;
                    }
                });

                let restoredStep = 0;
                let restoredMaxReached = 0;
                let restoredSavedAt: number | null = null;
                let restoredCustom = defaults;
                let restoredDocs: Record<number, UploadedFileResponse> = {};
                let restoredConsents: Record<string, boolean> = {};
                let restoredPurpose = '';
                let restoredNotary = {
                    surname: '',
                    givenName: '',
                    email: '',
                    phone: '',
                    address: '',
                    rib: '',
                };

                try {
                    const rawDraft = localStorage.getItem(
                        getWizardDraftKey(data.memberProfile.matricule, data.prestation.versionId)
                    );
                    if (rawDraft) {
                        const parsed = JSON.parse(rawDraft);
                        if (typeof parsed.selectedRangeId === 'number') {
                            const matched = allMatching.find(
                                (f) => f.rangeId === parsed.selectedRangeId
                            );
                            if (matched) {
                                chosenFormula = matched;
                                firstRep = findPoolForRange(matched.rangeId)[0];
                                if (firstRep) {
                                    initRepMode = firstRep.mode;
                                    initInst = firstRep.maxInstalments;
                                }
                            }
                        }
                        const maxStep = Math.max(0, (data.frontSteps || []).length - 1);
                        if (typeof parsed.stepIdx === 'number') {
                            restoredStep = Math.min(Math.max(0, parsed.stepIdx), maxStep);
                        }
                        if (typeof parsed.maxReachedStep === 'number') {
                            restoredMaxReached = Math.min(
                                Math.max(restoredStep, parsed.maxReachedStep),
                                maxStep
                            );
                        } else {
                            restoredMaxReached = restoredStep;
                        }
                        if (typeof parsed.updatedAt === 'number') {
                            restoredSavedAt = parsed.updatedAt;
                        }
                        if (typeof parsed.requestedAmount === 'number' && parsed.requestedAmount > 0) {
                            initAmount = parsed.requestedAmount;
                        }
                        if (
                            typeof parsed.declaredBaseAmount === 'number' &&
                            parsed.declaredBaseAmount > 0
                        ) {
                            initBase = parsed.declaredBaseAmount;
                        }
                        const repPool = findPoolForRange(chosenFormula?.rangeId);
                        if (typeof parsed.repaymentMode === 'string' && parsed.repaymentMode) {
                            const validRep = repPool.find((o) => o.mode === parsed.repaymentMode);
                            if (validRep) {
                                initRepMode = validRep.mode;
                                if (typeof parsed.instalments === 'number') {
                                    initInst = Math.min(
                                        Math.max(validRep.minInstalments, parsed.instalments),
                                        validRep.maxInstalments
                                    );
                                }
                            }
                        } else if (typeof parsed.instalments === 'number' && firstRep) {
                            initInst = Math.min(
                                Math.max(firstRep.minInstalments, parsed.instalments),
                                firstRep.maxInstalments
                            );
                        }
                        if (typeof parsed.purpose === 'string') restoredPurpose = parsed.purpose;
                        if (parsed.customValues && typeof parsed.customValues === 'object') {
                            restoredCustom = { ...defaults, ...parsed.customValues };
                        }
                        if (parsed.uploadedDocs && typeof parsed.uploadedDocs === 'object') {
                            restoredDocs = parsed.uploadedDocs;
                        }
                        if (parsed.consents && typeof parsed.consents === 'object') {
                            restoredConsents = parsed.consents;
                        }
                        if (parsed.notary && typeof parsed.notary === 'object') {
                            restoredNotary = { ...restoredNotary, ...parsed.notary };
                        }
                    }
                } catch {
                    // ignore malformed draft
                }

                setSelectedRangeId(chosenFormula?.rangeId ?? null);
                setStepIdx(restoredStep);
                setMaxReachedStep(restoredMaxReached);
                setLastSavedAt(restoredSavedAt);
                setRequestedAmount(initAmount);
                setDeclaredBaseAmount(initBase);
                setRepaymentMode(initRepMode);
                setInstalments(initInst);
                setPurpose(restoredPurpose);
                setCustomValues(restoredCustom);
                setUploadedDocs(restoredDocs);
                setConsents(restoredConsents);
                setNotarySurname(restoredNotary.surname);
                setNotaryGivenName(restoredNotary.givenName);
                setNotaryEmail(restoredNotary.email);
                setNotaryPhone(restoredNotary.phone);
                setNotaryAddress(restoredNotary.address);
                setNotaryRib(restoredNotary.rib);
                draftHydratedRef.current = true;
            } catch (err) {
                if (active) setLoadError(extractFrontPretError(err));
            } finally {
                if (active) setLoading(false);
            }
        };
        load();
        return () => {
            active = false;
        };
    }, [versionId]);

    // Persist helper (used both on auto-save and explicit "Enregistrer" / "Suivant")
    const persistDraft = useCallback(
        (overrideStepIdx?: number, overrideMaxReached?: number, explicit = false) => {
            if (!detail) return false;
            const now = Date.now();
            const nextStep = overrideStepIdx ?? stepIdx;
            const nextMax = Math.max(overrideMaxReached ?? maxReachedStep, nextStep);
            try {
                const key = getWizardDraftKey(
                    detail.memberProfile.matricule,
                    detail.prestation.versionId
                );
                const prevRaw = localStorage.getItem(key);
                const prevExplicit = prevRaw ? Boolean(JSON.parse(prevRaw).savedExplicitly) : false;
                localStorage.setItem(
                    key,
                    JSON.stringify({
                        stepIdx: nextStep,
                        maxReachedStep: nextMax,
                        savedExplicitly: explicit || prevExplicit || nextStep > 0,
                        selectedRangeId,
                        requestedAmount,
                        declaredBaseAmount,
                        instalments,
                        repaymentMode,
                        purpose,
                        customValues,
                        uploadedDocs,
                        consents,
                        notary: {
                            surname: notarySurname,
                            givenName: notaryGivenName,
                            email: notaryEmail,
                            phone: notaryPhone,
                            address: notaryAddress,
                            rib: notaryRib,
                        },
                        updatedAt: now,
                    })
                );
                setLastSavedAt(now);
                return true;
            } catch {
                return false;
            }
        },
        [
            detail,
            stepIdx,
            maxReachedStep,
            selectedRangeId,
            requestedAmount,
            declaredBaseAmount,
            instalments,
            repaymentMode,
            purpose,
            customValues,
            uploadedDocs,
            consents,
            notarySurname,
            notaryGivenName,
            notaryEmail,
            notaryPhone,
            notaryAddress,
            notaryRib,
        ]
    );

    // Auto-save wizard progress
    useEffect(() => {
        if (!detail || !draftHydratedRef.current) return;
        persistDraft();
    }, [detail, persistDraft]);

    // Update horizontal stepper scroll arrows & keep active step centered
    const updateScrollArrows = useCallback(() => {
        const el = stepperViewportRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 8);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    }, []);

    useEffect(() => {
        updateScrollArrows();
        window.addEventListener('resize', updateScrollArrows);
        return () => window.removeEventListener('resize', updateScrollArrows);
    }, [updateScrollArrows, detail?.frontSteps.length]);

    useEffect(() => {
        if (activeStepElRef.current) {
            activeStepElRef.current.scrollIntoView({
                behavior: 'smooth',
                inline: 'center',
                block: 'nearest',
            });
        }
        const timer = setTimeout(updateScrollArrows, 260);
        return () => clearTimeout(timer);
    }, [stepIdx, updateScrollArrows]);

    const steps: WizardStepItem[] = detail?.frontSteps || [];
    const currentStep: WizardStepItem | null = steps[stepIdx] || null;
    const matchingFormulas = useMemo(() => {
        if (!detail) return [];
        if (detail.matchingFormulas && detail.matchingFormulas.length > 0) {
            return detail.matchingFormulas;
        }
        return detail.resolvedFormula ? [detail.resolvedFormula] : [];
    }, [detail]);

    const formula = useMemo(() => {
        if (matchingFormulas.length === 0) return null;
        return matchingFormulas.find((f) => f.rangeId === selectedRangeId) || matchingFormulas[0];
    }, [matchingFormulas, selectedRangeId]);

    const isDon = (formula?.benefitKind || detail?.prestation.nature) === 'DON';
    const calcMode = (formula?.calculationMode || 'RANGE').toUpperCase();

    const formulaRepayments = useMemo(() => {
        if (!detail || isDon) return [];
        const linked = formula?.rangeId
            ? detail.repaymentOptions.filter((o) => o.rangeId === formula.rangeId)
            : [];
        if (linked.length > 0) return linked;
        const globals = detail.repaymentOptions.filter((o) => o.rangeId == null);
        return globals.length > 0 ? globals : detail.repaymentOptions;
    }, [detail, formula, isDon]);

    const activeRepayment = useMemo(() => {
        if (formulaRepayments.length === 0) return null;
        return (
            formulaRepayments.find((o) => o.mode === repaymentMode) ||
            formulaRepayments[0] ||
            null
        );
    }, [formulaRepayments, repaymentMode]);

    const formatStepLabel = (step: WizardStepItem): string => {
        const st = (step.stepType || '').toUpperCase();
        if (st === 'AMOUNT_CHOICE') {
            return 'Choix du montant';
        }
        return (step.label || '').replace(/\s*\([^)]*DH[^)]*\)/gi, '').trim() || step.label;
    };

    const handleSelectFormula = (nextFormula: (typeof matchingFormulas)[number]) => {
        setSelectedRangeId(nextFormula.rangeId);
        setRequestedAmount(Number(nextFormula.minAmount || 0));
        if (detail) {
            const linked = detail.repaymentOptions.filter((o) => o.rangeId === nextFormula.rangeId);
            const pool =
                linked.length > 0
                    ? linked
                    : detail.repaymentOptions.filter((o) => o.rangeId == null);
            const chosenRep = pool.find((o) => o.mode === repaymentMode) || pool[0];
            if (chosenRep) {
                setRepaymentMode(chosenRep.mode);
                setInstalments(chosenRep.maxInstalments);
            }
        }
    };

    const phase1Docs = useMemo(
        () => (detail?.requiredDocuments || []).filter((d) => d.documentPhase !== 'PHASE_2'),
        [detail]
    );
    const phase2Docs = useMemo(
        () => (detail?.requiredDocuments || []).filter((d) => d.documentPhase === 'PHASE_2'),
        [detail]
    );
    const saisieParams = useMemo(
        () => (detail?.customParameters || []).filter((p) => p.category === 'SAISIE'),
        [detail]
    );

    const runSimulation = useCallback(async () => {
        if (!detail || !formula) return;
        setSimLoading(true);
        try {
            const sim = await pretFrontApi.simulate({
                versionId: detail.prestation.versionId,
                rangeId: formula.rangeId ?? null,
                requestedAmount:
                    calcMode === 'RANGE'
                        ? requestedAmount
                        : calcMode === 'FIXED'
                        ? formula.minAmount
                        : null,
                declaredBaseAmount: calcMode === 'PERCENTAGE' ? declaredBaseAmount : null,
                instalments: isDon ? 0 : instalments,
                repaymentMode: isDon ? 'NONE' : activeRepayment?.mode || repaymentMode,
            });
            setSimulation(sim);
        } catch (err) {
            setStepError(extractFrontPretError(err));
        } finally {
            setSimLoading(false);
        }
    }, [
        detail,
        formula,
        calcMode,
        requestedAmount,
        declaredBaseAmount,
        isDon,
        instalments,
        repaymentMode,
        activeRepayment,
    ]);

    useEffect(() => {
        if (!currentStep) return;
        const st = currentStep.stepType.toUpperCase();
        if (st === 'SUMMARY_AMORTIZATION' || st === 'DURATION_CHOICE' || st === 'AMOUNT_DURATION') {
            runSimulation();
        }
    }, [currentStep, runSimulation]);

    const handleUpload = async (
        docId: number,
        file: File | null,
        allowedExts?: string | null,
        maxBytes?: number | null
    ) => {
        if (!file) return;
        setStepError(null);
        if (allowedExts) {
            const exts = allowedExts
                .split(',')
                .map((x) => x.trim().toLowerCase().replace(/^\./, ''))
                .filter(Boolean);
            const fileExt = file.name.split('.').pop()?.toLowerCase() || '';
            if (exts.length > 0 && !exts.includes(fileExt)) {
                setStepError(
                    `Format non autorisé. Extensions acceptées : ${exts.join(', ').toUpperCase()}.`
                );
                return;
            }
        }
        if (maxBytes && file.size > maxBytes) {
            setStepError(
                `Fichier trop volumineux (max ${Math.round(maxBytes / (1024 * 1024))} Mo).`
            );
            return;
        }
        setUploadingDocId(docId);
        try {
            const uploaded = await pretFrontApi.uploadFile(file);
            setUploadedDocs((prev) => ({ ...prev, [docId]: uploaded }));
        } catch (err) {
            setStepError(extractFrontPretError(err));
        } finally {
            setUploadingDocId(null);
        }
    };

    const validateCurrentStep = (): string | null => {
        if (!currentStep || !detail) return null;
        const st = currentStep.stepType.toUpperCase();

        if (st === 'RIB_VALIDATION') {
            const rib = (detail.memberProfile.rib || '').replace(/\s+/g, '');
            if (rib.length < 16) {
                return 'Votre RIB bancaire n’est pas renseigné dans votre profil adhérent.';
            }
        }
        if (st === 'CONTACT_VALIDATION') {
            const p = detail.memberProfile;
            if (!p.email || !p.gsm || !p.adresse) {
                return 'Veuillez mettre à jour vos coordonnées (e-mail, GSM et adresse) dans votre profil avant de continuer.';
            }
        }
        if (st === 'NOTARY_VALIDATION' && currentStep.mandatory) {
            const notaryPhase = (detail.notaryRibPhase || 'CREATION').toUpperCase();
            if (notaryPhase !== 'COMPLEMENT' && !notaryDocFile) {
                return 'Veuillez joindre le scan du RIB du notaire ou de l’engagement notarié.';
            }
        }
        if (st === 'AMOUNT_CHOICE' || st === 'AMOUNT_DURATION') {
            if (calcMode === 'PERCENTAGE' && declaredBaseAmount <= 0) {
                return 'Veuillez saisir le montant du justificatif (supérieur à 0 DH).';
            }
            if (calcMode === 'RANGE' && formula) {
                if (requestedAmount < formula.minAmount || requestedAmount > formula.maxAmount) {
                    return `Le montant doit être compris entre ${formatDh(
                        formula.minAmount
                    )} et ${formatDh(formula.maxAmount)}.`;
                }
            }
        }
        if ((st === 'DURATION_CHOICE' || st === 'AMOUNT_DURATION') && !isDon && activeRepayment) {
            if (
                instalments < activeRepayment.minInstalments ||
                instalments > activeRepayment.maxInstalments
            ) {
                return `Le nombre d’échéances doit être entre ${activeRepayment.minInstalments} et ${activeRepayment.maxInstalments}.`;
            }
            if (simulation && simulation.qcApplicable && simulation.qcCompliant === false) {
                return (
                    simulation.qcMessage ||
                    'Quotité cessible insuffisante après prélèvement de cette échéance. Veuillez augmenter le nombre d’échéances ou réduire le montant.'
                );
            }
        }
        if (st === 'CUSTOM_FIELDS') {
            for (const p of saisieParams) {
                if (p.required && !(customValues[p.code] || '').trim()) {
                    return `Le champ obligatoire « ${p.label} » doit être renseigné.`;
                }
            }
        }
        if (st === 'DOCUMENT_UPLOAD') {
            for (const doc of phase1Docs) {
                if (doc.mandatory && !uploadedDocs[doc.id]) {
                    return `Veuillez téléverser la pièce obligatoire : « ${doc.label} ».`;
                }
            }
        }
        if (st.startsWith('CONSENT_') && currentStep.mandatory) {
            if (!consents[st]) {
                return `Vous devez accepter « ${currentStep.label} » pour continuer.`;
            }
        }
        return null;
    };

    const handleSaveProgress = () => {
        const ok = persistDraft(undefined, undefined, true);
        if (ok) {
            setSaveToast('Votre progression a été enregistrée. Vous pouvez reprendre cette demande à tout moment.');
            setTimeout(() => setSaveToast(null), 3500);
        }
    };

    const handleNext = () => {
        const err = validateCurrentStep();
        if (err) {
            setStepError(err);
            return;
        }
        setStepError(null);
        const nextIdx = Math.min(steps.length - 1, stepIdx + 1);
        const nextMax = Math.max(maxReachedStep, nextIdx);
        persistDraft(nextIdx, nextMax, true);
        setMaxReachedStep(nextMax);
        setStepIdx(nextIdx);
    };

    const handleSubmit = async () => {
        if (!detail || submitting) return;
        const err = validateCurrentStep();
        if (err) {
            setStepError(err);
            return;
        }
        setStepError(null);
        setSubmitting(true);
        try {
            const consentList = steps
                .filter((s) => s.stepType.toUpperCase().startsWith('CONSENT_'))
                .map((s) => ({
                    consentType: s.stepType.toUpperCase(),
                    accepted: Boolean(consents[s.stepType.toUpperCase()]),
                    consentText: s.consentText || s.label,
                }));

            const docLinks = Object.entries(uploadedDocs).map(([reqDocId, file]) => ({
                requiredDocumentId: Number(reqDocId),
                fileId: file.fileId,
            }));

            const created = await pretFrontApi.submitDemande({
                versionId: detail.prestation.versionId,
                rangeId: formula?.rangeId ?? null,
                requestedAmount:
                    calcMode === 'RANGE'
                        ? requestedAmount
                        : calcMode === 'FIXED' && formula
                        ? formula.minAmount
                        : null,
                declaredBaseAmount: calcMode === 'PERCENTAGE' ? declaredBaseAmount : null,
                instalments: isDon ? 0 : instalments,
                repaymentMode: isDon ? 'NONE' : activeRepayment?.mode || repaymentMode,
                purpose: purpose.trim() || customValues['PARAM_1'] || null,
                notarySurname: notarySurname.trim() || null,
                notaryGivenName: notaryGivenName.trim() || null,
                notaryEmail: notaryEmail.trim() || null,
                notaryPhone: notaryPhone.trim() || null,
                notaryAddress: notaryAddress.trim() || null,
                notaryRib: null,
                notaryDocumentFileId: notaryDocFile?.fileId ?? null,
                customParameters: customValues,
                consents: consentList,
                uploadedDocuments: docLinks,
            });

            try {
                localStorage.removeItem(
                    getWizardDraftKey(detail.memberProfile.matricule, detail.prestation.versionId)
                );
            } catch {
                // ignore
            }

            await refreshAll();
            navigate('/pret/mes-demandes/suivi', {
                state: { demandeId: created.summary.id, justSubmitted: true },
            });
        } catch (e) {
            setStepError(extractFrontPretError(e));
        } finally {
            setSubmitting(false);
        }
    };

    const renderFormulaSelector = () => {
        if (matchingFormulas.length <= 1) return null;
        return (
            <div className="pfo-soft-block" style={{ marginBottom: 14 }}>
                <div
                    style={{
                        fontWeight: 700,
                        color: 'var(--fos-navy)',
                        fontSize: 13.5,
                        marginBottom: 10,
                    }}
                >
                    Plusieurs formules sont disponibles pour votre échelle — choisissez votre
                    formule :
                </div>
                <div className="pfo-formula-cards">
                    {matchingFormulas.map((f) => {
                        const isSelected = formula?.rangeId === f.rangeId;
                        const linkedReps = (detail?.repaymentOptions || []).filter(
                            (o) => o.rangeId === f.rangeId
                        );
                        const repSummary =
                            linkedReps.length > 0
                                ? linkedReps
                                      .map(
                                          (r) =>
                                              `${r.mode} : ${r.minInstalments}–${r.maxInstalments} éch.`
                                      )
                                      .join(' · ')
                                : f.maxYears
                                ? `Durée max : ${f.maxYears} ans`
                                : f.maxMonths
                                ? `Durée max : ${f.maxMonths} mois`
                                : '';
                        return (
                            <button
                                key={f.rangeId}
                                type="button"
                                className={`pfo-formula-choice${isSelected ? ' selected' : ''}`}
                                onClick={() => handleSelectFormula(f)}
                            >
                                <strong style={{ color: 'var(--fos-navy)', fontSize: 13.5 }}>
                                    {f.label || `Formule #${f.rangeId}`}
                                </strong>
                                <span
                                    style={{
                                        color: 'var(--fos-pink)',
                                        fontWeight: 700,
                                        fontSize: 13,
                                    }}
                                >
                                    {formatDh(f.minAmount)} — {formatDh(f.maxAmount)}
                                </span>
                                {repSummary && (
                                    <span style={{ color: 'var(--muted)', fontSize: 12 }}>
                                        {repSummary}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderAmountControls = () => {
        if (!formula) return null;
        if (calcMode === 'FIXED') {
            return (
                <>
                    {renderFormulaSelector()}
                    <div className="pfo-soft-block">
                        <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                            {isDon
                                ? 'Montant forfaitaire du Don (attribué selon votre échelle)'
                                : 'Montant fixe du Prêt'}
                        </div>
                        <div
                            style={{
                                fontSize: 26,
                                fontWeight: 700,
                                color: 'var(--fos-pink)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {formatDh(formula.minAmount)}
                        </div>
                    </div>
                </>
            );
        }
        if (calcMode === 'PERCENTAGE') {
            const estimated = Math.round(
                ((declaredBaseAmount || 0) * Number(formula.percentageRate || 0)) / 100
            );
            return (
                <div className="pfo-form-grid">
                    <div className="pfo-field">
                        <label>Montant du justificatif / billet (DH) *</label>
                        <input
                            type="number"
                            min={0}
                            step={50}
                            value={declaredBaseAmount}
                            onChange={(e) =>
                                setDeclaredBaseAmount(Math.max(0, Number(e.target.value) || 0))
                            }
                        />
                    </div>
                    <div className="pfo-soft-block">
                        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                            Prise en charge FOS ({formula.percentageRate} %)
                        </div>
                        <div
                            style={{
                                fontSize: 24,
                                fontWeight: 700,
                                color: 'var(--fos-pink)',
                                marginTop: 4,
                            }}
                        >
                            {formatDh(estimated)}
                        </div>
                    </div>
                </div>
            );
        }

        const stepAmt = Math.max(1, Number(formula.stepAmount || 1000));
        return (
            <>
                {renderFormulaSelector()}
                <div className="pfo-soft-block">
                    <div className="pfo-spread" style={{ marginBottom: 10 }}>
                        <strong style={{ color: 'var(--fos-navy)' }}>Montant souhaité</strong>
                        <strong
                            style={{
                                fontSize: 22,
                                color: 'var(--fos-pink)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {formatDh(requestedAmount)}
                        </strong>
                    </div>
                    <input
                        type="range"
                        className="pfo-range"
                        min={formula.minAmount}
                        max={formula.maxAmount}
                        step={stepAmt}
                        value={requestedAmount}
                        onChange={(e) => setRequestedAmount(Number(e.target.value))}
                    />
                    <div
                        className="pfo-spread"
                        style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}
                    >
                        <span>Min : {formatDh(formula.minAmount)}</span>
                        <span>Palier : {formatDh(stepAmt)}</span>
                        <span>Max : {formatDh(formula.maxAmount)}</span>
                    </div>
                </div>
            </>
        );
    };

    const renderDurationControls = () => {
        if (!activeRepayment) return null;
        const isFixedInst = activeRepayment.minInstalments === activeRepayment.maxInstalments;
        const modeUpper = (activeRepayment.mode || '').toUpperCase();
        const modeLabel =
            modeUpper === 'SALAIRE'
                ? 'Salaire (mensuel)'
                : modeUpper === 'PENSION'
                ? 'Pension (mensuel)'
                : 'Prime (bimestriel)';
        const unitLabel = activeRepayment.frequency === 'MONTHLY' ? 'mois' : 'primes';
        const titleLabel =
            activeRepayment.frequency === 'MONTHLY'
                ? modeUpper === 'SALAIRE'
                    ? 'Nombre de mensualités (Salaire)'
                    : 'Nombre de mensualités (Pension)'
                : 'Nombre d’échéances bimestrielles (Prime)';

        return (
            <div className="pfo-soft-block">
                {formulaRepayments.length > 1 && (
                    <div style={{ marginBottom: 14 }}>
                        <div
                            style={{
                                fontSize: 12.5,
                                fontWeight: 700,
                                color: 'var(--fos-navy)',
                                marginBottom: 8,
                            }}
                        >
                            Mode de prélèvement
                        </div>
                        <div className="pfo-actions">
                            {formulaRepayments.map((opt) => {
                                const selected = opt.mode === activeRepayment.mode;
                                return (
                                    <button
                                        key={`${opt.id}-${opt.mode}`}
                                        type="button"
                                        className={`pfo-palier-pill${selected ? ' active' : ''}`}
                                        onClick={() => {
                                            setRepaymentMode(opt.mode);
                                            setInstalments(opt.maxInstalments);
                                        }}
                                    >
                                        {repaymentModeLabel(opt.mode)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="pfo-spread" style={{ marginBottom: 10 }}>
                    <strong style={{ color: 'var(--fos-navy)' }}>{titleLabel}</strong>
                    <strong
                        style={{
                            fontSize: 20,
                            color: 'var(--fos-navy)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {instalments} {unitLabel}
                    </strong>
                </div>

                {isFixedInst ? (
                    <div className="pfo-note">
                        <PretIcon name="info" size={16} />
                        <div>
                            Nombre d’échéances fixe :{' '}
                            <strong>
                                {activeRepayment.minInstalments} {unitLabel}
                            </strong>{' '}
                            · Mode : {modeLabel}
                        </div>
                    </div>
                ) : (
                    <>
                        <input
                            type="range"
                            className="pfo-range"
                            min={activeRepayment.minInstalments}
                            max={activeRepayment.maxInstalments}
                            step={1}
                            value={instalments}
                            onChange={(e) => setInstalments(Number(e.target.value))}
                        />
                        <div
                            className="pfo-spread"
                            style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}
                        >
                            <span>Min : {activeRepayment.minInstalments}</span>
                            <span>Mode : {modeLabel}</span>
                            <span>Max : {activeRepayment.maxInstalments}</span>
                        </div>
                    </>
                )}

                {simulation && (
                    <div className="pfo-stack" style={{ gap: 10, marginTop: 14 }}>
                        <div style={{ fontSize: 13.5, color: 'var(--fos-navy)' }}>
                            Échéance estimée :{' '}
                            <strong>{formatDh(simulation.instalmentAmount)}</strong> · Net à virer :{' '}
                            <strong style={{ color: 'var(--success)' }}>
                                {formatDh(simulation.netDisbursed)}
                            </strong>
                            {simulation.firstDueDate && (
                                <span style={{ color: 'var(--muted)', marginLeft: 8 }}>
                                    · 1ère échéance :{' '}
                                    <strong>{formatDateFr(simulation.firstDueDate)}</strong>
                                </span>
                            )}
                        </div>

                        {simulation.maxInstalmentsByRetirement != null &&
                            simulation.maxInstalmentsByRetirement <=
                                activeRepayment.maxInstalments && (
                                <div className="pfo-note">
                                    <PretIcon name="info" size={16} />
                                    <div>
                                        Plafond ajusté selon votre date de retraite : maximum{' '}
                                        <strong>{simulation.maxInstalmentsByRetirement}</strong>{' '}
                                        échéance(s) sur prime (la dernière prime précédant la date
                                        de retraite n’est pas comptabilisée).
                                    </div>
                                </div>
                            )}

                        {simulation.qcApplicable && (
                            <div
                                className={`pfo-note ${
                                    simulation.qcCompliant === false ? 'danger' : 'success'
                                }`}
                            >
                                <PretIcon
                                    name={simulation.qcCompliant === false ? 'alert' : 'check'}
                                    size={17}
                                />
                                <div>
                                    <strong>
                                        {simulation.qcCompliant === false
                                            ? 'Quotité cessible insuffisante pour cette échéance'
                                            : 'Quotité cessible conforme'}
                                    </strong>
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: 14,
                                            fontSize: 12.5,
                                            marginTop: 4,
                                        }}
                                    >
                                        {simulation.currentQc != null && (
                                            <span>
                                                QC actuelle :{' '}
                                                <strong>{formatDh(simulation.currentQc)}</strong>
                                            </span>
                                        )}
                                        {simulation.qcAfterInstalment != null && (
                                            <span>
                                                QC restante :{' '}
                                                <strong>
                                                    {formatDh(simulation.qcAfterInstalment)}
                                                </strong>
                                            </span>
                                        )}
                                        {simulation.qcThreshold != null && (
                                            <span>
                                                Seuil requis :{' '}
                                                <strong>&gt; {formatDh(simulation.qcThreshold)}</strong>
                                            </span>
                                        )}
                                    </div>
                                    {simulation.qcCompliant === false && simulation.qcMessage && (
                                        <p>{simulation.qcMessage}</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const renderStepBody = (step: WizardStepItem) => {
        if (!detail) return null;
        const st = step.stepType.toUpperCase();
        const prof = detail.memberProfile;

        switch (st) {
            case 'RIB_VALIDATION':
                return (
                    <div className="pfo-stack" style={{ gap: 14 }}>
                        <div className="pfo-field" style={{ maxWidth: 380 }}>
                            <label>RIB bancaire enregistré (24 chiffres)</label>
                            <input
                                value={prof.rib || 'Non renseigné'}
                                readOnly
                                style={{ fontFamily: 'monospace', letterSpacing: '0.04em' }}
                            />
                            <small>
                                Le virement sera effectué exclusivement sur le RIB vérifié dans
                                votre fiche adhérent.
                            </small>
                        </div>
                    </div>
                );

            case 'CONTACT_VALIDATION':
                return (
                    <div className="pfo-stack" style={{ gap: 22 }}>
                        <div>
                            <h3 style={{ marginBottom: 12, color: 'var(--fos-navy)' }}>
                                Informations personnelles
                            </h3>
                            <div className="pfo-form-grid">
                                <div className="pfo-field">
                                    <label>Nom complet</label>
                                    <input value={prof.fullName} readOnly />
                                </div>
                                <div className="pfo-field">
                                    <label>Adresse e-mail</label>
                                    <input value={prof.email || ''} readOnly />
                                </div>
                                <div className="pfo-field">
                                    <label>Téléphone (GSM)</label>
                                    <input value={prof.gsm || ''} readOnly />
                                </div>
                                <div className="pfo-field">
                                    <label>Adresse postale</label>
                                    <input value={prof.adresse || ''} readOnly />
                                </div>
                            </div>
                        </div>

                        <div>
                            <h3 style={{ marginBottom: 12, color: 'var(--fos-navy)' }}>
                                Informations professionnelles
                            </h3>
                            <div className="pfo-form-grid">
                                <div className="pfo-field">
                                    <label>Matricule (PPR)</label>
                                    <input value={String(prof.matricule)} readOnly />
                                </div>
                                <div className="pfo-field">
                                    <label>Statut</label>
                                    <input
                                        value={prof.population === 'RETIRED' ? 'Retraité' : 'Actif'}
                                        readOnly
                                    />
                                </div>
                                <div className="pfo-field">
                                    <label>Échelle</label>
                                    <input value={prof.gradeLabel || '—'} readOnly />
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 'NOTARY_VALIDATION': {
                const notaryPhase = (detail.notaryRibPhase || 'CREATION').toUpperCase();
                if (notaryPhase === 'COMPLEMENT') {
                    return (
                        <div className="pfo-note">
                            <PretIcon name="info" size={18} />
                            <div>
                                <strong>Dépôt des pièces notariées en phase de complément</strong>
                                <p>
                                    Pour cette prestation, vous n’avez pas à saisir le RIB du
                                    notaire. Les documents physiques (RIB du notaire et engagement)
                                    seront transmis lors de la phase de complément du dossier, et le
                                    RIB sera saisi exclusivement par le gestionnaire métier.
                                </p>
                            </div>
                        </div>
                    );
                }
                return (
                    <div className="pfo-stack" style={{ gap: 18 }}>
                        <div className="pfo-field">
                            <label>
                                Scan du RIB du notaire ou de l’engagement notarié (PDF / JPG / PNG)
                                *
                            </label>
                            <label className="pfo-upload-zone">
                                <PretIcon name="upload" size={22} />
                                <strong style={{ fontSize: 13.5 }}>
                                    {uploadingNotaryDoc
                                        ? 'Téléversement en cours…'
                                        : notaryDocFile
                                        ? `Remplacer : ${notaryDocFile.originalName}`
                                        : 'Cliquez pour sélectionner le document notarié'}
                                </strong>
                                <small style={{ color: 'var(--muted)' }}>
                                    Formats acceptés : PDF, JPG, PNG
                                </small>
                                <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    style={{ display: 'none' }}
                                    disabled={uploadingNotaryDoc}
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0] || null;
                                        if (!file) return;
                                        setStepError(null);
                                        setUploadingNotaryDoc(true);
                                        try {
                                            const uploaded = await pretFrontApi.uploadFile(file);
                                            setNotaryDocFile(uploaded);
                                        } catch (err) {
                                            setStepError(extractFrontPretError(err));
                                        } finally {
                                            setUploadingNotaryDoc(false);
                                        }
                                    }}
                                />
                            </label>
                            {notaryDocFile && (
                                <div className="pfo-note success">
                                    <PretIcon name="check" size={16} />
                                    <div>
                                        Fichier joint : <strong>{notaryDocFile.originalName}</strong>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="pfo-form-grid">
                            <div className="pfo-field">
                                <label>Nom du notaire (optionnel)</label>
                                <input
                                    value={notarySurname}
                                    onChange={(e) => setNotarySurname(e.target.value)}
                                />
                            </div>
                            <div className="pfo-field">
                                <label>Prénom du notaire (optionnel)</label>
                                <input
                                    value={notaryGivenName}
                                    onChange={(e) => setNotaryGivenName(e.target.value)}
                                />
                            </div>
                            <div className="pfo-field">
                                <label>Téléphone du notaire (optionnel)</label>
                                <input
                                    value={notaryPhone}
                                    onChange={(e) => setNotaryPhone(e.target.value)}
                                />
                            </div>
                            <div className="pfo-field">
                                <label>Adresse du cabinet (optionnel)</label>
                                <input
                                    value={notaryAddress}
                                    onChange={(e) => setNotaryAddress(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                );
            }

            case 'AMOUNT_CHOICE':
                return renderAmountControls();

            case 'DURATION_CHOICE':
                return renderDurationControls();

            case 'AMOUNT_DURATION':
                return (
                    <div className="pfo-stack" style={{ gap: 18 }}>
                        {renderAmountControls()}
                        {!isDon && renderDurationControls()}
                    </div>
                );

            case 'CUSTOM_FIELDS':
                return (
                    <div className="pfo-form-grid">
                        {saisieParams.length === 0 ? (
                            <div className="pfo-field full">
                                <label>Objet / Précisions (optionnel)</label>
                                <textarea
                                    rows={3}
                                    value={purpose}
                                    onChange={(e) => setPurpose(e.target.value)}
                                />
                            </div>
                        ) : (
                            saisieParams.map((p) => (
                                <div
                                    key={p.code}
                                    className={`pfo-field${
                                        p.valueType === 'TEXTAREA' ? ' full' : ''
                                    }`}
                                >
                                    <label>
                                        {p.label}
                                        {p.unit ? ` (${p.unit})` : ''}
                                        {p.required ? ' *' : ''}
                                    </label>
                                    {p.valueType === 'SELECT' ? (
                                        <select
                                            value={customValues[p.code] || ''}
                                            onChange={(e) =>
                                                setCustomValues((prev) => ({
                                                    ...prev,
                                                    [p.code]: e.target.value,
                                                }))
                                            }
                                        >
                                            <option value="">— Sélectionner —</option>
                                            {(p.options || []).map((opt, idx) => (
                                                <option key={idx} value={opt}>
                                                    {opt}
                                                </option>
                                            ))}
                                        </select>
                                    ) : p.valueType === 'TEXTAREA' ? (
                                        <textarea
                                            rows={3}
                                            value={customValues[p.code] || ''}
                                            onChange={(e) =>
                                                setCustomValues((prev) => ({
                                                    ...prev,
                                                    [p.code]: e.target.value,
                                                }))
                                            }
                                        />
                                    ) : p.valueType === 'BOOLEAN' ? (
                                        <label className="pfo-consent-box">
                                            <input
                                                type="checkbox"
                                                checked={customValues[p.code] === 'true'}
                                                onChange={(e) =>
                                                    setCustomValues((prev) => ({
                                                        ...prev,
                                                        [p.code]: e.target.checked
                                                            ? 'true'
                                                            : 'false',
                                                    }))
                                                }
                                            />
                                            <span>Oui</span>
                                        </label>
                                    ) : (
                                        <input
                                            type={
                                                p.valueType === 'DATE'
                                                    ? 'date'
                                                    : p.valueType === 'NUMBER' ||
                                                      p.valueType === 'CURRENCY' ||
                                                      p.valueType === 'PERCENT'
                                                    ? 'number'
                                                    : 'text'
                                            }
                                            value={customValues[p.code] || ''}
                                            onChange={(e) =>
                                                setCustomValues((prev) => ({
                                                    ...prev,
                                                    [p.code]: e.target.value,
                                                }))
                                            }
                                        />
                                    )}
                                    {p.helpText && <small>{p.helpText}</small>}
                                </div>
                            ))
                        )}
                    </div>
                );

            case 'DOCUMENT_UPLOAD':
                return (
                    <div className="pfo-stack" style={{ gap: 14 }}>
                        {phase1Docs.length === 0 ? (
                            <div className="pfo-note">
                                <PretIcon name="info" size={17} />
                                <div>Aucune pièce justificative requise à cette étape.</div>
                            </div>
                        ) : (
                            phase1Docs.map((doc) => {
                                const uploaded = uploadedDocs[doc.id];
                                const isUploading = uploadingDocId === doc.id;
                                return (
                                    <div key={doc.id} className="pfo-soft-block">
                                        <div className="pfo-spread" style={{ marginBottom: 10 }}>
                                            <div>
                                                <strong style={{ color: 'var(--fos-navy)' }}>
                                                    {doc.label}
                                                </strong>{' '}
                                                {doc.mandatory && (
                                                    <span
                                                        className="pfo-tag pink"
                                                        style={{ marginLeft: 6 }}
                                                    >
                                                        Obligatoire
                                                    </span>
                                                )}
                                                {doc.description && (
                                                    <div
                                                        style={{
                                                            fontSize: 12.5,
                                                            color: 'var(--muted)',
                                                            marginTop: 4,
                                                        }}
                                                    >
                                                        {doc.description}
                                                    </div>
                                                )}
                                                <div
                                                    style={{
                                                        fontSize: 12,
                                                        color: 'var(--muted)',
                                                        marginTop: 3,
                                                    }}
                                                >
                                                    Formats acceptés :{' '}
                                                    {(doc.extensions || 'PDF').toUpperCase()} · Max{' '}
                                                    {Math.round(
                                                        (doc.maxSizeBytes || 10485760) /
                                                            (1024 * 1024)
                                                    )}{' '}
                                                    Mo
                                                </div>
                                            </div>

                                            <label className="pfo-btn navy small" style={{ margin: 0 }}>
                                                <PretIcon name="upload" size={14} />
                                                <span>
                                                    {isUploading
                                                        ? 'Envoi…'
                                                        : uploaded
                                                        ? 'Remplacer'
                                                        : 'Choisir un fichier'}
                                                </span>
                                                <input
                                                    type="file"
                                                    style={{ display: 'none' }}
                                                    disabled={isUploading}
                                                    accept={
                                                        doc.extensions
                                                            ? doc.extensions
                                                                  .split(',')
                                                                  .map((e) => `.${e.trim()}`)
                                                                  .join(',')
                                                            : '.pdf'
                                                    }
                                                    onChange={(e) =>
                                                        handleUpload(
                                                            doc.id,
                                                            e.target.files?.[0] || null,
                                                            doc.extensions,
                                                            doc.maxSizeBytes
                                                        )
                                                    }
                                                />
                                            </label>
                                        </div>

                                        {uploaded && (
                                            <div className="pfo-note success">
                                                <PretIcon name="check" size={16} />
                                                <div>
                                                    <strong>{uploaded.originalName}</strong> (
                                                    {Math.max(
                                                        1,
                                                        Math.round(uploaded.sizeBytes / 1024)
                                                    )}{' '}
                                                    Ko) téléversé avec succès.
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}

                        {phase2Docs.length > 0 && (
                            <div className="pfo-note">
                                <PretIcon name="info" size={18} />
                                <div>
                                    <strong>
                                        Pièces à déposer ultérieurement (Phase 2 — après accord
                                        préliminaire) :
                                    </strong>
                                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                                        {phase2Docs.map((d) => (
                                            <li key={d.id}>{d.label}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        )}
                    </div>
                );

            case 'SUMMARY_AMORTIZATION':
                return (
                    <div className="pfo-stack" style={{ gap: 18 }}>
                        {simLoading ? (
                            <div className="pfo-loading" style={{ padding: 28 }}>
                                <div className="pfo-spinner" />
                                <span>Calcul du récapitulatif en cours…</span>
                            </div>
                        ) : simulation ? (
                            <>
                                <div className="pfo-metrics" style={{ marginBottom: 0 }}>
                                    <div className="pfo-metric">
                                        <div className="pfo-metric-label">
                                            <span>{isDon ? 'Montant du Don' : 'Montant demandé'}</span>
                                        </div>
                                        <strong style={{ color: 'var(--fos-pink)', fontSize: 22 }}>
                                            {formatDh(simulation.grantedAmount)}
                                        </strong>
                                    </div>
                                    {!isDon && (
                                        <div className="pfo-metric">
                                            <div className="pfo-metric-label">
                                                <span>
                                                    {simulation.frequency === 'MONTHLY'
                                                        ? 'Mensualité'
                                                        : 'Échéance bimestrielle'}
                                                </span>
                                            </div>
                                            <strong style={{ fontSize: 22 }}>
                                                {formatDh(simulation.instalmentAmount)}
                                            </strong>
                                            <small>× {simulation.instalments} échéances</small>
                                        </div>
                                    )}
                                    <div className="pfo-metric">
                                        <div className="pfo-metric-label">
                                            <span>Frais &amp; Assurance</span>
                                        </div>
                                        <strong style={{ fontSize: 22 }}>
                                            {formatDh(simulation.totalCharges)}
                                        </strong>
                                    </div>
                                    <div className="pfo-metric">
                                        <div className="pfo-metric-label">
                                            <span>Montant net à virer</span>
                                        </div>
                                        <strong style={{ color: 'var(--success)', fontSize: 22 }}>
                                            {formatDh(simulation.netDisbursed)}
                                        </strong>
                                    </div>
                                </div>

                                {!isDon && simulation.schedule.length > 0 && (
                                    <div className="pfo-tablebox">
                                        <div className="pfo-table-heading">
                                            <h2>
                                                Tableau d’amortissement prévisionnel (
                                                {simulation.schedule.length} échéances)
                                            </h2>
                                        </div>
                                        <div
                                            className="pfo-table-scroll"
                                            style={{ maxHeight: 320, overflowY: 'auto' }}
                                        >
                                            <table className="pfo-table">
                                                <thead>
                                                    <tr>
                                                        <th>#</th>
                                                        <th>Date estimée</th>
                                                        <th>Échéance</th>
                                                        <th>Capital</th>
                                                        <th>Intérêts</th>
                                                        <th>Capital restant</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {simulation.schedule.map((l) => (
                                                        <tr key={l.number}>
                                                            <td>#{l.number}</td>
                                                            <td>{formatDateFr(l.dueDate)}</td>
                                                            <td className="pfo-amount">
                                                                <strong>{formatDh(l.amount)}</strong>
                                                            </td>
                                                            <td className="pfo-amount">
                                                                {formatDh(l.principal)}
                                                            </td>
                                                            <td className="pfo-amount">
                                                                {formatDh(l.interest)}
                                                            </td>
                                                            <td className="pfo-amount">
                                                                {formatDh(l.remainingBalance)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : null}
                    </div>
                );

            default:
                if (st.startsWith('CONSENT_')) {
                    const checked = Boolean(consents[st]);
                    return (
                        <label className={`pfo-consent-box${checked ? ' checked' : ''}`}>
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                    setConsents((prev) => ({ ...prev, [st]: e.target.checked }))
                                }
                            />
                            <div>{step.consentText || step.label}</div>
                        </label>
                    );
                }
                return (
                    <div className="pfo-note">
                        <PretIcon name="info" size={18} />
                        <div>{step.description || step.label}</div>
                    </div>
                );
        }
    };

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement du parcours de demande…</span>
            </div>
        );
    }

    if (loadError || !detail) {
        return (
            <div className="pfo-panel">
                <div className="pfo-empty">
                    <PretIcon name="alert" size={34} />
                    <h3>Prestation introuvable</h3>
                    <p>{loadError || 'Cette prestation n’est pas disponible.'}</p>
                    <Link to="/pret/prestations" className="pfo-btn secondary">
                        Retour aux prestations
                    </Link>
                </div>
            </div>
        );
    }

    if ((detail.prestation.versionStatus || '').toUpperCase() === 'CLOTUREE') {
        return (
            <div className="pfo-panel">
                <div className="pfo-note warning" style={{ marginBottom: 18 }}>
                    <PretIcon name="info" size={18} />
                    <div>
                        <strong>Cette prestation est clôturée</strong>
                        <p>
                            Il n’est plus possible de déposer une nouvelle demande pour cette
                            campagne.
                        </p>
                    </div>
                </div>
                <Link
                    to="/pret/prestations/detail"
                    state={{ versionId: detail.prestation.versionId }}
                    className="pfo-btn secondary"
                >
                    Retour à la prestation
                </Link>
            </div>
        );
    }

    if (!detail.eligibility.eligible) {
        return (
            <div className="pfo-panel">
                <div className="pfo-note danger" style={{ marginBottom: 18 }}>
                    <PretIcon name="alert" size={18} />
                    <div>
                        <strong>Vous n’êtes pas éligible à cette prestation :</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                            {detail.eligibility.blockingMessages.map((m, i) => (
                                <li key={i}>{m}</li>
                            ))}
                        </ul>
                    </div>
                </div>
                <Link to="/pret/prestations" className="pfo-btn secondary">
                    Retour aux prestations
                </Link>
            </div>
        );
    }

    const formattedSavedTime = lastSavedAt
        ? new Date(lastSavedAt).toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
          })
        : null;

    const scrollStepperBy = (delta: number) => {
        stepperViewportRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
    };

    return (
        <div>
            <div className="pfo-heading" style={{ marginBottom: 18 }}>
                <div>
                    <h1>{detail.prestation.label}</h1>
                    <p>
                        Complétez les étapes ci-dessous. Votre progression est sauvegardée à chaque
                        étape et vous pouvez revenir en arrière pour vérifier vos informations.
                    </p>
                </div>
                <Link
                    to="/pret/prestations/detail"
                    state={{ versionId: detail.prestation.versionId }}
                    className="pfo-btn secondary small"
                >
                    <PretIcon name="arrowLeft" size={14} />
                    <span>Fiche prestation</span>
                </Link>
            </div>

            {saveToast && (
                <div className="pfo-note success" style={{ marginBottom: 18 }} role="status">
                    <PretIcon name="check" size={18} />
                    <div>{saveToast}</div>
                </div>
            )}

            {/* Scroll Arrows Above the Stepper Card (when steps overflow) */}
            {(canScrollLeft || canScrollRight) && (
                <div className="pfo-stepper-controls" aria-label="Défiler les étapes">
                    <button
                        type="button"
                        className="pfo-stepper-nav-btn"
                        disabled={!canScrollLeft}
                        aria-label="Voir les étapes précédentes"
                        onClick={() => scrollStepperBy(-260)}
                    >
                        <PretIcon name="arrowLeft" size={15} />
                    </button>
                    <button
                        type="button"
                        className="pfo-stepper-nav-btn"
                        disabled={!canScrollRight}
                        aria-label="Voir les étapes suivantes"
                        onClick={() => scrollStepperBy(260)}
                    >
                        <PretIcon name="arrow" size={15} />
                    </button>
                </div>
            )}

            {/* Connected Horizontal Progress Stepper */}
            <div className="pfo-stepper-shell" aria-label="Progression de la demande">
                <div
                    ref={stepperViewportRef}
                    className="pfo-stepper-viewport"
                    onScroll={updateScrollArrows}
                >
                    {steps.map((st, idx) => {
                        const isViewing = idx === stepIdx;
                        const isPassed = idx < maxReachedStep;
                        const isCurrentFrontier = idx === maxReachedStep;
                        const isAccessible = idx <= maxReachedStep;
                        const displayLabel = formatStepLabel(st);
                        const stateClass = isPassed
                            ? `passed${isViewing ? ' viewing' : ''}`
                            : isCurrentFrontier
                            ? 'current'
                            : 'upcoming';

                        return (
                            <div
                                key={st.id}
                                ref={isViewing ? activeStepElRef : undefined}
                                className={`pfo-stepper-item ${stateClass}`}
                            >
                                <button
                                    type="button"
                                    className="pfo-stepper-trigger"
                                    disabled={!isAccessible}
                                    aria-current={isViewing ? 'step' : undefined}
                                    title={
                                        isAccessible
                                            ? displayLabel
                                            : `Terminez l’étape en cours avant d’accéder à « ${displayLabel} »`
                                    }
                                    onClick={() => {
                                        if (isAccessible) {
                                            setStepError(null);
                                            setStepIdx(idx);
                                        }
                                    }}
                                >
                                    <span className="pfo-stepper-circle">
                                        {isPassed ? <PretIcon name="check" size={18} /> : idx + 1}
                                    </span>
                                    <span className="pfo-stepper-title">{displayLabel}</span>
                                    <span className="pfo-stepper-status">
                                        {isPassed
                                            ? 'Validée'
                                            : isCurrentFrontier
                                            ? 'En cours'
                                            : 'À venir'}
                                    </span>
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>

            {currentStep && (
                <div className="pfo-wizard-step-card">
                    <div className="pfo-wizard-step-header">
                        <div>
                            <h2 style={{ fontSize: 20 }}>
                                {stepIdx + 1}. {formatStepLabel(currentStep)}
                            </h2>
                            {currentStep.description && (
                                <p style={{ fontSize: 13.5, marginTop: 6 }}>
                                    {currentStep.description}
                                </p>
                            )}
                        </div>
                        <span className="pfo-wizard-step-badge">
                            Étape {stepIdx + 1} / {steps.length}
                        </span>
                    </div>

                    {stepError && (
                        <div className="pfo-note danger" style={{ marginBottom: 18 }} role="alert">
                            <PretIcon name="alert" size={18} />
                            <div>{stepError}</div>
                        </div>
                    )}

                    {renderStepBody(currentStep)}

                    <div className="pfo-form-actions">
                        <div className="pfo-actions">
                            <button
                                type="button"
                                className="pfo-btn secondary"
                                disabled={stepIdx === 0 || submitting}
                                onClick={() => {
                                    setStepError(null);
                                    setStepIdx((i) => Math.max(0, i - 1));
                                }}
                            >
                                <PretIcon name="arrowLeft" size={15} />
                                <span>Précédent</span>
                            </button>

                            <button
                                type="button"
                                className="pfo-btn secondary"
                                disabled={submitting}
                                onClick={handleSaveProgress}
                            >
                                <PretIcon name="file" size={15} />
                                <span>Enregistrer le brouillon</span>
                            </button>
                        </div>

                        {stepIdx < steps.length - 1 ? (
                            <button type="button" className="pfo-btn navy" onClick={handleNext}>
                                <span>Enregistrer et suivant</span>
                                <PretIcon name="arrow" size={15} />
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="pfo-btn"
                                disabled={submitting}
                                onClick={handleSubmit}
                            >
                                <PretIcon name="check" size={16} />
                                <span>
                                    {submitting ? 'Envoi en cours…' : 'Soumettre ma demande'}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
