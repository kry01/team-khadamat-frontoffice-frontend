import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatFormulaAmount,
    formatFormulaSummaryMeta,
    readWizardDraftStep,
} from './pretFrontUtils';

type NatureFilter = 'ALL' | 'PRET' | 'DON';
type StatusFilter = 'ALL' | 'OPEN' | 'CLOSED' | 'UNAVAILABLE';
type RateFilter = 'ALL' | 'ZERO' | 'POSITIVE';
type ActivityFilter = 'ALL' | 'WITH_REQUEST' | 'WITH_DRAFT' | 'NO_REQUEST';
type SortMode = 'DEFAULT' | 'RECENT' | 'AMOUNT_DESC' | 'AMOUNT_ASC' | 'NAME_ASC';

export const PretCatalogPage: React.FC = () => {
    const navigate = useNavigate();
    const { profile, catalog, demandes, loading, error, refreshAll } = usePretFront();

    const [search, setSearch] = useState('');
    const [natureFilter, setNatureFilter] = useState<NatureFilter>('ALL');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
    const [typeFilter, setTypeFilter] = useState<string>('ALL');
    const [rateFilter, setRateFilter] = useState<RateFilter>('ALL');
    const [activityFilter, setActivityFilter] = useState<ActivityFilter>('ALL');
    const [sortMode, setSortMode] = useState<SortMode>('DEFAULT');
    const [unavailableModalLabel, setUnavailableModalLabel] = useState<string | null>(null);

    const availableTypes = useMemo(() => {
        const set = new Set<string>();
        for (const item of catalog) {
            if (item.typeLabel && item.typeLabel.trim()) {
                set.add(item.typeLabel.trim());
            }
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
    }, [catalog]);

    const counts = useMemo(() => {
        let prets = 0;
        let dons = 0;
        for (const item of catalog) {
            const k = (item.resolvedFormula?.benefitKind || item.nature || '').toUpperCase();
            if (k === 'DON') dons++;
            else prets++;
        }
        return { all: catalog.length, prets, dons };
    }, [catalog]);

    const hasActiveFilters =
        search.trim() !== '' ||
        natureFilter !== 'ALL' ||
        statusFilter !== 'ALL' ||
        typeFilter !== 'ALL' ||
        rateFilter !== 'ALL' ||
        activityFilter !== 'ALL' ||
        sortMode !== 'DEFAULT';

    const resetFilters = () => {
        setSearch('');
        setNatureFilter('ALL');
        setStatusFilter('ALL');
        setTypeFilter('ALL');
        setRateFilter('ALL');
        setActivityFilter('ALL');
        setSortMode('DEFAULT');
    };

    const filteredCatalog = useMemo(() => {
        const q = search.trim().toLowerCase();

        const list = catalog.filter((item) => {
            const resolvedKind = (item.resolvedFormula?.benefitKind || item.nature || '').toUpperCase();
            if (natureFilter === 'PRET' && resolvedKind === 'DON') return false;
            if (natureFilter === 'DON' && resolvedKind !== 'DON') return false;

            const isInactive = item.active === false;
            const isClosed = (item.versionStatus || '').toUpperCase() === 'CLOTUREE';
            if (statusFilter === 'OPEN' && (isInactive || isClosed)) return false;
            if (statusFilter === 'CLOSED' && (!isClosed || isInactive)) return false;
            if (statusFilter === 'UNAVAILABLE' && !isInactive) return false;

            if (typeFilter !== 'ALL' && (item.typeLabel || '').trim() !== typeFilter) return false;

            const rate = Number(item.annualRate || 0);
            if (rateFilter === 'ZERO' && (resolvedKind === 'DON' || rate > 0)) return false;
            if (rateFilter === 'POSITIVE' && (resolvedKind === 'DON' || rate <= 0)) return false;

            if (activityFilter !== 'ALL') {
                const reqCount = demandes.filter(
                    (d) =>
                        d.versionId === item.versionId ||
                        (item.code &&
                            d.prestationCode &&
                            d.prestationCode.toUpperCase() === item.code.toUpperCase())
                ).length;
                const hasDraft =
                    !item.activeRequestId &&
                    readWizardDraftStep(profile?.matricule, item.versionId, item.frontStepsCount) !== null;

                if (activityFilter === 'WITH_REQUEST' && reqCount === 0) return false;
                if (activityFilter === 'WITH_DRAFT' && !hasDraft) return false;
                if (activityFilter === 'NO_REQUEST' && (reqCount > 0 || hasDraft)) return false;
            }

            if (!q) return true;
            return (
                item.label.toLowerCase().includes(q) ||
                (item.campaignTitle || '').toLowerCase().includes(q) ||
                (item.code || '').toLowerCase().includes(q) ||
                (item.typeLabel || '').toLowerCase().includes(q)
            );
        });

        if (sortMode === 'DEFAULT') return list;

        return [...list].sort((a, b) => {
            if (sortMode === 'RECENT') {
                const da = a.startDate || '';
                const db = b.startDate || '';
                if (db !== da) return db.localeCompare(da);
                return b.versionId - a.versionId;
            }
            if (sortMode === 'NAME_ASC') {
                return a.label.localeCompare(b.label, 'fr');
            }
            const maxA = Number(a.resolvedFormula?.maxAmount ?? a.resolvedFormula?.minAmount ?? 0);
            const maxB = Number(b.resolvedFormula?.maxAmount ?? b.resolvedFormula?.minAmount ?? 0);
            return sortMode === 'AMOUNT_DESC' ? maxB - maxA : maxA - maxB;
        });
    }, [
        catalog,
        demandes,
        profile?.matricule,
        search,
        natureFilter,
        statusFilter,
        typeFilter,
        rateFilter,
        activityFilter,
        sortMode,
    ]);

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement des prestations publiées…</span>
            </div>
        );
    }

    const selectStyle: React.CSSProperties = {
        border: '1px solid #CFDBE1',
        borderRadius: 8,
        padding: '9px 12px',
        fontSize: 13.5,
        background: '#FFFFFF',
        color: 'var(--ink)',
        minWidth: 165,
        cursor: 'pointer',
    };

    return (
        <div>
            <div className="pfo-heading">
                <div>
                    <h1>Prestations Prêts &amp; Dons</h1>
                    <p>
                        Sélectionnez une prestation pour consulter ses conditions, vos demandes
                        associées ou déposer un nouveau dossier.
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

            {/* Search & Select Filters */}
            {catalog.length > 0 && (
                <div
                    className="pfo-panel"
                    style={{
                        padding: '16px 18px',
                        marginBottom: 22,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                    }}
                >
                    <div className="pfo-search" style={{ minWidth: 230, flex: '1 1 240px' }}>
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

                    <select
                        aria-label="Filtrer par nature"
                        value={natureFilter}
                        onChange={(e) => setNatureFilter(e.target.value as NatureFilter)}
                        style={selectStyle}
                    >
                        <option value="ALL">Toutes les natures ({counts.all})</option>
                        <option value="PRET">Prêts ({counts.prets})</option>
                        <option value="DON">Dons ({counts.dons})</option>
                    </select>

                    <select
                        aria-label="Filtrer par statut de campagne"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                        style={selectStyle}
                    >
                        <option value="ALL">Tous les statuts</option>
                        <option value="OPEN">Ouvertes</option>
                        <option value="CLOSED">Clôturées</option>
                        <option value="UNAVAILABLE">Indisponibles</option>
                    </select>

                    {availableTypes.length > 1 && (
                        <select
                            aria-label="Filtrer par type"
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            style={selectStyle}
                        >
                            <option value="ALL">Tous les types</option>
                            {availableTypes.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    )}

                    <select
                        aria-label="Filtrer par taux d'intérêt"
                        value={rateFilter}
                        onChange={(e) => setRateFilter(e.target.value as RateFilter)}
                        style={selectStyle}
                    >
                        <option value="ALL">Tous les taux</option>
                        <option value="ZERO">Sans intérêt (0 %)</option>
                        <option value="POSITIVE">Avec intérêt (&gt; 0 %)</option>
                    </select>

                    <select
                        aria-label="Filtrer par mes dossiers"
                        value={activityFilter}
                        onChange={(e) => setActivityFilter(e.target.value as ActivityFilter)}
                        style={selectStyle}
                    >
                        <option value="ALL">Mes dossiers : Tous</option>
                        <option value="WITH_REQUEST">Avec demande déposée</option>
                        <option value="WITH_DRAFT">Avec brouillon en cours</option>
                        <option value="NO_REQUEST">Sans demande déposée</option>
                    </select>

                    <select
                        aria-label="Trier les prestations"
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        style={selectStyle}
                    >
                        <option value="DEFAULT">Tri : Par défaut</option>
                        <option value="RECENT">Plus récentes</option>
                        <option value="AMOUNT_DESC">Montant max (décroissant)</option>
                        <option value="AMOUNT_ASC">Montant max (croissant)</option>
                        <option value="NAME_ASC">Nom (A → Z)</option>
                    </select>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            className="pfo-btn secondary small"
                            onClick={resetFilters}
                        >
                            <PretIcon name="close" size={14} />
                            <span>Réinitialiser</span>
                        </button>
                    )}
                </div>
            )}

            {filteredCatalog.length === 0 ? (
                <div className="pfo-panel">
                    <div className="pfo-empty">
                        <PretIcon name="layers" size={34} />
                        <h3>
                            {catalog.length === 0
                                ? 'Aucune prestation Prêt/Don disponible pour votre échelle'
                                : 'Aucune prestation ne correspond à vos filtres'}
                        </h3>
                        <p>
                            {catalog.length === 0
                                ? 'Les prestations publiées par la Fondation correspondant à votre profil apparaîtront automatiquement ici.'
                                : 'Essayez de modifier votre recherche ou réinitialisez les filtres.'}
                        </p>
                        {catalog.length > 0 && (
                            <button
                                type="button"
                                className="pfo-btn secondary small"
                                onClick={resetFilters}
                            >
                                Réinitialiser les filtres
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
                        const tileColor = isDon ? 'success' : item.color || 'pink';

                        const prestationDemandesCount = demandes.filter(
                            (d) =>
                                d.versionId === item.versionId ||
                                (item.code &&
                                    d.prestationCode &&
                                    d.prestationCode.toUpperCase() === item.code.toUpperCase())
                        ).length;
                        const savedStep = readWizardDraftStep(
                            profile?.matricule,
                            item.versionId,
                            item.frontStepsCount
                        );

                        const isInactive = item.active === false;
                        const isClosed = (item.versionStatus || '').toUpperCase() === 'CLOTUREE';

                        const openPrestation = () => {
                            if (isInactive) {
                                setUnavailableModalLabel(item.label);
                                return;
                            }
                            navigate('/pret/prestations/detail', {
                                state: { versionId: item.versionId },
                            });
                        };

                        return (
                            <article
                                key={item.versionId}
                                role="button"
                                tabIndex={0}
                                className={`pfo-loan-tile clickable ${tileColor}${
                                    isInactive ? ' inactive' : ''
                                }`}
                                onClick={openPrestation}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        openPrestation();
                                    }
                                }}
                            >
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

                                    {isInactive ? (
                                        <span className="pfo-tag neutral">Indisponible</span>
                                    ) : isClosed ? (
                                        <span className="pfo-tag warning">Clôturée</span>
                                    ) : item.badge ? (
                                        <span className="pfo-tag neutral">{item.badge}</span>
                                    ) : null}
                                </div>

                                <h3>{item.label}</h3>
                                <div
                                    style={{
                                        fontSize: 13,
                                        color: 'var(--muted)',
                                        marginBottom: 14,
                                    }}
                                >
                                    {item.campaignTitle}
                                </div>

                                {formula && (
                                    <div className="pfo-loan-formula-box">
                                        <div
                                            style={{
                                                fontSize: 11.5,
                                                color: 'var(--muted)',
                                                marginBottom: 3,
                                            }}
                                        >
                                            Formule applicable à votre profil
                                        </div>
                                        <div className="pfo-formula-amount">
                                            {formatFormulaAmount(formula)}
                                        </div>
                                        <div className="pfo-formula-meta">
                                            {formatFormulaSummaryMeta(item)} ·{' '}
                                            {item.frontStepsCount} étapes
                                        </div>
                                    </div>
                                )}

                                <div className="pfo-loan-tile-actions">
                                    {savedStep && !item.activeRequestId ? (
                                        <span className="pfo-tag pink">
                                            Brouillon (Étape {savedStep}/{item.frontStepsCount})
                                        </span>
                                    ) : prestationDemandesCount > 0 ? (
                                        <span className="pfo-tag navy">
                                            {prestationDemandesCount} demande
                                            {prestationDemandesCount > 1 ? 's' : ''}
                                        </span>
                                    ) : null}

                                    <span
                                        className="pfo-textlink"
                                        style={{ marginLeft: 'auto' }}
                                    >
                                        <span>{isInactive ? 'Indisponible' : 'Consulter'}</span>
                                        <PretIcon name={isInactive ? 'clock' : 'arrow'} size={15} />
                                    </span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {unavailableModalLabel && (
                <div
                    className="pfo-modal-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="pfo-unavailable-title"
                    onClick={() => setUnavailableModalLabel(null)}
                >
                    <div className="pfo-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="pfo-modal-icon">
                            <PretIcon name="clock" size={24} />
                        </div>
                        <h3 id="pfo-unavailable-title">Prestation temporairement indisponible</h3>
                        <p>
                            Vous ne pouvez pas accéder à <strong>« {unavailableModalLabel} »</strong>{' '}
                            pour le moment. Merci de revenir dans quelques minutes.
                        </p>
                        <div className="pfo-modal-actions">
                            <button
                                type="button"
                                className="pfo-btn navy small"
                                onClick={() => setUnavailableModalLabel(null)}
                            >
                                Compris
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
