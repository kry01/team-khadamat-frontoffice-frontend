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
    readWizardDraftStep,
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

    const eligibleCount = useMemo(
        () => catalog.filter((c) => c.eligibility?.eligible).length,
        [catalog]
    );

    const totalActionsCount = actionNeededDemandes.length + savedDrafts.length;

    const firstActionBanner = useMemo(() => {
        if (actionNeededDemandes.length > 0) {
            const first = actionNeededDemandes[0];
            const isRescan = (first.expectedMemberAction || '').toUpperCase() === 'RESCAN_DOC';
            return {
                title:
                    actionNeededDemandes.length === 1
                        ? `Action requise sur votre dossier ${first.dossierNumber}`
                        : `Vous avez ${actionNeededDemandes.length} dossiers nécessitant votre intervention`,
                description: isRescan
                    ? 'Le gestionnaire métier vous invite à déposer un nouveau scan PDF pour poursuivre l’instruction.'
                    : 'Accord préliminaire obtenu : veuillez déposer vos pièces complémentaires (Phase 2).',
                ctaLabel: 'Ouvrir le dossier',
                to: `/pret/mes-demandes/${first.id}`,
            };
        }
        if (savedDrafts.length > 0) {
            const draft = savedDrafts[0];
            const item = catalog.find((c) => c.versionId === draft.versionId);
            return {
                title: `Demande en cours de saisie${item ? ` — ${item.label}` : ''}`,
                description: `Votre progression a été enregistrée automatiquement (étape ${
                    draft.stepIdx + 1
                }${item ? ` sur ${item.frontStepsCount}` : ''}). Vous pouvez la reprendre à tout moment.`,
                ctaLabel: 'Reprendre ma demande',
                to: `/pret/demande/${draft.versionId}`,
            };
        }
        return null;
    }, [actionNeededDemandes, savedDrafts, catalog]);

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
                        {profile
                            ? `Profil ${
                                  profile.population === 'RETIRED' ? 'Retraité' : 'Actif'
                              } · ${profile.gradeLabel || 'Adhérent'} · PPR ${
                                  profile.matricule
                              }. Consultez les prestations ouvertes, simulez vos mensualités et suivez vos dossiers.`
                            : 'Consultez les prestations Prêts & Dons publiées, vérifiez votre éligibilité et suivez vos demandes en ligne.'}
                    </p>
                </div>
                <div className="pfo-actions">
                    <button
                        type="button"
                        className="pfo-btn secondary"
                        onClick={refreshAll}
                    >
                        <PretIcon name="refresh" size={16} />
                        <span>Actualiser</span>
                    </button>
                    <Link to="/pret/simulation" className="pfo-btn">
                        <PretIcon name="chart" size={16} />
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

            {firstActionBanner && (
                <div className="pfo-alert-action">
                    <div>
                        <h3>{firstActionBanner.title}</h3>
                        <p>{firstActionBanner.description}</p>
                    </div>
                    <Link to={firstActionBanner.to} className="pfo-btn">
                        <span>{firstActionBanner.ctaLabel}</span>
                        <PretIcon name="arrow" size={16} />
                    </Link>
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
                        <span>Actions attendues</span>
                        <PretIcon name="bell" size={18} />
                    </div>
                    <strong>{totalActionsCount}</strong>
                    <small>
                        {actionNeededDemandes.length > 0
                            ? `${actionNeededDemandes.length} dossier(s) à compléter`
                            : savedDrafts.length > 0
                            ? `${savedDrafts.length} brouillon(s) sauvegardé(s)`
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
                    <small>
                        {eligibleCount} éligible{eligibleCount > 1 ? 's' : ''} à votre profil
                    </small>
                </div>
            </div>

            {/* Available Prestations Strip */}
            <div className="pfo-subsection-title">
                <span>Prestations Prêts &amp; Dons disponibles</span>
                <Link to="/pret/prestations" className="pfo-textlink">
                    <span>Voir tout le catalogue ({catalog.length})</span>
                    <PretIcon name="arrow" size={15} />
                </Link>
            </div>

            {catalog.length === 0 ? (
                <div className="pfo-panel" style={{ marginBottom: 26 }}>
                    <div className="pfo-empty">
                        <PretIcon name="layers" size={34} />
                        <h3>Aucune prestation publiée pour le moment</h3>
                        <p>
                            Les campagnes de prêts et dons publiées par la Fondation apparaîtront
                            automatiquement ici.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="pfo-loans-strip" style={{ marginBottom: 28 }}>
                    {catalog.slice(0, 6).map((item) => {
                        const formula = item.resolvedFormula;
                        const isDon = (formula?.benefitKind || item.nature) === 'DON';
                        const eligible = Boolean(item.eligibility?.eligible);
                        const savedStep = readWizardDraftStep(
                            profile?.matricule,
                            item.versionId,
                            item.frontStepsCount
                        );
                        const tileColor = isDon ? 'success' : item.color || 'pink';

                        return (
                            <article
                                key={item.versionId}
                                className={`pfo-loan-tile ${tileColor}`}
                            >
                                <div className="pfo-loan-tile-head">
                                    <span className="pfo-loan-rate-badge">
                                        {isDon
                                            ? 'Don'
                                            : Number(item.annualRate || 0) === 0
                                            ? 'Taux 0 %'
                                            : `Taux ${item.annualRate} %`}
                                    </span>
                                    <span className={`pfo-tag ${eligible ? '' : 'danger'}`}>
                                        {eligible ? 'Éligible' : 'Non éligible'}
                                    </span>
                                </div>

                                <h3>{item.label}</h3>
                                <p className="pfo-loan-desc">
                                    {item.tagline || item.description || item.campaignTitle}
                                </p>

                                <div className="pfo-loan-formula-box">
                                    <div className="pfo-formula-amount">
                                        {formatFormulaAmount(formula)}
                                    </div>
                                    <div className="pfo-formula-meta">
                                        {formatFormulaSummaryMeta(item)} · {item.frontStepsCount} étapes
                                    </div>
                                </div>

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
                                            <span>Suivre</span>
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
                                                    ? `Reprendre (${savedStep}/${item.frontStepsCount})`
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

            {/* Recent Demandes Table */}
            <div className="pfo-tablebox">
                <div className="pfo-table-heading">
                    <h2>Mes demandes récentes</h2>
                    <Link to="/pret/mes-demandes" className="pfo-textlink">
                        <span>Voir toutes mes demandes ({demandes.length})</span>
                        <PretIcon name="arrow" size={15} />
                    </Link>
                </div>

                <div className="pfo-table-scroll">
                    <table className="pfo-table">
                        <thead>
                            <tr>
                                <th>Dossier</th>
                                <th>Prestation</th>
                                <th>Montant</th>
                                <th>Statut</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {demandes.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="pfo-empty">
                                            <PretIcon name="file" size={32} />
                                            <h3>Aucune demande déposée</h3>
                                            <p>
                                                Choisissez une prestation éligible ci-dessus ou lancez une
                                                simulation pour démarrer votre premier dossier.
                                            </p>
                                            <Link to="/pret/prestations" className="pfo-btn small">
                                                Explorer les prestations
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                demandes.slice(0, 6).map((d) => {
                                    const needsAction = ['RESCAN_DOC', 'UPLOAD_PHASE2_DOC'].includes(
                                        (d.expectedMemberAction || '').toUpperCase()
                                    );
                                    return (
                                        <tr key={d.id}>
                                            <td>
                                                <strong>{d.dossierNumber}</strong>
                                                <span className="sub">
                                                    {formatDateFr(d.submittedDate)}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>{d.prestationLabel}</strong>
                                                {d.campaignTitle && (
                                                    <span className="sub">{d.campaignTitle}</span>
                                                )}
                                            </td>
                                            <td className="pfo-amount">
                                                <strong>{formatDh(d.requestedAmount)}</strong>
                                            </td>
                                            <td>
                                                <span className={`pfo-tag ${tagKindClass(d.badgeKind)}`}>
                                                    {d.frontStatusLabel}
                                                </span>
                                            </td>
                                            <td>
                                                <Link
                                                    to={`/pret/mes-demandes/${d.id}`}
                                                    className={`pfo-btn small ${
                                                        needsAction ? '' : 'secondary'
                                                    }`}
                                                >
                                                    <span>
                                                        {needsAction ? 'Compléter' : 'Suivre'}
                                                    </span>
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
