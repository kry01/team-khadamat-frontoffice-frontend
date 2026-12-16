import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { CatalogPrestation, MemberProfile } from '../../model/pret/pretFrontTypes';
import { formatDh, PretFrontShell } from './PretFrontShell';

export const PretCatalogPage: React.FC = () => {
    const navigate = useNavigate();
    const [profile, setProfile] = useState<MemberProfile | null>(null);
    const [catalog, setCatalog] = useState<CatalogPrestation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const [prof, items] = await Promise.all([
                    pretFrontApi.getProfile(),
                    pretFrontApi.getCatalog(),
                ]);
                if (!active) return;
                setProfile(prof);
                setCatalog(items);
            } catch (err) {
                if (active) setError(extractFrontPretError(err));
            } finally {
                if (active) setLoading(false);
            }
        };
        load();
        return () => {
            active = false;
        };
    }, []);

    return (
        <PretFrontShell
            title="Prêts & Dons disponibles"
            subtitle={
                profile
                    ? `Profil connecté : ${profile.population === 'RETIRED' ? 'Retraité' : 'Actif'} · ${profile.gradeLabel} · PPR ${profile.matricule}`
                    : 'Votre éligibilité et votre formule (Prêt ou Don) sont calculées automatiquement depuis votre profil.'
            }
        >
            {error && <div className="pfo-alert danger mb-3">{error}</div>}

            {loading ? (
                <div className="pfo-card" style={{ textAlign: 'center', padding: 40 }}>
                    <div className="spinner-border text-primary mx-auto mb-2" role="status" />
                    <div style={{ color: 'var(--pfo-muted)' }}>Chargement des prestations publiées…</div>
                </div>
            ) : catalog.length === 0 ? (
                <div className="pfo-card" style={{ textAlign: 'center', padding: 40 }}>
                    <h4 style={{ color: 'var(--pfo-navy)', marginBottom: 8 }}>
                        Aucune prestation Prêt/Don publiée pour le moment
                    </h4>
                    <p style={{ color: 'var(--pfo-muted)', margin: 0 }}>
                        Les prestations publiées par la Fondation apparaîtront automatiquement ici.
                    </p>
                </div>
            ) : (
                <div className="pfo-grid">
                    {catalog.map((item) => {
                        const formula = item.resolvedFormula;
                        const kind = formula?.benefitKind || item.nature;
                        const isDon = kind === 'DON';
                        const eligible = item.eligibility?.eligible;

                        return (
                            <div key={item.versionId} className="pfo-card">
                                <div className="pfo-badges">
                                    <span
                                        className={`pfo-badge ${
                                            isDon ? 'success' : item.nature === 'PRET_DON' ? 'pink' : 'navy'
                                        }`}
                                    >
                                        {item.nature === 'PRET_DON'
                                            ? isDon
                                                ? 'Don (selon votre échelle)'
                                                : 'Prêt (selon votre échelle)'
                                            : isDon
                                            ? 'Don'
                                            : 'Prêt'}
                                    </span>
                                    {item.badge && <span className="pfo-badge pink">{item.badge}</span>}
                                    <span className={`pfo-badge ${eligible ? 'success' : 'danger'}`}>
                                        {eligible ? 'Éligible' : 'Non éligible'}
                                    </span>
                                </div>

                                <div>
                                    <h3 style={{ margin: '0 0 4px', fontSize: 19, color: 'var(--pfo-navy)' }}>
                                        {item.label}
                                    </h3>
                                    <div style={{ fontSize: 13, color: 'var(--pfo-muted)' }}>{item.campaignTitle}</div>
                                </div>

                                {item.description && (
                                    <p style={{ margin: 0, fontSize: 13.5, color: '#334155', lineHeight: 1.5 }}>
                                        {item.description}
                                    </p>
                                )}

                                {formula && (
                                    <div className="pfo-soft-box">
                                        <div style={{ fontSize: 12, color: 'var(--pfo-muted)', marginBottom: 4 }}>
                                            Formule applicable à votre profil :
                                        </div>
                                        <div style={{ fontWeight: 700, color: 'var(--pfo-navy)', fontSize: 15 }}>
                                            {formula.calculationMode === 'FIXED'
                                                ? formatDh(formula.minAmount)
                                                : formula.calculationMode === 'PERCENTAGE'
                                                ? `${formula.percentageRate}% du montant déclaré`
                                                : `${formatDh(formula.minAmount)} – ${formatDh(formula.maxAmount)}`}
                                        </div>
                                        <div style={{ fontSize: 12.5, color: 'var(--pfo-muted)', marginTop: 4 }}>
                                            {isDon
                                                ? 'Sans remboursement (Don)'
                                                : `Taux : ${item.annualRate ?? 0} %${
                                                      formula.maxMonths
                                                          ? ` · ${formula.maxMonths} mois max`
                                                          : formula.maxYears
                                                          ? ` · ${formula.maxYears} ans max`
                                                          : ''
                                                  }`}
                                        </div>
                                    </div>
                                )}

                                {item.advantages && item.advantages.length > 0 && (
                                    <ul
                                        style={{
                                            margin: 0,
                                            paddingInlineStart: 18,
                                            fontSize: 13,
                                            color: '#334155',
                                            lineHeight: 1.6,
                                        }}
                                    >
                                        {item.advantages.slice(0, 3).map((adv, idx) => (
                                            <li key={idx}>
                                                <strong>{adv.titleFr}</strong>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {!eligible && item.eligibility?.blockingMessages?.length > 0 && (
                                    <div className="pfo-alert danger" style={{ fontSize: 12.5 }}>
                                        <strong>Conditions bloquantes :</strong>
                                        <ul style={{ margin: '4px 0 0', paddingInlineStart: 18 }}>
                                            {item.eligibility.blockingMessages.map((msg, i) => (
                                                <li key={i}>{msg}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div style={{ marginTop: 'auto', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                    {item.activeRequestId ? (
                                        <button
                                            type="button"
                                            className="pfo-btn navy"
                                            style={{ flex: 1 }}
                                            onClick={() => navigate(`/pret/mes-demandes/${item.activeRequestId}`)}
                                        >
                                            <i className="bi bi-eye" /> Suivre ma demande en cours
                                        </button>
                                    ) : (() => {
                                        let savedStepNum: number | null = null;
                                        try {
                                            const raw = localStorage.getItem(
                                                `pret_wizard_draft_${catalog.memberProfile.matricule}_${item.versionId}`
                                            );
                                            if (raw) {
                                                const parsed = JSON.parse(raw);
                                                if (typeof parsed.stepIdx === 'number' && parsed.stepIdx > 0) {
                                                    savedStepNum = Math.min(parsed.stepIdx + 1, item.frontStepsCount || parsed.stepIdx + 1);
                                                }
                                            }
                                        } catch {
                                            // ignore
                                        }
                                        return (
                                            <button
                                                type="button"
                                                className="pfo-btn"
                                                style={{ flex: 1 }}
                                                disabled={!eligible}
                                                onClick={() => navigate(`/pret/demande/${item.versionId}`)}
                                            >
                                                <i className="bi bi-arrow-right-circle" />{' '}
                                                {savedStepNum
                                                    ? `Reprendre ma demande (Étape ${savedStepNum} / ${item.frontStepsCount})`
                                                    : `Déposer une demande (${item.frontStepsCount} étapes)`}
                                            </button>
                                        );
                                    })()}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </PretFrontShell>
    );
};
