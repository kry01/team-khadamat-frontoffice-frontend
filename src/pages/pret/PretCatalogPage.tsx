import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatFormulaAmount,
    formatFormulaSummaryMeta,
    readWizardDraftStep,
} from './pretFrontUtils';

type FilterMode = 'ALL' | 'PRET' | 'DON' | 'ELIGIBLE';

export const PretCatalogPage: React.FC = () => {
    const navigate = useNavigate();
    const { profile, catalog, loading, error, refreshAll } = usePretFront();

    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterMode>('ALL');

    const filteredCatalog = useMemo(() => {
        const q = search.trim().toLowerCase();
        return catalog.filter((item) => {
            const resolvedKind = (item.resolvedFormula?.benefitKind || item.nature || '').toUpperCase();
            if (filter === 'PRET' && resolvedKind === 'DON') return false;
            if (filter === 'DON' && resolvedKind !== 'DON') return false;
            if (filter === 'ELIGIBLE' && !item.eligibility?.eligible) return false;
            if (!q) return true;
            return (
                item.label.toLowerCase().includes(q) ||
                (item.campaignTitle || '').toLowerCase().includes(q) ||
                (item.description || '').toLowerCase().includes(q) ||
                (item.code || '').toLowerCase().includes(q)
            );
        });
    }, [catalog, search, filter]);

    const counts = useMemo(() => {
        let prets = 0;
        let dons = 0;
        let eligibles = 0;
        for (const item of catalog) {
            const k = (item.resolvedFormula?.benefitKind || item.nature || '').toUpperCase();
            if (k === 'DON') dons++;
            else prets++;
            if (item.eligibility?.eligible) eligibles++;
        }
        return { all: catalog.length, prets, dons, eligibles };
    }, [catalog]);

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement des prestations publiées…</span>
            </div>
        );
    }

    return (
        <div>
            <div className="pfo-heading">
                <div>
                    <h1>Prestations Prêts &amp; Dons</h1>
                    <p>
                        {profile
                            ? `Votre éligibilité et votre formule applicable sont calculées automatiquement selon votre profil (${
                                  profile.population === 'RETIRED' ? 'Retraité' : 'Actif'
                              } · ${profile.gradeLabel || 'Adhérent'} · PPR ${profile.matricule}).`
                            : 'Découvrez l’ensemble des prêts et dons actuellement ouverts par la Fondation.'}
                    </p>
                </div>
                <div className="pfo-actions">
                    <button type="button" className="pfo-btn secondary" onClick={refreshAll}>
                        <PretIcon name="refresh" size={16} />
                        <span>Actualiser</span>
                    </button>
                    <Link to="/pret/simulation" className="pfo-btn">
                        <PretIcon name="chart" size={16} />
                        <span>Simulateur</span>
                    </Link>
                </div>
            </div>

            {error && (
                <div className="pfo-note danger" style={{ marginBottom: 20 }} role="alert">
                    <PretIcon name="alert" size={18} />
                    <div>{error}</div>
                </div>
            )}

            {/* Search & Filters */}
            {catalog.length > 0 && (
                <div
                    className="pfo-panel"
                    style={{
                        padding: '14px 18px',
                        marginBottom: 22,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 14,
                        flexWrap: 'wrap',
                    }}
                >
                    <div className="pfo-search">
                        <PretIcon name="search" size={16} />
                        <input
                            type="search"
                            placeholder="Rechercher une prestation ou campagne…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{
                                width: '100%',
                                border: '1px solid #CFDBE1',
                                borderRadius: 8,
                                padding: '9px 12px',
                                fontSize: 13.5,
                            }}
                        />
                    </div>

                    <div className="pfo-filter-pills" role="group" aria-label="Filtrer les prestations">
                        {(
                            [
                                ['ALL', `Toutes (${counts.all})`],
                                ['PRET', `Prêts (${counts.prets})`],
                                ['DON', `Dons (${counts.dons})`],
                                ['ELIGIBLE', `Éligibles (${counts.eligibles})`],
                            ] as [FilterMode, string][]
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                className={`pfo-filter-pill${filter === key ? ' active' : ''}`}
                                onClick={() => setFilter(key)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {filteredCatalog.length === 0 ? (
                <div className="pfo-panel">
                    <div className="pfo-empty">
                        <PretIcon name="layers" size={34} />
                        <h3>
                            {catalog.length === 0
                                ? 'Aucune prestation Prêt/Don publiée pour le moment'
                                : 'Aucune prestation ne correspond à votre filtre'}
                        </h3>
                        <p>
                            {catalog.length === 0
                                ? 'Les prestations publiées par la Fondation apparaîtront automatiquement ici.'
                                : 'Essayez de modifier votre recherche ou réinitialisez les filtres.'}
                        </p>
                        {catalog.length > 0 && (
                            <button
                                type="button"
                                className="pfo-btn secondary small"
                                onClick={() => {
                                    setSearch('');
                                    setFilter('ALL');
                                }}
                            >
                                Afficher toutes les prestations
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="pfo-loans-strip">
                    {filteredCatalog.map((item) => {
                        const formula = item.resolvedFormula;
                        const kind = (formula?.benefitKind || item.nature || 'PRET').toUpperCase();
                        const isDon = kind === 'DON';
                        const eligible = Boolean(item.eligibility?.eligible);
                        const savedStep = readWizardDraftStep(
                            profile?.matricule,
                            item.versionId,
                            item.frontStepsCount
                        );
                        const tileColor = isDon ? 'success' : item.color || 'pink';

                        return (
                            <article key={item.versionId} className={`pfo-loan-tile ${tileColor}`}>
                                <div className="pfo-loan-tile-head">
                                    <span className="pfo-loan-rate-badge">
                                        {item.nature === 'PRET_DON'
                                            ? isDon
                                                ? 'Don (selon votre échelle)'
                                                : 'Prêt (selon votre échelle)'
                                            : isDon
                                            ? 'Don'
                                            : Number(item.annualRate || 0) === 0
                                            ? 'Prêt · Taux 0 %'
                                            : `Prêt · ${item.annualRate} %`}
                                    </span>

                                    <span className={`pfo-tag ${eligible ? '' : 'danger'}`}>
                                        {eligible ? 'Éligible' : 'Non éligible'}
                                    </span>
                                </div>

                                <h3>{item.label}</h3>
                                <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 8 }}>
                                    {item.campaignTitle}
                                    {item.badge ? ` · ${item.badge}` : ''}
                                </div>

                                {(item.description || item.tagline) && (
                                    <p className="pfo-loan-desc">{item.description || item.tagline}</p>
                                )}

                                {formula && (
                                    <div className="pfo-loan-formula-box">
                                        <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                                            Formule applicable à votre profil
                                        </div>
                                        <div className="pfo-formula-amount">
                                            {formatFormulaAmount(formula)}
                                        </div>
                                        <div className="pfo-formula-meta">
                                            {formatFormulaSummaryMeta(item)} · {item.frontStepsCount} étapes
                                        </div>
                                    </div>
                                )}

                                {item.advantages && item.advantages.length > 0 && (
                                    <ul
                                        style={{
                                            margin: '0 0 14px',
                                            paddingLeft: 18,
                                            fontSize: 12.5,
                                            color: '#3B5665',
                                            lineHeight: 1.6,
                                        }}
                                    >
                                        {item.advantages.slice(0, 3).map((adv, idx) => (
                                            <li key={idx}>{adv.titleFr}</li>
                                        ))}
                                    </ul>
                                )}

                                {!eligible &&
                                    item.eligibility?.blockingMessages &&
                                    item.eligibility.blockingMessages.length > 0 && (
                                        <div
                                            className="pfo-note danger"
                                            style={{
                                                padding: '10px 12px',
                                                fontSize: 12,
                                                marginBottom: 14,
                                            }}
                                        >
                                            <PretIcon name="alert" size={15} />
                                            <div>
                                                <strong>Conditions bloquantes :</strong>
                                                <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                                                    {item.eligibility.blockingMessages.map((msg, idx) => (
                                                        <li key={idx}>{msg}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    )}

                                <div className="pfo-loan-tile-actions">
                                    {item.activeRequestId ? (
                                        <button
                                            type="button"
                                            className="pfo-btn navy small"
                                            onClick={() =>
                                                navigate(`/pret/mes-demandes/${item.activeRequestId}`)
                                            }
                                        >
                                            <PretIcon name="file" size={14} />
                                            <span>Suivre ma demande</span>
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className="pfo-btn small"
                                            disabled={!eligible}
                                            onClick={() =>
                                                navigate(`/pret/demande/${item.versionId}`)
                                            }
                                        >
                                            <PretIcon name="plus" size={14} />
                                            <span>
                                                {savedStep
                                                    ? `Reprendre (Étape ${savedStep}/${item.frontStepsCount})`
                                                    : 'Demander'}
                                            </span>
                                        </button>
                                    )}

                                    <Link
                                        to={`/pret/simulation?versionId=${item.versionId}`}
                                        className="pfo-btn secondary small"
                                    >
                                        Simuler
                                    </Link>

                                    <Link
                                        to={`/pret/prestations/${item.versionId}`}
                                        className="pfo-textlink"
                                        style={{ marginLeft: 'auto' }}
                                    >
                                        <span>Détails</span>
                                        <PretIcon name="chevron" size={14} />
                                    </Link>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
