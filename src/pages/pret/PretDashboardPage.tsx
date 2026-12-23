import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatDateFr,
    formatDh,
    formatFormulaAmount,
    formatFormulaSummaryMeta,
    listSavedDrafts,
    tagKindClass,
} from './pretFrontUtils';

export const PretDashboardPage: React.FC = () => {
    const navigate = useNavigate();
    const { profile, catalog, demandes, loading, error, refreshAll } = usePretFront();

    const savedDrafts = useMemo(
        () => listSavedDrafts(profile?.matricule, catalog),
        [profile?.matricule, catalog]
    );

    const activeCount = useMemo(
        () =>
            demandes.filter(
                (d) =>
                    !d.finalState &&
                    !['REJETE', 'REJETE_METIER', 'DESISTE', 'VIRE'].includes(
                        (d.statusCode || '').toUpperCase()
                    )
            ).length,
        [demandes]
    );

    const actionNeededDemandes = useMemo(
        () =>
            demandes.filter((d) =>
                ['RESCAN_DOC', 'UPLOAD_PHASE2_DOC'].includes(
                    (d.expectedMemberAction || '').toUpperCase()
                )
            ),
        [demandes]
    );

    const disbursedCount = useMemo(
        () => demandes.filter((d) => (d.statusCode || '').toUpperCase() === 'VIRE').length,
        [demandes]
    );

    const latestPrestation = useMemo(() => {
        if (catalog.length === 0) return null;
        const openActive = catalog.filter(
            (c) => c.active !== false && (c.versionStatus || '').toUpperCase() === 'PUBLIEE'
        );
        const pool = openActive.length > 0 ? openActive : catalog.filter((c) => c.active !== false);
        const source = pool.length > 0 ? pool : catalog;
        return [...source].sort((a, b) => {
            const da = a.startDate || '';
            const db = b.startDate || '';
            if (db !== da) return db.localeCompare(da);
            return b.versionId - a.versionId;
        })[0];
    }, [catalog]);

    const totalIncompleteCount = savedDrafts.length + actionNeededDemandes.length;

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement de votre espace Prêts &amp; Dons…</span>
            </div>
        );
    }

    const greetingName = profile?.fullName
        ? `Bonjour ${profile.fullName}`
        : 'Espace Prêts & Dons';

    return (
        <div>
            <div className="pfo-heading">
                <div>
                    <h1>{greetingName}</h1>
                    <p>
                        Consultez les prestations Prêts &amp; Dons adaptées à votre profil, simulez
                        vos échéances et suivez vos dossiers en ligne.
                    </p>
                </div>
                <div className="pfo-actions">
                    <button type="button" className="pfo-btn secondary" onClick={refreshAll}>
                        <PretIcon name="refresh" size={16} />
                        <span>Actualiser</span>
                    </button>
                    <Link to="/pret/simulation" className="pfo-btn">
                        <PretIcon name="chart" size={16}/>
                        <span>Simuler un prêt</span>
                    </Link>
                </div>
            </div>

            {error && (
                <div className="pfo-note danger" style={{ marginBottom: 20 }} role="alert">
                    <PretIcon name="alert" size={18} />
                    <div>
                        <strong>Erreur de chargement</strong>
                        <p>{error}</p>
                    </div>
                </div>
            )}

            {/* 4 KPI Metric Cards */}
            <div className="pfo-metrics">
                <div className="pfo-metric">
                    <div className="pfo-metric-label">
                        <span>Demandes en cours</span>
                        <PretIcon name="file" size={18} />
                    </div>
                    <strong>{activeCount}</strong>
                    <small>Dossiers en instruction</small>
                </div>

                <div className="pfo-metric">
                    <div className="pfo-metric-label">
                        <span>Demandes non finalisées</span>
                        <PretIcon name="bell" size={18} />
                    </div>
                    <strong>{totalIncompleteCount}</strong>
                    <small>
                        {totalIncompleteCount > 0
                            ? 'Brouillons ou pièces attendues'
                            : 'Aucune action en attente'}
                    </small>
                </div>

                <div className="pfo-metric">
                    <div className="pfo-metric-label">
                        <span>Prêts &amp; Dons virés</span>
                        <PretIcon name="check" size={18} />
                    </div>
                    <strong>{disbursedCount}</strong>
                    <small>Virements effectués</small>
                </div>

                <div className="pfo-metric">
                    <div className="pfo-metric-label">
                        <span>Prestations ouvertes</span>
                        <PretIcon name="wallet" size={18} />
                    </div>
                    <strong>{catalog.length}</strong>
                    <small>Adaptées à votre échelle</small>
                </div>
            </div>

            {/* Two Main Sections: Latest Published Prestation + Incomplete Demandes */}
            <div className="pfo-grid-2" style={{ alignItems: 'start' }}>
                {/* Section 1: Dernière prestation publiée */}
                <section className="pfo-panel">
                    <div className="pfo-panel-head">
                        <h2>Dernière prestation publiée</h2>
                        <Link to="/pret/prestations" className="pfo-textlink">
                            <span>Toutes les prestations</span>
                            <PretIcon name="arrow" size={15} />
                        </Link>
                    </div>

                    {!latestPrestation ? (
                        <div className="pfo-empty" style={{ padding: '28px 16px' }}>
                            <PretIcon name="layers" size={32} />
                            <h3>Aucune prestation publiée</h3>
                            <p style={{ marginBottom: 0 }}>
                                Les campagnes de prêts et dons correspondant à votre échelle
                                apparaîtront ici dès leur publication.
                            </p>
                        </div>
                    ) : (() => {
                        const formula = latestPrestation.resolvedFormula;
                        const isDon =
                            (formula?.benefitKind || latestPrestation.nature || '').toUpperCase() ===
                            'DON';
                        const tileColor = isDon ? 'success' : latestPrestation.color || 'pink';
                        const openTarget = () =>
                            navigate('/pret/prestations/detail', {
                                state: { versionId: latestPrestation.versionId },
                            });

                        return (
                            <article
                                role="button"
                                tabIndex={0}
                                className={`pfo-loan-tile clickable ${tileColor}`}
                                onClick={openTarget}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        openTarget();
                                    }
                                }}
                            >
                                <div className="pfo-loan-tile-head">
                                    <span className="pfo-loan-rate-badge">
                                        {isDon
                                            ? 'Don'
                                            : Number(latestPrestation.annualRate || 0) === 0
                                            ? 'Prêt · Taux 0 %'
                                            : `Prêt · ${latestPrestation.annualRate} %`}
                                    </span>
                                    {latestPrestation.badge && (
                                        <span className="pfo-tag neutral">
                                            {latestPrestation.badge}
                                        </span>
                                    )}
                                </div>

                                <h3>{latestPrestation.label}</h3>
                                <div
                                    style={{
                                        fontSize: 13,
                                        color: 'var(--muted)',
                                        marginBottom: 14,
                                    }}
                                >
                                    {latestPrestation.campaignTitle}
                                    {latestPrestation.startDate
                                        ? ` · Publiée le ${formatDateFr(latestPrestation.startDate)}`
                                        : ''}
                                </div>

                                <div className="pfo-loan-formula-box">
                                    <div className="pfo-formula-amount">
                                        {formatFormulaAmount(formula)}
                                    </div>
                                    <div className="pfo-formula-meta">
                                        {formatFormulaSummaryMeta(latestPrestation)} ·{' '}
                                        {latestPrestation.frontStepsCount} étapes
                                    </div>
                                </div>

                                <div className="pfo-loan-tile-actions">
                                    <span className="pfo-textlink" style={{ marginLeft: 'auto' }}>
                                        <span>Ouvrir la prestation</span>
                                        <PretIcon name="arrow" size={15} />
                                    </span>
                                </div>
                            </article>
                        );
                    })()}
                </section>

                {/* Section 2: Demandes non finalisées */}
                <section className="pfo-panel">
                    <div className="pfo-panel-head">
                        <h2>Demandes non finalisées ({totalIncompleteCount})</h2>
                        <Link to="/pret/mes-demandes" className="pfo-textlink">
                            <span>Mes demandes</span>
                            <PretIcon name="arrow" size={15} />
                        </Link>
                    </div>

                    {totalIncompleteCount === 0 ? (
                        <div className="pfo-empty" style={{ padding: '28px 16px' }}>
                            <PretIcon name="check" size={32} />
                            <h3>Aucune demande en attente</h3>
                            <p style={{ marginBottom: 0 }}>
                                Vous n’avez aucun brouillon en cours ni pièce complémentaire à
                                transmettre.
                            </p>
                        </div>
                    ) : (
                        <div className="pfo-stack" style={{ gap: 12 }}>
                            {savedDrafts.map((draft) => {
                                const prest = catalog.find((c) => c.versionId === draft.versionId);
                                if (!prest) return null;
                                return (
                                    <div
                                        key={`draft-${draft.versionId}`}
                                        className="pfo-soft-block pfo-spread"
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 8,
                                                    flexWrap: 'wrap',
                                                    marginBottom: 4,
                                                }}
                                            >
                                                <strong
                                                    style={{
                                                        color: 'var(--fos-navy)',
                                                        fontSize: 14.5,
                                                    }}
                                                >
                                                    {prest.label}
                                                </strong>
                                                <span className="pfo-tag pink">Brouillon</span>
                                            </div>
                                            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                                {prest.campaignTitle} · Étape {draft.stepIdx + 1} sur{' '}
                                                {prest.frontStepsCount}
                                            </div>
                                        </div>
                                        <div className="pfo-actions">
                                            <button
                                                type="button"
                                                className="pfo-btn small"
                                                onClick={() =>
                                                    navigate('/pret/demande', {
                                                        state: { versionId: draft.versionId },
                                                    })
                                                }
                                            >
                                                <span>Reprendre</span>
                                                <PretIcon name="arrow" size={14} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            {actionNeededDemandes.map((d) => {
                                const isRescan =
                                    (d.expectedMemberAction || '').toUpperCase() === 'RESCAN_DOC';
                                return (
                                    <div
                                        key={`action-${d.id}`}
                                        className="pfo-soft-block pfo-spread"
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 8,
                                                    flexWrap: 'wrap',
                                                    marginBottom: 4,
                                                }}
                                            >
                                                <strong
                                                    style={{
                                                        color: 'var(--fos-navy)',
                                                        fontSize: 14.5,
                                                    }}
                                                >
                                                    {d.prestationLabel}
                                                </strong>
                                                <span
                                                    className={`pfo-tag ${tagKindClass(
                                                        d.badgeKind || 'warning'
                                                    )}`}
                                                >
                                                    {d.frontStatusLabel}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                                Dossier {d.dossierNumber} ·{' '}
                                                {formatDh(d.requestedAmount)} ·{' '}
                                                {isRescan
                                                    ? 'Nouveau scan PDF requis'
                                                    : 'Pièces complémentaires requises'}
                                            </div>
                                        </div>
                                        <div className="pfo-actions">
                                            <Link
                                                to="/pret/mes-demandes/suivi"
                                                state={{ demandeId: d.id }}
                                                className="pfo-btn small"
                                            >
                                                <span>Compléter</span>
                                                <PretIcon name="arrow" size={14} />
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
};
