import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type {
    AmortizationPreview,
    CatalogDetail,
    UploadedFileResponse,
    WizardStepItem,
} from '../../model/pret/pretFrontTypes';
import { formatDh, PretFrontShell } from './PretFrontShell';

export const PretDemandeWizardPage: React.FC = () => {
    const { versionId } = useParams<{ versionId: string }>();
    const navigate = useNavigate();

    const [detail, setDetail] = useState<CatalogDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [stepIdx, setStepIdx] = useState(0);
    const [stepError, setStepError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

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

    // Draft persistence guard (so initial defaults never overwrite an existing draft)
    const draftHydratedRef = useRef(false);
    const getDraftKey = (matricule: number | string, vId: number | string) =>
        `pret_wizard_draft_${matricule}_${vId}`;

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

                // Compute defaults first
                const f = data.resolvedFormula;
                let initAmount = 0;
                let initBase = 0;
                if (f) {
                    if (f.calculationMode === 'FIXED' || f.calculationMode === 'RANGE') {
                        initAmount = Number(f.minAmount || 0);
                    } else {
                        initBase = 2000;
                    }
                }
                const firstFormula =
                    (data.matchingFormulas && data.matchingFormulas[0]) || data.resolvedFormula || null;
                setSelectedRangeId(firstFormula?.rangeId ?? null);
                const firstRep =
                    (data.repaymentOptions || []).find(
                        (o) => firstFormula?.rangeId != null && o.rangeId === firstFormula.rangeId
                    ) ||
                    (data.repaymentOptions || []).find((o) => o.rangeId == null) ||
                    data.repaymentOptions?.[0];
                let initRepMode = firstRep ? firstRep.mode : 'PRIME';
                let initInst = firstRep ? firstRep.maxInstalments : 12;
                const defaults: Record<string, string> = {};
                (data.customParameters || []).forEach((cp) => {
                    if (cp.category === 'SAISIE' && cp.defaultValue) {
                        defaults[cp.code] = cp.defaultValue;
                    }
                });

                // Restore saved draft for this member + prestation version if any
                let restoredStep = 0;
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
                        getDraftKey(data.memberProfile.matricule, data.prestation.versionId)
                    );
                    if (rawDraft) {
                        const parsed = JSON.parse(rawDraft);
                        const maxStep = Math.max(0, (data.frontSteps || []).length - 1);
                        if (typeof parsed.stepIdx === 'number') {
                            restoredStep = Math.min(Math.max(0, parsed.stepIdx), maxStep);
                        }
                        if (typeof parsed.requestedAmount === 'number' && parsed.requestedAmount > 0) {
                            initAmount = parsed.requestedAmount;
                        }
                        if (typeof parsed.declaredBaseAmount === 'number' && parsed.declaredBaseAmount > 0) {
                            initBase = parsed.declaredBaseAmount;
                        }
                        if (typeof parsed.repaymentMode === 'string' && parsed.repaymentMode) {
                            const validRep = (data.repaymentOptions || []).find(
                                (o) => o.mode === parsed.repaymentMode
                            );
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
                    // Ignore malformed draft
                }

                setStepIdx(restoredStep);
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

    // Auto-save wizard progress to localStorage whenever state changes
    useEffect(() => {
        if (!detail || !draftHydratedRef.current) return;
        try {
            const key = getDraftKey(detail.memberProfile.matricule, detail.prestation.versionId);
            localStorage.setItem(
                key,
                JSON.stringify({
                    stepIdx,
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
                    updatedAt: Date.now(),
                })
            );
        } catch {
            // Ignore storage quota errors
        }
    }, [
        detail,
        stepIdx,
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
    ]);

    const steps: WizardStepItem[] = detail?.frontSteps || [];
    const currentStep: WizardStepItem | null = steps[stepIdx] || null;
    const matchingFormulas = useMemo(() => {
        if (!detail) return [];
        if (detail.matchingFormulas && detail.matchingFormulas.length > 0) return detail.matchingFormulas;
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
                    calcMode === 'RANGE' ? requestedAmount : calcMode === 'FIXED' ? formula.minAmount : null,
                declaredBaseAmount: calcMode === 'PERCENTAGE' ? declaredBaseAmount : null,
                instalments: isDon ? 0 : instalments,
                repaymentMode: isDon ? 'NONE' : repaymentMode,
            });
            setSimulation(sim);
        } catch (err) {
            setStepError(extractFrontPretError(err));
        } finally {
            setSimLoading(false);
        }
    }, [detail, formula, calcMode, requestedAmount, declaredBaseAmount, isDon, instalments, repaymentMode]);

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
                setStepError(`Format non autorisé. Extensions acceptées : ${exts.join(', ').toUpperCase()}.`);
                return;
            }
        }
        if (maxBytes && file.size > maxBytes) {
            setStepError(`Fichier trop volumineux (max ${Math.round(maxBytes / (1024 * 1024))} Mo).`);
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
                    return `Le montant doit être compris entre ${formatDh(formula.minAmount)} et ${formatDh(
                        formula.maxAmount
                    )}.`;
                }
            }
        }
        if ((st === 'DURATION_CHOICE' || st === 'AMOUNT_DURATION') && !isDon && activeRepayment) {
            if (instalments < activeRepayment.minInstalments || instalments > activeRepayment.maxInstalments) {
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

    const handleNext = () => {
        const err = validateCurrentStep();
        if (err) {
            setStepError(err);
            return;
        }
        setStepError(null);
        setStepIdx((i) => Math.min(steps.length - 1, i + 1));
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
                repaymentMode: isDon ? 'NONE' : repaymentMode,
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

            // Clear saved wizard draft upon successful submission
            try {
                localStorage.removeItem(
                    getDraftKey(detail.memberProfile.matricule, detail.prestation.versionId)
                );
            } catch {
                // ignore
            }

            navigate(`/pret/mes-demandes/${created.summary.id}`, {
                state: { justSubmitted: true },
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
            <div className="pfo-soft-box" style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 700, color: 'var(--pfo-navy)', marginBottom: 10 }}>
                    Plusieurs formules sont disponibles pour votre échelle — choisissez votre formule :
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
                    {matchingFormulas.map((f) => {
                        const isSelected = formula?.rangeId === f.rangeId;
                        const linkedReps = (detail?.repaymentOptions || []).filter((o) => o.rangeId === f.rangeId);
                        const repSummary =
                            linkedReps.length > 0
                                ? linkedReps
                                      .map((r) => `${r.mode} : ${r.minInstalments}–${r.maxInstalments} éch.`)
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
                                onClick={() => handleSelectFormula(f)}
                                style={{
                                    textAlign: 'left',
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    border: isSelected ? '2px solid var(--pfo-pink)' : '1px solid #cbd5e1',
                                    background: isSelected ? '#fdf2f8' : '#fff',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                }}
                            >
                                <strong style={{ color: 'var(--pfo-navy)', fontSize: 13.5 }}>
                                    {f.label || `Formule #${f.rangeId}`}
                                </strong>
                                <span style={{ color: 'var(--pfo-pink)', fontWeight: 700, fontSize: 13 }}>
                                    {formatDh(f.minAmount)} – {formatDh(f.maxAmount)}
                                </span>
                                {repSummary && (
                                    <span style={{ color: 'var(--pfo-muted)', fontSize: 12 }}>{repSummary}</span>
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
                    <div className="pfo-soft-box">
                        <div style={{ fontSize: 13, color: 'var(--pfo-muted)', marginBottom: 4 }}>
                            {isDon
                                ? 'Montant forfaitaire du Don (attribué selon votre échelle)'
                                : 'Montant fixe du Prêt'}
                        </div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--pfo-pink)' }}>
                            {formatDh(formula.minAmount)}
                        </div>
                    </div>
                </>
            );
        }
        if (calcMode === 'PERCENTAGE') {
            const estimated = Math.round(((declaredBaseAmount || 0) * Number(formula.percentageRate || 0)) / 100);
            return (
                <div className="pfo-form-grid">
                    <div className="pfo-field">
                        <label>Montant du justificatif / billet (DH) *</label>
                        <input
                            type="number"
                            min={0}
                            step={50}
                            value={declaredBaseAmount}
                            onChange={(e) => setDeclaredBaseAmount(Math.max(0, Number(e.target.value) || 0))}
                        />
                    </div>
                    <div className="pfo-soft-box">
                        <div style={{ fontSize: 12.5, color: 'var(--pfo-muted)' }}>
                            Prise en charge FOS ({formula.percentageRate} %)
                        </div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--pfo-pink)' }}>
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
                <div className="pfo-soft-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                        <strong style={{ color: 'var(--pfo-navy)' }}>Montant souhaité</strong>
                        <strong style={{ fontSize: 20, color: 'var(--pfo-pink)' }}>{formatDh(requestedAmount)}</strong>
                    </div>
                    <input
                        type="range"
                        style={{ width: '100%' }}
                        min={formula.minAmount}
                        max={formula.maxAmount}
                        step={stepAmt}
                        value={requestedAmount}
                        onChange={(e) => setRequestedAmount(Number(e.target.value))}
                    />
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 12.5,
                            color: 'var(--pfo-muted)',
                            marginTop: 6,
                        }}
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
            <div className="pfo-soft-box">
                {detail && detail.repaymentOptions.length > 1 && (
                    <div style={{ marginBottom: 14 }}>
                        <label
                            style={{
                                display: 'block',
                                fontSize: 12.5,
                                fontWeight: 700,
                                color: 'var(--pfo-navy)',
                                marginBottom: 6,
                            }}
                        >
                            Mode de prélèvement
                        </label>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            {detail.repaymentOptions.map((opt) => {
                                const selected = opt.mode === activeRepayment.mode;
                                return (
                                    <button
                                        key={`${opt.beneficiaryType}-${opt.mode}`}
                                        type="button"
                                        onClick={() => {
                                            setRepaymentMode(opt.mode);
                                            setInstalments(opt.maxInstalments);
                                        }}
                                        style={{
                                            padding: '7px 14px',
                                            borderRadius: 9,
                                            border: selected
                                                ? '1.5px solid var(--pfo-navy)'
                                                : '1px solid #cbd5e1',
                                            background: selected ? 'var(--pfo-navy)' : '#ffffff',
                                            color: selected ? '#ffffff' : 'var(--pfo-navy)',
                                            fontWeight: 600,
                                            fontSize: 13,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {opt.mode === 'SALAIRE'
                                            ? 'Prélèvement sur Salaire'
                                            : opt.mode === 'PENSION'
                                            ? 'Prélèvement sur Pension'
                                            : 'Prélèvement sur Prime'}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong style={{ color: 'var(--pfo-navy)' }}>{titleLabel}</strong>
                    <strong style={{ fontSize: 20, color: 'var(--pfo-navy)' }}>
                        {instalments} {unitLabel}
                    </strong>
                </div>

                {isFixedInst ? (
                    <div
                        style={{
                            padding: '10px 14px',
                            borderRadius: 10,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            fontSize: 13,
                            color: 'var(--pfo-navy)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                        }}
                    >
                        <span>
                            Nombre d’échéances fixe imposé : <strong>{activeRepayment.minInstalments} {unitLabel}</strong>
                        </span>
                        <span style={{ color: 'var(--pfo-muted)', fontSize: 12.5 }}>Mode : {modeLabel}</span>
                    </div>
                ) : (
                    <>
                        <input
                            type="range"
                            style={{ width: '100%' }}
                            min={activeRepayment.minInstalments}
                            max={activeRepayment.maxInstalments}
                            step={1}
                            value={instalments}
                            onChange={(e) => setInstalments(Number(e.target.value))}
                        />
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 12.5,
                                color: 'var(--pfo-muted)',
                                marginTop: 6,
                            }}
                        >
                            <span>Min : {activeRepayment.minInstalments}</span>
                            <span>Mode : {modeLabel}</span>
                            <span>Max : {activeRepayment.maxInstalments}</span>
                        </div>
                    </>
                )}

                {simulation && (
                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ fontSize: 13.5, color: 'var(--pfo-navy)' }}>
                            Échéance estimée : <strong>{formatDh(simulation.instalmentAmount)}</strong> · Net à virer :{' '}
                            <strong style={{ color: 'var(--pfo-success)' }}>{formatDh(simulation.netDisbursed)}</strong>
                            {simulation.firstDueDate && (
                                <span style={{ color: 'var(--pfo-muted)', marginLeft: 8 }}>
                                    · 1ère échéance : <strong>{simulation.firstDueDate}</strong>
                                </span>
                            )}
                        </div>

                        {simulation.maxInstalmentsByRetirement !== null &&
                            simulation.maxInstalmentsByRetirement !== undefined &&
                            simulation.maxInstalmentsByRetirement <= activeRepayment.maxInstalments && (
                                <div
                                    style={{
                                        fontSize: 12.5,
                                        color: 'var(--pfo-muted)',
                                        background: '#f8fafc',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 8,
                                        padding: '8px 12px',
                                    }}
                                >
                                    Plafond ajusté selon votre date de retraite : maximum{' '}
                                    <strong>{simulation.maxInstalmentsByRetirement}</strong> échéance(s) sur prime
                                    (la dernière prime précédant la date de retraite n’est pas comptabilisée).
                                </div>
                            )}

                        {simulation.qcApplicable && (
                            <div
                                style={{
                                    borderRadius: 9,
                                    padding: '10px 14px',
                                    fontSize: 13,
                                    background: simulation.qcCompliant === false ? '#fef2f2' : '#f0fdf4',
                                    border:
                                        simulation.qcCompliant === false
                                            ? '1px solid #fecaca'
                                            : '1px solid #bbf7d0',
                                    color: simulation.qcCompliant === false ? '#991b1b' : '#166534',
                                }}
                            >
                                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                                    {simulation.qcCompliant === false
                                        ? 'Quotité cessible insuffisante pour cette échéance'
                                        : 'Quotité cessible conforme'}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12.5 }}>
                                    {simulation.currentQc != null && (
                                        <span>
                                            QC actuelle : <strong>{formatDh(simulation.currentQc)}</strong>
                                        </span>
                                    )}
                                    {simulation.qcAfterInstalment != null && (
                                        <span>
                                            QC restante après échéance :{' '}
                                            <strong>{formatDh(simulation.qcAfterInstalment)}</strong>
                                        </span>
                                    )}
                                    {simulation.qcThreshold != null && (
                                        <span>
                                            Seuil requis : <strong>&gt; {formatDh(simulation.qcThreshold)}</strong>
                                        </span>
                                    )}
                                </div>
                                {simulation.qcCompliant === false && simulation.qcMessage && (
                                    <div style={{ marginTop: 6 }}>{simulation.qcMessage}</div>
                                )}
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
                    <div className="pfo-field" style={{ maxWidth: 320 }}>
                        <label>RIB bancaire (24 chiffres)</label>
                        <input
                            value={prof.rib || 'Non renseigné'}
                            readOnly
                            style={{ fontFamily: 'monospace', letterSpacing: '0.04em' }}
                        />
                    </div>
                );

            case 'CONTACT_VALIDATION':
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                        <div>
                            <div
                                style={{
                                    fontSize: 12.5,
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.04em',
                                    color: 'var(--pfo-navy)',
                                    marginBottom: 12,
                                }}
                            >
                                Informations personnelles
                            </div>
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
                            <div
                                style={{
                                    fontSize: 12.5,
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.04em',
                                    color: 'var(--pfo-navy)',
                                    marginBottom: 12,
                                }}
                            >
                                Informations professionnelles
                            </div>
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
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div
                                style={{
                                    padding: '14px 16px',
                                    borderRadius: 10,
                                    background: '#f8fafc',
                                    border: '1px solid #cbd5e1',
                                    fontSize: 13.5,
                                    color: 'var(--pfo-navy)',
                                    lineHeight: 1.5,
                                }}
                            >
                                <strong>Dépôt des pièces notariées en phase de complément</strong>
                                <div style={{ marginTop: 6, color: 'var(--pfo-muted)' }}>
                                    Pour cette prestation, vous n’avez pas à saisir le RIB du notaire. Les documents
                                    physiques (RIB du notaire et engagement) seront transmis lors de la phase de
                                    complément du dossier, et le RIB sera saisi exclusivement par le gestionnaire
                                    métier.
                                </div>
                            </div>
                        </div>
                    );
                }
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                        <div className="pfo-field">
                            <label>Scan du RIB du notaire ou de l’engagement notarié (PDF / JPG / PNG) *</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                                <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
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
                                {uploadingNotaryDoc && (
                                    <span style={{ fontSize: 12.5, color: 'var(--pfo-muted)' }}>
                                        Téléversement en cours…
                                    </span>
                                )}
                                {notaryDocFile && (
                                    <span
                                        style={{
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            color: 'var(--pfo-success)',
                                        }}
                                    >
                                        ✓ Fichier joint : {notaryDocFile.originalName}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="pfo-form-grid">
                            <div className="pfo-field">
                                <label>Nom du notaire (optionnel)</label>
                                <input value={notarySurname} onChange={(e) => setNotarySurname(e.target.value)} />
                            </div>
                            <div className="pfo-field">
                                <label>Prénom du notaire (optionnel)</label>
                                <input value={notaryGivenName} onChange={(e) => setNotaryGivenName(e.target.value)} />
                            </div>
                            <div className="pfo-field">
                                <label>Téléphone du notaire (optionnel)</label>
                                <input value={notaryPhone} onChange={(e) => setNotaryPhone(e.target.value)} />
                            </div>
                            <div className="pfo-field">
                                <label>Adresse du cabinet (optionnel)</label>
                                <input value={notaryAddress} onChange={(e) => setNotaryAddress(e.target.value)} />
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {renderAmountControls()}
                        {!isDon && renderDurationControls()}
                    </div>
                );

            case 'CUSTOM_FIELDS':
                return (
                    <div className="pfo-form-grid">
                        {saisieParams.length === 0 ? (
                            <div className="pfo-field">
                                <label>Objet / Précisions (optionnel)</label>
                                <textarea rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
                            </div>
                        ) : (
                            saisieParams.map((p) => (
                                <div key={p.code} className="pfo-field">
                                    <label>
                                        {p.label}
                                        {p.unit ? ` (${p.unit})` : ''}
                                        {p.required ? ' *' : ''}
                                    </label>
                                    {p.valueType === 'SELECT' ? (
                                        <select
                                            value={customValues[p.code] || ''}
                                            onChange={(e) =>
                                                setCustomValues((prev) => ({ ...prev, [p.code]: e.target.value }))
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
                                                setCustomValues((prev) => ({ ...prev, [p.code]: e.target.value }))
                                            }
                                        />
                                    ) : p.valueType === 'BOOLEAN' ? (
                                        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <input
                                                type="checkbox"
                                                checked={customValues[p.code] === 'true'}
                                                onChange={(e) =>
                                                    setCustomValues((prev) => ({
                                                        ...prev,
                                                        [p.code]: e.target.checked ? 'true' : 'false',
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
                                                setCustomValues((prev) => ({ ...prev, [p.code]: e.target.value }))
                                            }
                                        />
                                    )}
                                    {p.helpText && <small style={{ color: 'var(--pfo-muted)' }}>{p.helpText}</small>}
                                </div>
                            ))
                        )}
                    </div>
                );

            case 'DOCUMENT_UPLOAD':
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {phase1Docs.length === 0 ? (
                            <div className="pfo-alert info">Aucune pièce justificative requise à cette étape.</div>
                        ) : (
                            phase1Docs.map((doc) => {
                                const uploaded = uploadedDocs[doc.id];
                                const isUploading = uploadingDocId === doc.id;
                                return (
                                    <div key={doc.id} className="pfo-soft-box">
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                gap: 12,
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <div>
                                                <strong style={{ color: 'var(--pfo-navy)' }}>{doc.label}</strong>{' '}
                                                {doc.mandatory && <span className="pfo-badge pink">Obligatoire</span>}
                                                {doc.description && (
                                                    <div
                                                        style={{
                                                            fontSize: 13,
                                                            color: 'var(--pfo-muted)',
                                                            marginTop: 4,
                                                        }}
                                                    >
                                                        {doc.description}
                                                    </div>
                                                )}
                                                <div
                                                    style={{
                                                        fontSize: 12,
                                                        color: 'var(--pfo-muted)',
                                                        marginTop: 4,
                                                    }}
                                                >
                                                    Formats acceptés : {(doc.extensions || 'pdf').toUpperCase()} · Max{' '}
                                                    {Math.round((doc.maxSizeBytes || 10485760) / (1024 * 1024))} Mo
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <label className="pfo-btn small navy" style={{ margin: 0 }}>
                                                    <i className="bi bi-upload" />{' '}
                                                    {isUploading
                                                        ? 'Envoi…'
                                                        : uploaded
                                                        ? 'Remplacer le fichier'
                                                        : 'Choisir un fichier'}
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
                                        </div>
                                        {uploaded && (
                                            <div
                                                className="pfo-alert success"
                                                style={{ marginTop: 10, padding: '8px 12px' }}
                                            >
                                                <i className="bi bi-check-circle-fill me-2" />
                                                <strong>{uploaded.originalName}</strong> (
                                                {Math.max(1, Math.round(uploaded.sizeBytes / 1024))} Ko) téléversé avec
                                                succès.
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}

                        {phase2Docs.length > 0 && (
                            <div className="pfo-alert info">
                                <strong>Pièces à déposer ultérieurement (Phase 2 — après accord préliminaire) :</strong>
                                <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                                    {phase2Docs.map((d) => (
                                        <li key={d.id}>{d.label}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                );

            case 'SUMMARY_AMORTIZATION':
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {simLoading ? (
                            <div style={{ textAlign: 'center', padding: 20 }}>Calcul en cours…</div>
                        ) : simulation ? (
                            <>
                                <div className="pfo-kpis">
                                    <div className="pfo-kpi">
                                        <small>{isDon ? 'Montant du Don' : 'Montant demandé'}</small>
                                        <strong style={{ color: 'var(--pfo-pink)' }}>
                                            {formatDh(simulation.grantedAmount)}
                                        </strong>
                                    </div>
                                    {!isDon && (
                                        <div className="pfo-kpi">
                                            <small>
                                                {simulation.frequency === 'MONTHLY'
                                                    ? 'Mensualité estimée'
                                                    : 'Échéance bimestrielle'}
                                            </small>
                                            <strong>
                                                {formatDh(simulation.instalmentAmount)} × {simulation.instalments}
                                            </strong>
                                        </div>
                                    )}
                                    <div className="pfo-kpi">
                                        <small>Frais &amp; Assurance estimés</small>
                                        <strong>{formatDh(simulation.totalCharges)}</strong>
                                    </div>
                                    <div className="pfo-kpi">
                                        <small>Montant net à virer</small>
                                        <strong style={{ color: 'var(--pfo-success)' }}>
                                            {formatDh(simulation.netDisbursed)}
                                        </strong>
                                    </div>
                                </div>

                                {!isDon && simulation.schedule.length > 0 && (
                                    <div>
                                        <h5 style={{ color: 'var(--pfo-navy)', fontSize: 15, marginBottom: 8 }}>
                                            Tableau d’amortissement prévisionnel ({simulation.schedule.length}{' '}
                                            échéances)
                                        </h5>
                                        <div className="pfo-table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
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
                                                            <td>{l.number}</td>
                                                            <td>{l.dueDate}</td>
                                                            <td>
                                                                <strong>{formatDh(l.amount)}</strong>
                                                            </td>
                                                            <td>{formatDh(l.principal)}</td>
                                                            <td>{formatDh(l.interest)}</td>
                                                            <td>{formatDh(l.remainingBalance)}</td>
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
                                onChange={(e) => setConsents((prev) => ({ ...prev, [st]: e.target.checked }))}
                            />
                            <div style={{ fontSize: 14, lineHeight: 1.6 }}>{step.consentText || step.label}</div>
                        </label>
                    );
                }
                return <div className="pfo-alert info">{step.description || step.label}</div>;
        }
    };

    return (
        <PretFrontShell
            title={detail ? detail.prestation.label : 'Nouvelle demande'}
            subtitle={
                detail
                    ? `${detail.prestation.campaignTitle} · Étape ${stepIdx + 1} sur ${steps.length}`
                    : undefined
            }
            backTo="/pret"
            backLabel="Annuler"
        >
            {loading ? (
                <div className="pfo-card" style={{ textAlign: 'center', padding: 40 }}>
                    <div className="spinner-border text-primary mx-auto mb-2" role="status" />
                    <div>Chargement du parcours de demande…</div>
                </div>
            ) : loadError || !detail ? (
                <div className="pfo-alert danger">{loadError || 'Prestation introuvable.'}</div>
            ) : !detail.eligibility.eligible ? (
                <div className="pfo-card">
                    <div className="pfo-alert danger">
                        <strong>Vous n’êtes pas éligible à cette prestation :</strong>
                        <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                            {detail.eligibility.blockingMessages.map((m, i) => (
                                <li key={i}>{m}</li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <button type="button" className="pfo-btn secondary" onClick={() => navigate('/pret')}>
                            Retour au catalogue
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    <div className="pfo-stepper">
                        {steps.map((st, idx) => (
                            <button
                                key={st.id}
                                type="button"
                                className={`pfo-step-pill${
                                    idx === stepIdx ? ' active' : idx < stepIdx ? ' done' : ''
                                }`}
                                onClick={() => {
                                    if (idx <= stepIdx) {
                                        setStepError(null);
                                        setStepIdx(idx);
                                    }
                                }}
                            >
                                <span className="pfo-step-num">{idx < stepIdx ? '✓' : idx + 1}</span>
                                <span>{st.label}</span>
                            </button>
                        ))}
                    </div>

                    {currentStep && (
                        <div className="pfo-card">
                            <div>
                                <h3 style={{ margin: '0 0 4px', color: 'var(--pfo-navy)', fontSize: 19 }}>
                                    {stepIdx + 1}. {currentStep.label}
                                </h3>
                                {currentStep.description && (
                                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--pfo-muted)' }}>
                                        {currentStep.description}
                                    </p>
                                )}
                            </div>

                            {stepError && <div className="pfo-alert danger">{stepError}</div>}

                            {renderStepBody(currentStep)}

                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    marginTop: 12,
                                    paddingTop: 14,
                                    borderTop: '1px solid var(--pfo-line)',
                                }}
                            >
                                <button
                                    type="button"
                                    className="pfo-btn secondary"
                                    disabled={stepIdx === 0 || submitting}
                                    onClick={() => {
                                        setStepError(null);
                                        setStepIdx((i) => Math.max(0, i - 1));
                                    }}
                                >
                                    <i className="bi bi-arrow-left" /> Précédent
                                </button>

                                {stepIdx < steps.length - 1 ? (
                                    <button type="button" className="pfo-btn navy" onClick={handleNext}>
                                        Suivant <i className="bi bi-arrow-right" />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="pfo-btn"
                                        disabled={submitting}
                                        onClick={handleSubmit}
                                    >
                                        <i className="bi bi-send-check" />{' '}
                                        {submitting ? 'Envoi en cours…' : 'Soumettre ma demande'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}
        </PretFrontShell>
    );
};
