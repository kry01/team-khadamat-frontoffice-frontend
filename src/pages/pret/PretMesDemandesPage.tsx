import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    clearWizardDraft,
    formatDateFr,
    formatDh,
    listSavedDrafts,
    repaymentModeLabel,
    tagKindClass,
} from './pretFrontUtils';

type StatusTab = 'ALL' | 'ACTIVE' | 'ACTION' | 'VIRE' | 'CLOSED';

export const PretMesDemandesPage: React.FC = () => {
    const navigate = useNavigate();
    const { profile, catalog, demandes, loading, error, refreshAll } = usePretFront();

    const [search, setSearch] = useState('');
    const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
    const [draftVersionBump, setDraftVersionBump] = useState(0);

    const savedDrafts = useMemo(
        () => listSavedDrafts(profile?.matricule, catalog),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [profile?.matricule, catalog, draftVersionBump]
    );

    const filteredDemandes = useMemo(() => {
        const q = search.trim().toLowerCase();
        return demandes.filter((d) => {
            const st = (d.statusCode || '').toUpperCase();
            const action = (d.expectedMemberAction || '').toUpperCase();
            const isAction = action === 'RESCAN_DOC' || action === 'UPLOAD_PHASE2_DOC';
            const isVire = st === 'VIRE';
            const isClosed =
                d.finalState || ['REJETE', 'REJETE_METIER', 'DESISTE', 'VIRE'].includes(st);

            if (statusTab === 'ACTIVE' && isClosed) return false;
            if (statusTab === 'ACTION' && !isAction) return false;
            if (statusTab === 'VIRE' && !isVire) return false;
            if (statusTab === 'CLOSED' && !isClosed) return false;

            if (!q) return true;
            return (
                (d.dossierNumber || '').toLowerCase().includes(q) ||
                (d.prestationLabel || '').toLowerCase().includes(q) ||
                (d.campaignTitle || '').toLowerCase().includes(q) ||
                (d.frontStatusLabel || '').toLowerCase().includes(q)
            );
        });
    }, [demandes, search, statusTab]);

    const counts = useMemo(() => {
        let active = 0;
        let action = 0;
        let vire = 0;
        let closed = 0;
        for (const d of demandes) {
            const st = (d.statusCode || '').toUpperCase();
            const act = (d.expectedMemberAction || '').toUpperCase();
            if (act === 'RESCAN_DOC' || act === 'UPLOAD_PHASE2_DOC') action++;
            if (st === 'VIRE') vire++;
            const isClosed =
                d.finalState || ['REJETE', 'REJETE_METIER', 'DESISTE', 'VIRE'].includes(st);
            if (isClosed) closed++;
            else active++;
        }
        return { all: demandes.length, active, action, vire, closed };
    }, [demandes]);

    const handleDiscardDraft = (versionId: number) => {
        clearWizardDraft(profile?.matricule, versionId);
        setDraftVersionBump((v) => v + 1);
    };

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement de vos demandes…</span>
            </div>
        );
    }

    return (
        <div className="pfo-stack">
            <div className="pfo-heading" style={{ marginBottom: 4 }}>
                <div>
                    <h1>Mes demandes Prêts &amp; Dons</h1>
                    <p>
                        Retrouvez l’ensemble de vos dossiers soumis, leur avancement en temps réel
                        et vos demandes en cours de saisie.
                    </p>
                </div>
                <div className="pfo-actions">
                    <button type="button" className="pfo-btn secondary" onClick={refreshAll}>
                        <PretIcon name="refresh" size={16} />
                        <span>Actualiser</span>
                    </button>
                    <Link to="/pret/prestations" className="pfo-btn">
                        <PretIcon name="plus" size={16} />
                        <span>Nouvelle demande</span>
                    </Link>
                </div>
            </div>

            {error && (
                <div className="pfo-note danger" role="alert">
                    <PretIcon name="alert" size={18} />
                    <div>{error}</div>
                </div>
            )}

            {/* Local Saved Drafts */}
            {savedDrafts.length > 0 && (
                <div className="pfo-panel">
                    <div className="pfo-panel-head" style={{ marginBottom: 12 }}>
                        <h2>Brouillons en cours de saisie</h2>
                    </div>

                    <div className="pfo-stack" style={{ gap: 10 }}>
                        {savedDrafts.map((draft) => {
                            const prest = catalog.find((c) => c.versionId === draft.versionId);
                            if (!prest) return null;
                            return (
                                <div key={draft.versionId} className="pfo-soft-block pfo-spread">
                                    <div>
                                        <strong style={{ color: 'var(--fos-navy)', fontSize: 14.5 }}>
                                            {prest.label}
                                        </strong>
                                        <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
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
                                        <button
                                            type="button"
                                            className="pfo-btn secondary small"
                                            onClick={() => handleDiscardDraft(draft.versionId)}
                                        >
                                            Effacer
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Submitted Demandes Table */}
            <div className="pfo-tablebox">
                <div className="pfo-toolbar">
                    <div className="pfo-search">
                        <PretIcon name="search" size={16} />
                        <input
                            type="search"
                            placeholder="Rechercher par N° dossier, prestation, statut…"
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

                    <div className="pfo-filter-pills" role="group" aria-label="Filtrer par statut">
                        {(
                            [
                                ['ALL', `Toutes (${counts.all})`],
                                ['ACTIVE', `En cours (${counts.active})`],
                                ['ACTION', `Action requise (${counts.action})`],
                                ['VIRE', `Virées (${counts.vire})`],
                                ['CLOSED', `Clôturées (${counts.closed})`],
                            ] as [StatusTab, string][]
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                className={`pfo-filter-pill${statusTab === key ? ' active' : ''}`}
                                onClick={() => setStatusTab(key)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="pfo-table-scroll">
                    <table className="pfo-table">
                        <thead>
                            <tr>
                                <th>N° Dossier</th>
                                <th>Prestation</th>
                                <th>Montant</th>
                                <th>Remboursement</th>
                                <th>Statut</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredDemandes.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <div className="pfo-empty">
                                            <PretIcon name="file" size={34} />
                                            <h3>
                                                {demandes.length === 0
                                                    ? 'Aucune demande déposée'
                                                    : 'Aucun dossier ne correspond à votre filtre'}
                                            </h3>
                                            <p>
                                                {demandes.length === 0
                                                    ? 'Consultez les prestations disponibles pour déposer votre première demande de Prêt ou de Don.'
                                                    : 'Modifiez vos critères de recherche ou réinitialisez les filtres.'}
                                            </p>
                                            {demandes.length === 0 ? (
                                                <Link to="/pret/prestations" className="pfo-btn small">
                                                    Voir les prestations
                                                </Link>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="pfo-btn secondary small"
                                                    onClick={() => {
                                                        setSearch('');
                                                        setStatusTab('ALL');
                                                    }}
                                                >
                                                    Afficher toutes mes demandes
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredDemandes.map((d) => {
                                    const needsAction = ['RESCAN_DOC', 'UPLOAD_PHASE2_DOC'].includes(
                                        (d.expectedMemberAction || '').toUpperCase()
                                    );
                                    return (
                                        <tr key={d.id}>
                                            <td>
                                                <strong>{d.dossierNumber}</strong>
                                                <span className="sub">
                                                    Déposée le {formatDateFr(d.submittedDate)}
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
                                                {d.netDisbursed != null && (
                                                    <span className="sub">
                                                        Net : {formatDh(d.netDisbursed)}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {d.instalments && d.instalments > 0 ? (
                                                    <>
                                                        <strong>{d.instalments} éch.</strong>
                                                        <span className="sub">
                                                            {repaymentModeLabel(d.repaymentMode)}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <span className="sub">Don (sans retenue)</span>
                                                )}
                                            </td>
                                            <td>
                                                <span className={`pfo-tag ${tagKindClass(d.badgeKind)}`}>
                                                    {d.frontStatusLabel}
                                                </span>
                                            </td>
                                            <td>
                                                <Link
                                                    to="/pret/mes-demandes/suivi"
                                                    state={{ demandeId: d.id }}
                                                    className={`pfo-btn small ${
                                                        needsAction ? '' : 'secondary'
                                                    }`}
                                                >
                                                    <span>
                                                        {needsAction
                                                            ? 'Compléter'
                                                            : 'Suivre le dossier'}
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
