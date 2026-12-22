import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { CatalogDetail } from '../../model/pret/pretFrontTypes';
import { PretIcon } from './PretIcon';
import {
    formatDateFr,
    formatDh,
    formatFormulaAmount,
    frequencyLabel,
    mapAdvantageIcon,
    readWizardDraftStep,
    repaymentModeLabel,
    ROLE_LABELS_FR,
} from './pretFrontUtils';

export const PretPrestationDetailPage: React.FC = () => {
    const { versionId } = useParams<{ versionId: string }>();
    const navigate = useNavigate();

    const [detail, setDetail] = useState<CatalogDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!versionId) return;
        let active = true;
        setLoading(true);
        setError(null);
        pretFrontApi
            .getCatalogDetail(Number(versionId))
            .then((res) => {
                if (active) setDetail(res);
            })
            .catch((err) => {
                if (active) setError(extractFrontPretError(err));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [versionId]);

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement des détails de la prestation…</span>
            </div>
        );
    }

    if (error || !detail) {
        return (
            <div className="pfo-panel">
                <div className="pfo-empty">
                    <PretIcon name="alert" size={34} />
                    <h3>Prestation introuvable</h3>
                    <p>{error || 'Cette prestation n’est plus publiée ou n’existe pas.'}</p>
                    <Link to="/pret/prestations" className="pfo-btn secondary">
                        Retour aux prestations
                    </Link>
                </div>
            </div>
        );
    }

    const { prestation, memberProfile, resolvedFormula, eligibility } = detail;
    const formulas =
        detail.matchingFormulas && detail.matchingFormulas.length > 0
            ? detail.matchingFormulas
            : resolvedFormula
            ? [resolvedFormula]
            : [];
    const isDon = (resolvedFormula?.benefitKind || prestation.nature) === 'DON';
    const eligible = Boolean(eligibility?.eligible);
    const savedStep = readWizardDraftStep(
        memberProfile.matricule,
        prestation.versionId,
        detail.frontSteps.length
    );

    const infoParams = (detail.customParameters || []).filter(
        (p) => p.visibleFront && p.category === 'INFO'
    );
    const inputParams = (detail.customParameters || []).filter(
        (p) => p.visibleFront && p.category === 'SAISIE'
    );
    const wfSteps = (detail.workflowSteps || []).filter(
        (w) => !['REJETE', 'REJETE_METIER', 'DESISTE', 'RETOUR_DAF', 'RESCAN', 'REJETE_RESCAN', 'REJETE_POUR_SCAN'].includes((w.code || '').toUpperCase())
    );

    return (
        <div>
            {/* Deep Navy Hero Banner */}
            <div className="pfo-detail-banner">
                <div style={{ flex: 1, minWidth: 260 }}>
                    <span className="pfo-tag pink">{prestation.campaignTitle}</span>
                    <h1>{prestation.label}</h1>
                    <p>{prestation.description || prestation.tagline}</p>

                    <div className="pfo-detail-kpis">
                        <div className="pfo-detail-kpi">
                            <span>Montant applicable</span>
                            <strong>{formatFormulaAmount(resolvedFormula)}</strong>
                        </div>
                        <div className="pfo-detail-kpi">
                            <span>{isDon ? 'Nature' : 'Taux annuel'}</span>
                            <strong>
                                {isDon
                                    ? 'Don sans remboursement'
                                    : Number(prestation.annualRate || 0) === 0
                                    ? '0 %'
                                    : `${prestation.annualRate} %`}
                            </strong>
                        </div>
                        <div className="pfo-detail-kpi">
                            <span>Étapes de dépôt</span>
                            <strong>{detail.frontSteps.length} étapes</strong>
                        </div>
                        <div className="pfo-detail-kpi">
                            <span>Votre profil détecté</span>
                            <strong>
                                {memberProfile.population === 'RETIRED' ? 'Retraité' : 'Actif'} ·{' '}
                                {memberProfile.gradeLabel}
                            </strong>
                        </div>
                    </div>
                </div>

                <div className="pfo-detail-cta-box">
                    {prestation.activeRequestId ? (
                        <button
                            type="button"
                            className="pfo-btn"
                            onClick={() => navigate(`/pret/mes-demandes/${prestation.activeRequestId}`)}
                        >
                            <PretIcon name="file" size={16} />
                            <span>Suivre ma demande en cours</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="pfo-btn"
                            disabled={!eligible}
                            onClick={() => navigate(`/pret/demande/${prestation.versionId}`)}
                        >
                            <PretIcon name="plus" size={16} />
                            <span>
                                {savedStep
                                    ? `Reprendre (Étape ${savedStep}/${detail.frontSteps.length})`
                                    : isDon
                                    ? 'Demander ce don'
                                    : 'Demander ce prêt'}
                            </span>
                        </button>
                    )}

                    <Link
                        to={`/pret/simulation?versionId=${prestation.versionId}`}
                        className="pfo-btn white-cta"
                    >
                        <PretIcon name="chart" size={16} />
                        <span>Simuler &amp; calculer mes charges</span>
                    </Link>
                </div>
            </div>

            {!eligible && eligibility.blockingMessages.length > 0 && (
                <div className="pfo-note danger" style={{ marginBottom: 22 }} role="alert">
                    <PretIcon name="alert" size={18} />
                    <div>
                        <strong>Vous n’êtes pas éligible actuellement à cette prestation</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                            {eligibility.blockingMessages.map((msg, idx) => (
                                <li key={idx}>{msg}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* Advantages */}
            {prestation.advantages && prestation.advantages.length > 0 && (
                <div className="pfo-advantages-grid">
                    {prestation.advantages.map((adv, idx) => (
                        <div key={idx} className="pfo-advantage-box">
                            <div className="pfo-advantage-icon">
                                <PretIcon name={mapAdvantageIcon(adv.icon)} size={19} />
                            </div>
                            <h3>{adv.titleFr}</h3>
                            {adv.descFr && <p>{adv.descFr}</p>}
                        </div>
                    ))}
                </div>
            )}

            <div className="pfo-ratio">
                {/* Left Main Column */}
                <div className="pfo-stack">
                    {/* Plafonds & Formules */}
                    {formulas.length > 0 && (
                        <div className="pfo-panel">
                            <div className="pfo-panel-head">
                                <h2>Formules &amp; plafonds applicables à votre profil</h2>
                            </div>
                            <div className="pfo-tablebox">
                                <div className="pfo-table-scroll">
                                    <table className="pfo-table">
                                        <thead>
                                            <tr>
                                                <th>Formule</th>
                                                <th>Minimum</th>
                                                <th>Maximum</th>
                                                <th>Palier</th>
                                                <th>Durée max</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {formulas.map((f) => (
                                                <tr key={f.rangeId}>
                                                    <td>
                                                        <strong>{f.label || 'Formule standard'}</strong>
                                                        <span className="sub">
                                                            {f.benefitKind === 'DON' ? 'Don' : 'Prêt'} ·{' '}
                                                            {f.calculationMode === 'FIXED'
                                                                ? 'Montant fixe'
                                                                : f.calculationMode === 'PERCENTAGE'
                                                                ? `${f.percentageRate ?? 0} % du justificatif`
                                                                : 'Montant modulable'}
                                                        </span>
                                                    </td>
                                                    <td className="pfo-amount">{formatDh(f.minAmount)}</td>
                                                    <td className="pfo-amount">{formatDh(f.maxAmount)}</td>
                                                    <td className="pfo-amount">
                                                        {f.calculationMode === 'RANGE'
                                                            ? formatDh(f.stepAmount)
                                                            : '—'}
                                                    </td>
                                                    <td>
                                                        {f.benefitKind === 'DON'
                                                            ? '—'
                                                            : f.maxMonths
                                                            ? `${f.maxMonths} mois`
                                                            : f.maxYears
                                                            ? `${f.maxYears} ans`
                                                            : '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Eligibility Rules Evaluated Live */}
                    <div className="pfo-panel">
                        <div className="pfo-panel-head">
                            <h2>Conditions d’éligibilité vérifiées sur votre profil</h2>
                            <span className={`pfo-tag ${eligible ? '' : 'danger'}`}>
                                {eligible ? 'Profil éligible' : 'Condition bloquante'}
                            </span>
                        </div>

                        {eligibility.evaluations.length === 0 ? (
                            <p>Aucune restriction spécifique configurée pour cette campagne.</p>
                        ) : (
                            <div className="pfo-rule-list">
                                {eligibility.evaluations.map((rule, idx) => (
                                    <div
                                        key={`${rule.code}-${idx}`}
                                        className={`pfo-rule-row ${
                                            rule.passed ? 'conforme' : 'non-conforme'
                                        }`}
                                    >
                                        <div>
                                            <strong>{rule.label}</strong>
                                            <small>
                                                {rule.passed
                                                    ? 'Condition satisfaite'
                                                    : rule.failureMessage || 'Condition non remplie'}
                                            </small>
                                        </div>
                                        <div style={{ textAlign: 'right', flex: 'none' }}>
                                            <span
                                                className={`pfo-tag ${
                                                    rule.passed
                                                        ? ''
                                                        : rule.effect === 'AVERTISSEMENT'
                                                        ? 'warning'
                                                        : 'danger'
                                                }`}
                                            >
                                                {rule.passed
                                                    ? 'Conforme'
                                                    : rule.effect === 'AVERTISSEMENT'
                                                    ? 'Attention'
                                                    : 'Non conforme'}
                                            </span>
                                            {rule.examinedValue && (
                                                <small style={{ marginTop: 4 }}>{rule.examinedValue}</small>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Modalités, Charges & Pièces à préparer */}
                    <div className="pfo-panel">
                        <div className="pfo-panel-head">
                            <h2>Modalités de remboursement, charges &amp; pièces à préparer</h2>
                        </div>

                        <dl className="pfo-dl">
                            {(detail.repaymentOptions || []).map((opt) => (
                                <div key={opt.id}>
                                    <dt>{repaymentModeLabel(opt.mode)}</dt>
                                    <dd>
                                        {frequencyLabel(opt.frequency)} · {opt.minInstalments} à{' '}
                                        {opt.maxInstalments} échéances
                                    </dd>
                                </div>
                            ))}

                            {(detail.charges || []).map((c) => (
                                <div key={c.id}>
                                    <dt>{c.description || c.code}</dt>
                                    <dd>
                                        {c.ratePercent
                                            ? `${c.ratePercent} %`
                                            : c.fixedAmount
                                            ? formatDh(c.fixedAmount)
                                            : 'À confirmer'}
                                    </dd>
                                </div>
                            ))}

                            {infoParams.map((p) => (
                                <div key={p.id}>
                                    <dt>{p.label}</dt>
                                    <dd>
                                        {p.defaultValue || '—'}
                                        {p.unit ? ` ${p.unit}` : ''}
                                    </dd>
                                </div>
                            ))}

                            {(prestation.startDate || prestation.endDate) && (
                                <div>
                                    <dt>Période de la campagne</dt>
                                    <dd>
                                        {formatDateFr(prestation.startDate)} →{' '}
                                        {formatDateFr(prestation.endDate)}
                                    </dd>
                                </div>
                            )}
                        </dl>

                        {detail.requiredDocuments.length > 0 && (
                            <>
                                <div className="pfo-divider" />
                                <h3 style={{ marginBottom: 10 }}>Pièces justificatives à préparer</h3>
                                <ul className="pfo-checklist">
                                    {detail.requiredDocuments.map((doc) => (
                                        <li key={doc.id}>
                                            <PretIcon name="file" size={17} />
                                            <div>
                                                <strong style={{ display: 'block', color: 'var(--ink)' }}>
                                                    {doc.label}{' '}
                                                    {doc.mandatory && (
                                                        <span
                                                            className="pfo-tag pink"
                                                            style={{ marginLeft: 6 }}
                                                        >
                                                            Obligatoire
                                                        </span>
                                                    )}
                                                    {doc.documentPhase === 'PHASE_2' && (
                                                        <span
                                                            className="pfo-tag neutral"
                                                            style={{ marginLeft: 6 }}
                                                        >
                                                            Phase 2
                                                        </span>
                                                    )}
                                                </strong>
                                                <small style={{ color: 'var(--muted)' }}>
                                                    {doc.description ? `${doc.description} · ` : ''}
                                                    Formats : {(doc.extensions || 'PDF').toUpperCase()} · Max{' '}
                                                    {Math.round(
                                                        (doc.maxSizeBytes || 10485760) / (1024 * 1024)
                                                    )}{' '}
                                                    Mo
                                                </small>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}

                        {inputParams.length > 0 && (
                            <>
                                <div className="pfo-divider" />
                                <h3 style={{ marginBottom: 10 }}>
                                    Informations demandées lors du dépôt
                                </h3>
                                <ul className="pfo-checklist">
                                    {inputParams.map((p) => (
                                        <li key={p.id}>
                                            <PretIcon name="info" size={17} />
                                            <span>
                                                {p.label}
                                                {p.required ? ' *' : ''}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </div>
                </div>

                {/* Right Side Column: Steps & Unified Workflow Preview */}
                <div className="pfo-stack">
                    <div className="pfo-panel">
                        <div className="pfo-panel-head">
                            <h2>Étapes de votre demande en ligne</h2>
                        </div>
                        <div className="pfo-wf-track">
                            {detail.frontSteps.map((step, idx) => (
                                <div
                                    key={step.id}
                                    className={`pfo-wf-node ${idx === 0 ? 'current' : ''}`}
                                >
                                    <span className="pfo-wf-dot" />
                                    <div className="pfo-wf-head">
                                        <strong>
                                            {idx + 1}. {step.label}
                                        </strong>
                                    </div>
                                    {step.description && (
                                        <p style={{ fontSize: 12.5, marginTop: 4 }}>
                                            {step.description}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="pfo-form-actions">
                            <Link
                                to={`/pret/simulation?versionId=${prestation.versionId}`}
                                className="pfo-btn secondary small"
                            >
                                Simuler
                            </Link>
                            {!prestation.activeRequestId && (
                                <button
                                    type="button"
                                    className="pfo-btn small"
                                    disabled={!eligible}
                                    onClick={() => navigate(`/pret/demande/${prestation.versionId}`)}
                                >
                                    <span>Commencer la demande</span>
                                    <PretIcon name="arrow" size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    {wfSteps.length > 0 && (
                        <div className="pfo-panel">
                            <div className="pfo-panel-head">
                                <h2>Circuit de suivi &amp; validation</h2>
                            </div>
                            <p style={{ fontSize: 13, marginBottom: 16 }}>
                                Après soumission, vous suivez l’avancement exact de votre dossier
                                entre votre espace et les services FOS :
                            </p>
                            <div className="pfo-wf-track">
                                {wfSteps.map((wf) => {
                                    const isAdh = (wf.responsibleRole || '').toUpperCase() === 'ADHERENT';
                                    return (
                                        <div
                                            key={wf.id}
                                            className={`pfo-wf-node ${wf.initialState ? 'done' : ''}`}
                                        >
                                            <span className="pfo-wf-dot" />
                                            <div className="pfo-wf-head">
                                                <strong>{wf.frontofficeLabel}</strong>
                                                <span
                                                    className={`pfo-actor-chip${
                                                        isAdh ? ' adherent' : ''
                                                    }`}
                                                >
                                                    {ROLE_LABELS_FR[wf.responsibleRole] ||
                                                        wf.responsibleRole}
                                                </span>
                                            </div>
                                            {wf.frontDescription && (
                                                <p style={{ fontSize: 12, marginTop: 4 }}>
                                                    {wf.frontDescription}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
