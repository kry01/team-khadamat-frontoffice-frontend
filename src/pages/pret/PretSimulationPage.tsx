import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { AmortizationPreview, CatalogDetail } from '../../model/pret/pretFrontTypes';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatDateFr,
    formatDh,
    frequencyLabel,
    getWizardDraftKey,
    repaymentModeLabel,
} from './pretFrontUtils';

export const PretSimulationPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { catalog, profile, loading: catalogLoading } = usePretFront();

    const queryVersionId = searchParams.get('versionId');
    const [selectedVersionId, setSelectedVersionId] = useState<number | null>(
        queryVersionId ? Number(queryVersionId) : null
    );
    const [detail, setDetail] = useState<CatalogDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const [selectedRangeId, setSelectedRangeId] = useState<number | null>(null);
    const [requestedAmount, setRequestedAmount] = useState<number>(0);
    const [declaredBaseAmount, setDeclaredBaseAmount] = useState<number>(2000);
    const [repaymentMode, setRepaymentMode] = useState<string>('PRIME');
    const [instalments, setInstalments] = useState<number>(12);

    const [simulation, setSimulation] = useState<AmortizationPreview | null>(null);
    const [simLoading, setSimLoading] = useState(false);
    const [showSchedule, setShowSchedule] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const simulatableCatalog = useMemo(
        () =>
            catalog.filter(
                (c) => c.active !== false && (c.versionStatus || '').toUpperCase() === 'PUBLIEE'
            ),
        [catalog]
    );

    // Initialize default selected prestation from catalog
    useEffect(() => {
        if (simulatableCatalog.length === 0) return;
        const fromQuery = queryVersionId ? Number(queryVersionId) : null;
        if (fromQuery && simulatableCatalog.some((c) => c.versionId === fromQuery)) {
            setSelectedVersionId(fromQuery);
            return;
        }
        if (
            !selectedVersionId ||
            !simulatableCatalog.some((c) => c.versionId === selectedVersionId)
        ) {
            const firstEligible =
                simulatableCatalog.find((c) => c.eligibility?.eligible) || simulatableCatalog[0];
            setSelectedVersionId(firstEligible.versionId);
        }
    }, [simulatableCatalog, queryVersionId, selectedVersionId]);

    // Load catalog detail whenever selectedVersionId changes
    useEffect(() => {
        if (!selectedVersionId) return;
        let active = true;
        setDetailLoading(true);
        setError(null);
        setSimulation(null);
        setShowSchedule(false);

        pretFrontApi
            .getCatalogDetail(selectedVersionId)
            .then((data) => {
                if (!active) return;
                setDetail(data);
                const firstFormula =
                    (data.matchingFormulas && data.matchingFormulas[0]) ||
                    data.resolvedFormula ||
                    null;
                setSelectedRangeId(firstFormula?.rangeId ?? null);
                setRequestedAmount(Number(firstFormula?.minAmount || 0));
                setDeclaredBaseAmount(2000);

                const linkedRep =
                    (data.repaymentOptions || []).find(
                        (o) => firstFormula?.rangeId != null && o.rangeId === firstFormula.rangeId
                    ) ||
                    (data.repaymentOptions || []).find((o) => o.rangeId == null) ||
                    data.repaymentOptions?.[0];

                if (linkedRep) {
                    setRepaymentMode(linkedRep.mode);
                    setInstalments(linkedRep.maxInstalments);
                } else {
                    setRepaymentMode('PRIME');
                    setInstalments(12);
                }
            })
            .catch((err) => {
                if (active) setError(extractFrontPretError(err));
            })
            .finally(() => {
                if (active) setDetailLoading(false);
            });

        return () => {
            active = false;
        };
    }, [selectedVersionId]);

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

    // Build up to 9 quick palier buttons
    const paliers = useMemo(() => {
        if (!formula || calcMode !== 'RANGE') return [];
        const min = Number(formula.minAmount || 0);
        const max = Number(formula.maxAmount || 0);
        const step = Math.max(1000, Number(formula.stepAmount || 5000));
        if (min >= max) return [min];
        const totalSteps = Math.floor((max - min) / step);
        const stride = totalSteps > 8 ? Math.ceil(totalSteps / 7) * step : step;
        const list: number[] = [];
        for (let v = min; v <= max && list.length < 9; v += stride) {
            list.push(v);
        }
        if (list[list.length - 1] !== max) list.push(max);
        return list;
    }, [formula, calcMode]);

    const handleSelectFormula = (nextFormula: (typeof matchingFormulas)[number]) => {
        setSelectedRangeId(nextFormula.rangeId);
        setRequestedAmount(Number(nextFormula.minAmount || 0));
        setSimulation(null);
        if (detail) {
            const linked = detail.repaymentOptions.filter((o) => o.rangeId === nextFormula.rangeId);
            const pool =
                linked.length > 0
                    ? linked
                    : detail.repaymentOptions.filter((o) => o.rangeId == null);
            const chosen = pool.find((o) => o.mode === repaymentMode) || pool[0];
            if (chosen) {
                setRepaymentMode(chosen.mode);
                setInstalments(chosen.maxInstalments);
            }
        }
    };

    const handleSimulate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!detail || !formula || simLoading) return;
        setSimLoading(true);
        setError(null);
        try {
            const res = await pretFrontApi.simulate({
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
            setSimulation(res);
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setSimLoading(false);
        }
    };

    const handleApplyWithSimulation = () => {
        if (!detail) return;
        if (profile?.matricule) {
            try {
                const key = getWizardDraftKey(profile.matricule, detail.prestation.versionId);
                const existingRaw = localStorage.getItem(key);
                const existing = existingRaw ? JSON.parse(existingRaw) : {};
                localStorage.setItem(
                    key,
                    JSON.stringify({
                        ...existing,
                        selectedRangeId: formula?.rangeId ?? null,
                        requestedAmount,
                        declaredBaseAmount,
                        instalments: isDon ? 0 : instalments,
                        repaymentMode: isDon ? 'NONE' : activeRepayment?.mode || repaymentMode,
                        updatedAt: Date.now(),
                    })
                );
            } catch {
                // ignore storage errors
            }
        }
        navigate(`/pret/demande/${detail.prestation.versionId}`);
    };

    if (catalogLoading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement du simulateur…</span>
            </div>
        );
    }

    if (simulatableCatalog.length === 0) {
        return (
            <div>
                <div className="pfo-heading">
                    <div>
                        <h1>Simulateur de prêt &amp; don</h1>
                        <p>
                            Estimez vos échéances, frais, quotité cessible et vérifiez votre
                            éligibilité avant de déposer un dossier.
                        </p>
                    </div>
                </div>
                <div className="pfo-panel">
                    <div className="pfo-empty">
                        <PretIcon name="chart" size={34} />
                        <h3>Aucune prestation ouverte à la simulation</h3>
                        <p>
                            Dès qu’une campagne Prêt ou Don sera publiée par la Fondation, vous
                            pourrez la simuler ici.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const eligible = Boolean(detail?.eligibility?.eligible);

    return (
        <div className="pfo-stack">
            <div className="pfo-heading" style={{ marginBottom: 4 }}>
                <div>
                    <h1>Simulateur de prêt &amp; don</h1>
                    <p>
                        Cette simulation est indicative et basée sur les barèmes en vigueur et votre
                        profil ({profile?.population === 'RETIRED' ? 'Retraité' : 'Actif'} ·{' '}
                        {profile?.gradeLabel || 'Adhérent'}).
                    </p>
                </div>
            </div>

            {error && (
                <div className="pfo-note danger" role="alert">
                    <PretIcon name="alert" size={18} />
                    <div>{error}</div>
                </div>
            )}

            <div className="pfo-ratio">
                {/* Left: Configuration Form */}
                <div className="pfo-panel">
                    <div className="pfo-panel-head">
                        <h2>Paramètres de votre financement</h2>
                    </div>

                    <form onSubmit={handleSimulate} className="pfo-stack" style={{ gap: 18 }}>
                        <div className="pfo-field">
                            <label htmlFor="sim-prestation">Prestation</label>
                            <select
                                id="sim-prestation"
                                value={selectedVersionId ?? ''}
                                onChange={(e) => {
                                    const nextId = Number(e.target.value);
                                    setSelectedVersionId(nextId);
                                    setSearchParams({ versionId: String(nextId) }, { replace: true });
                                }}
                            >
                                {simulatableCatalog.map((c) => (
                                    <option key={c.versionId} value={c.versionId}>
                                        {c.label} — {c.campaignTitle}
                                        {!c.eligibility?.eligible ? ' (Non éligible)' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {detailLoading ? (
                            <div className="pfo-loading" style={{ padding: 28 }}>
                                <div className="pfo-spinner" />
                                <span>Chargement des paramètres de la prestation…</span>
                            </div>
                        ) : detail && formula ? (
                            <>
                                {matchingFormulas.length > 1 && (
                                    <div className="pfo-field">
                                        <label>Choisissez votre formule</label>
                                        <div className="pfo-formula-cards">
                                            {matchingFormulas.map((f) => {
                                                const isSel = formula.rangeId === f.rangeId;
                                                return (
                                                    <button
                                                        key={f.rangeId}
                                                        type="button"
                                                        className={`pfo-formula-choice${
                                                            isSel ? ' selected' : ''
                                                        }`}
                                                        onClick={() => handleSelectFormula(f)}
                                                    >
                                                        <strong
                                                            style={{
                                                                fontSize: 13.5,
                                                                color: 'var(--fos-navy)',
                                                            }}
                                                        >
                                                            {f.label || `Formule #${f.rangeId}`}
                                                        </strong>
                                                        <span
                                                            style={{
                                                                fontSize: 13,
                                                                fontWeight: 700,
                                                                color: 'var(--fos-pink)',
                                                            }}
                                                        >
                                                            {formatDh(f.minAmount)} —{' '}
                                                            {formatDh(f.maxAmount)}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                <div className="pfo-divider" style={{ margin: '4px 0' }} />

                                {/* Amount Control */}
                                {calcMode === 'FIXED' ? (
                                    <div className="pfo-soft-block">
                                        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                            {isDon
                                                ? 'Montant forfaitaire du Don (selon votre échelle)'
                                                : 'Montant fixe du Prêt'}
                                        </div>
                                        <div
                                            style={{
                                                fontSize: 26,
                                                fontWeight: 700,
                                                color: 'var(--fos-navy)',
                                                marginTop: 4,
                                            }}
                                        >
                                            {formatDh(formula.minAmount)}
                                        </div>
                                    </div>
                                ) : calcMode === 'PERCENTAGE' ? (
                                    <div className="pfo-field">
                                        <label htmlFor="sim-base-amount">
                                            Montant du justificatif (DH) — Prise en charge{' '}
                                            {formula.percentageRate ?? 0} %
                                        </label>
                                        <input
                                            id="sim-base-amount"
                                            type="number"
                                            min={50}
                                            step={50}
                                            value={declaredBaseAmount}
                                            onChange={(e) => {
                                                setDeclaredBaseAmount(
                                                    Math.max(0, Number(e.target.value) || 0)
                                                );
                                                setSimulation(null);
                                            }}
                                        />
                                    </div>
                                ) : (
                                    <div className="pfo-field">
                                        <div className="pfo-spread">
                                            <label htmlFor="sim-amount">Montant souhaité (DH)</label>
                                            <strong
                                                style={{
                                                    fontSize: 18,
                                                    color: 'var(--fos-pink)',
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}
                                            >
                                                {formatDh(requestedAmount)}
                                            </strong>
                                        </div>
                                        <input
                                            id="sim-amount"
                                            type="range"
                                            className="pfo-range"
                                            min={formula.minAmount}
                                            max={formula.maxAmount}
                                            step={Math.max(1, Number(formula.stepAmount || 1000))}
                                            value={requestedAmount}
                                            onChange={(e) => {
                                                setRequestedAmount(Number(e.target.value));
                                                setSimulation(null);
                                            }}
                                        />
                                        <div
                                            className="pfo-spread"
                                            style={{ fontSize: 12, color: 'var(--muted)' }}
                                        >
                                            <span>Min : {formatDh(formula.minAmount)}</span>
                                            <span>
                                                Palier : {formatDh(formula.stepAmount || 1000)}
                                            </span>
                                            <span>Max : {formatDh(formula.maxAmount)}</span>
                                        </div>

                                        {paliers.length > 1 && (
                                            <div
                                                className="pfo-paliers"
                                                role="group"
                                                aria-label="Paliers rapides"
                                            >
                                                {paliers.map((val) => (
                                                    <button
                                                        key={val}
                                                        type="button"
                                                        className={`pfo-palier-pill${
                                                            requestedAmount === val ? ' active' : ''
                                                        }`}
                                                        onClick={() => {
                                                            setRequestedAmount(val);
                                                            setSimulation(null);
                                                        }}
                                                    >
                                                        {formatDh(val)}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Duration & Repayment Mode */}
                                {!isDon && activeRepayment && (
                                    <>
                                        <div className="pfo-divider" style={{ margin: '4px 0' }} />

                                        {formulaRepayments.length > 1 && (
                                            <div className="pfo-field">
                                                <label>Mode de prélèvement</label>
                                                <div className="pfo-actions">
                                                    {formulaRepayments.map((opt) => {
                                                        const active =
                                                            opt.mode === activeRepayment.mode;
                                                        return (
                                                            <button
                                                                key={`${opt.id}-${opt.mode}`}
                                                                type="button"
                                                                className={`pfo-palier-pill${
                                                                    active ? ' active' : ''
                                                                }`}
                                                                onClick={() => {
                                                                    setRepaymentMode(opt.mode);
                                                                    setInstalments(
                                                                        opt.maxInstalments
                                                                    );
                                                                    setSimulation(null);
                                                                }}
                                                            >
                                                                {repaymentModeLabel(opt.mode)}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        <div className="pfo-field">
                                            <div className="pfo-spread">
                                                <label htmlFor="sim-inst">
                                                    Nombre d’échéances (
                                                    {frequencyLabel(activeRepayment.frequency)})
                                                </label>
                                                <strong
                                                    style={{
                                                        fontSize: 17,
                                                        color: 'var(--fos-navy)',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                >
                                                    {instalments}{' '}
                                                    {activeRepayment.frequency === 'MONTHLY'
                                                        ? 'mois'
                                                        : 'primes'}
                                                </strong>
                                            </div>

                                            {activeRepayment.minInstalments ===
                                            activeRepayment.maxInstalments ? (
                                                <div className="pfo-note">
                                                    <PretIcon name="info" size={16} />
                                                    <div>
                                                        Durée fixe :{' '}
                                                        <strong>
                                                            {activeRepayment.minInstalments}{' '}
                                                            échéances
                                                        </strong>{' '}
                                                        ({repaymentModeLabel(activeRepayment.mode)})
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <input
                                                        id="sim-inst"
                                                        type="range"
                                                        className="pfo-range"
                                                        min={activeRepayment.minInstalments}
                                                        max={activeRepayment.maxInstalments}
                                                        step={1}
                                                        value={Math.min(
                                                            activeRepayment.maxInstalments,
                                                            Math.max(
                                                                activeRepayment.minInstalments,
                                                                instalments
                                                            )
                                                        )}
                                                        onChange={(e) => {
                                                            setInstalments(Number(e.target.value));
                                                            setSimulation(null);
                                                        }}
                                                    />
                                                    <div
                                                        className="pfo-spread"
                                                        style={{
                                                            fontSize: 12,
                                                            color: 'var(--muted)',
                                                        }}
                                                    >
                                                        <span>
                                                            Min : {activeRepayment.minInstalments}
                                                        </span>
                                                        <span>
                                                            {repaymentModeLabel(
                                                                activeRepayment.mode
                                                            )}
                                                        </span>
                                                        <span>
                                                            Max : {activeRepayment.maxInstalments}
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </>
                                )}

                                <div className="pfo-form-actions">
                                    <Link
                                        to={`/pret/prestations/${detail.prestation.versionId}`}
                                        className="pfo-textlink"
                                    >
                                        <span>Voir la fiche complète</span>
                                        <PretIcon name="chevron" size={14} />
                                    </Link>
                                    <button
                                        type="submit"
                                        className="pfo-btn"
                                        disabled={simLoading}
                                    >
                                        <PretIcon name="check" size={16} />
                                        <span>
                                            {simLoading
                                                ? 'Calcul en cours…'
                                                : 'Calculer ma simulation'}
                                        </span>
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="pfo-note warning">
                                <PretIcon name="alert" size={18} />
                                <div>
                                    Aucune formule ne correspond actuellement à votre profil pour
                                    cette prestation.
                                </div>
                            </div>
                        )}
                    </form>
                </div>

                {/* Right: Simulation Result */}
                <div className="pfo-panel">
                    <div className="pfo-panel-head">
                        <h2>Résultat estimatif</h2>
                    </div>

                    {!simulation ? (
                        <div className="pfo-stack" style={{ gap: 14 }}>
                            <div className="pfo-note">
                                <PretIcon name="info" size={18} />
                                <div>
                                    Sélectionnez la prestation, le montant et le nombre d’échéances
                                    puis cliquez sur <strong>« Calculer ma simulation »</strong>{' '}
                                    pour afficher vos charges, votre quotité cessible et votre
                                    échéancier prévisionnel.
                                </div>
                            </div>
                            {detail && !eligible && detail.eligibility.blockingMessages.length > 0 && (
                                <div className="pfo-note danger">
                                    <PretIcon name="alert" size={18} />
                                    <div>
                                        <strong>Attention — conditions non remplies :</strong>
                                        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                                            {detail.eligibility.blockingMessages.map((m, i) => (
                                                <li key={i}>{m}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="pfo-stack" style={{ gap: 16 }}>
                            <div
                                className={`pfo-note ${
                                    eligible && simulation.qcCompliant !== false
                                        ? 'success'
                                        : 'danger'
                                }`}
                            >
                                <PretIcon
                                    name={
                                        eligible && simulation.qcCompliant !== false
                                            ? 'check'
                                            : 'alert'
                                    }
                                    size={18}
                                />
                                <div>
                                    <strong>
                                        {eligible && simulation.qcCompliant !== false
                                            ? 'Vous remplissez les conditions d’éligibilité vérifiées.'
                                            : !eligible
                                            ? 'Une ou plusieurs conditions d’éligibilité ne sont pas remplies.'
                                            : 'Quotité cessible insuffisante pour cette durée.'}
                                    </strong>
                                    {simulation.qcCompliant === false && simulation.qcMessage && (
                                        <p>{simulation.qcMessage}</p>
                                    )}
                                </div>
                            </div>

                            <dl className="pfo-dl">
                                <div>
                                    <dt>{isDon ? 'Montant du Don' : 'Montant financé'}</dt>
                                    <dd style={{ color: 'var(--fos-pink)', fontSize: 16 }}>
                                        {formatDh(simulation.grantedAmount)}
                                    </dd>
                                </div>
                                {!isDon && (
                                    <div>
                                        <dt>Montant par échéance</dt>
                                        <dd>{formatDh(simulation.instalmentAmount)}</dd>
                                    </div>
                                )}
                                {!isDon && (
                                    <div>
                                        <dt>Échéances &amp; mode</dt>
                                        <dd>
                                            {simulation.instalments} ·{' '}
                                            {repaymentModeLabel(simulation.repaymentMode)}
                                        </dd>
                                    </div>
                                )}
                                <div>
                                    <dt>Frais de dossier / Contribution</dt>
                                    <dd>{formatDh(simulation.processingFee)}</dd>
                                </div>
                                <div>
                                    <dt>Assurance</dt>
                                    <dd>{formatDh(simulation.insuranceAmount)}</dd>
                                </div>
                                <div>
                                    <dt>Montant net estimé à virer</dt>
                                    <dd style={{ color: 'var(--success)', fontSize: 16 }}>
                                        {formatDh(simulation.netDisbursed)}
                                    </dd>
                                </div>
                                {!isDon && simulation.firstDueDate && (
                                    <div>
                                        <dt>Période prévisionnelle</dt>
                                        <dd>
                                            {formatDateFr(simulation.firstDueDate)} →{' '}
                                            {formatDateFr(simulation.lastDueDate)}
                                        </dd>
                                    </div>
                                )}
                                {simulation.qcApplicable && simulation.currentQc != null && (
                                    <div>
                                        <dt>Quotité cessible restante</dt>
                                        <dd>
                                            {formatDh(simulation.qcAfterInstalment)} (sur{' '}
                                            {formatDh(simulation.currentQc)})
                                        </dd>
                                    </div>
                                )}
                            </dl>

                            {detail && detail.eligibility.evaluations.length > 0 && (
                                <>
                                    <div className="pfo-divider" style={{ margin: '4px 0' }} />
                                    <h3>Contrôle des conditions d’éligibilité</h3>
                                    <div className="pfo-rule-list">
                                        {detail.eligibility.evaluations.map((r, idx) => (
                                            <div
                                                key={`${r.code}-${idx}`}
                                                className={`pfo-rule-row ${
                                                    r.passed ? 'conforme' : 'non-conforme'
                                                }`}
                                            >
                                                <div>
                                                    <strong>{r.label}</strong>
                                                    <small>
                                                        {r.passed
                                                            ? 'Condition conforme'
                                                            : r.failureMessage || 'Non conforme'}
                                                    </small>
                                                </div>
                                                <span
                                                    className={`pfo-tag ${
                                                        r.passed
                                                            ? ''
                                                            : r.effect === 'AVERTISSEMENT'
                                                            ? 'warning'
                                                            : 'danger'
                                                    }`}
                                                >
                                                    {r.passed ? 'Conforme' : 'Non conforme'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}

                            <div className="pfo-form-actions">
                                {!isDon && simulation.schedule.length > 0 && (
                                    <button
                                        type="button"
                                        className="pfo-btn secondary small"
                                        onClick={() => setShowSchedule((s) => !s)}
                                    >
                                        <PretIcon name="calendar" size={15} />
                                        <span>
                                            {showSchedule
                                                ? 'Masquer l’échéancier'
                                                : `Voir l’échéancier (${simulation.schedule.length})`}
                                        </span>
                                    </button>
                                )}

                                {detail && !detail.prestation.activeRequestId ? (
                                    <button
                                        type="button"
                                        className="pfo-btn small"
                                        disabled={!eligible || simulation.qcCompliant === false}
                                        onClick={handleApplyWithSimulation}
                                    >
                                        <span>Déposer avec ces choix</span>
                                        <PretIcon name="arrow" size={15} />
                                    </button>
                                ) : detail?.prestation.activeRequestId ? (
                                    <Link
                                        to={`/pret/mes-demandes/${detail.prestation.activeRequestId}`}
                                        className="pfo-btn navy small"
                                    >
                                        Suivre ma demande en cours
                                    </Link>
                                ) : null}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Expandable Amortization Schedule */}
            {simulation && showSchedule && simulation.schedule.length > 0 && (
                <div className="pfo-tablebox">
                    <div className="pfo-table-heading">
                        <h2>
                            Tableau d’amortissement prévisionnel ({simulation.schedule.length}{' '}
                            échéances)
                        </h2>
                    </div>
                    <div className="pfo-table-scroll" style={{ maxHeight: 420, overflowY: 'auto' }}>
                        <table className="pfo-table">
                            <thead>
                                <tr>
                                    <th>N°</th>
                                    <th>Date prévisionnelle</th>
                                    <th>Échéance</th>
                                    <th>Capital amorti</th>
                                    <th>Intérêts</th>
                                    <th>Capital restant</th>
                                </tr>
                            </thead>
                            <tbody>
                                {simulation.schedule.map((row) => (
                                    <tr key={row.number}>
                                        <td>
                                            <strong>#{row.number}</strong>
                                        </td>
                                        <td>{formatDateFr(row.dueDate)}</td>
                                        <td className="pfo-amount">
                                            <strong>{formatDh(row.amount)}</strong>
                                        </td>
                                        <td className="pfo-amount">{formatDh(row.principal)}</td>
                                        <td className="pfo-amount">{formatDh(row.interest)}</td>
                                        <td className="pfo-amount">
                                            {formatDh(row.remainingBalance)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};
