import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { MemberDemandeDetail, MemberDemandeSummary } from '../../model/pret/pretFrontTypes';
import { formatDh, PretFrontShell } from './PretFrontShell';

export const PretMesDemandesPage: React.FC = () => {
    const { demandeId } = useParams<{ demandeId?: string }>();
    const location = useLocation();
    const navigate = useNavigate();

    const [list, setList] = useState<MemberDemandeSummary[]>([]);
    const [detail, setDetail] = useState<MemberDemandeDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(
        (location.state as any)?.justSubmitted
            ? 'Votre demande a été transmise avec succès ! Vous pouvez suivre son avancement ici.'
            : null
    );
    const [actionBusy, setActionBusy] = useState(false);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            if (demandeId) {
                const d = await pretFrontApi.getMyDemandeDetail(Number(demandeId));
                setDetail(d);
            } else {
                const items = await pretFrontApi.listMyDemandes();
                setList(items);
                setDetail(null);
            }
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [demandeId]);

    const handleRescan = async (requiredDocumentId: number, file: File | null) => {
        if (!file || !detail) return;
        setActionBusy(true);
        setError(null);
        try {
            const updated = await pretFrontApi.rescanDocument(detail.summary.id, requiredDocumentId, file);
            setDetail(updated);
            setNotice('Nouveau document transmis avec succès.');
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setActionBusy(false);
        }
    };

    const handleWithdraw = async () => {
        if (!detail) return;
        const confirmed = window.confirm(
            'Confirmez-vous le désistement de cette demande ? Cette action est définitive.'
        );
        if (!confirmed) return;
        setActionBusy(true);
        setError(null);
        try {
            const updated = await pretFrontApi.withdrawDemande(detail.summary.id);
            setDetail(updated);
            setNotice('Votre désistement a bien été enregistré.');
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setActionBusy(false);
        }
    };

    const badgeClass = (kind?: string) => {
        if (kind === 'success') return 'success';
        if (kind === 'warning') return 'warning';
        if (kind === 'danger') return 'danger';
        return 'navy';
    };

    return (
        <PretFrontShell
            title={
                demandeId && detail
                    ? `${detail.summary.prestationLabel} — ${detail.summary.dossierNumber}`
                    : 'Mes demandes Prêts & Dons'
            }
            subtitle={
                demandeId && detail
                    ? detail.summary.frontStatusDescription || `Statut actuel : ${detail.summary.frontStatusLabel}`
                    : 'Suivez l’avancement de vos dossiers en temps réel.'
            }
            backTo={demandeId ? '/pret/mes-demandes' : '/espace-personnel'}
            backLabel={demandeId ? 'Mes demandes' : 'Retour'}
            headerRight={
                demandeId && detail?.summary.canWithdraw ? (
                    <button
                        type="button"
                        className="pfo-btn danger small"
                        disabled={actionBusy}
                        onClick={handleWithdraw}
                    >
                        <i className="bi bi-x-circle" /> Me désister
                    </button>
                ) : null
            }
        >
            {notice && <div className="pfo-alert success mb-3">{notice}</div>}
            {error && <div className="pfo-alert danger mb-3">{error}</div>}

            {loading ? (
                <div className="pfo-card" style={{ textAlign: 'center', padding: 40 }}>
                    <div className="spinner-border text-primary mx-auto mb-2" role="status" />
                    <div>Chargement…</div>
                </div>
            ) : demandeId && detail ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <div className="pfo-kpis">
                        <div className="pfo-kpi">
                            <small>Statut actuel</small>
                            <span className={`pfo-badge ${badgeClass(detail.summary.badgeKind)}`}>
                                {detail.summary.frontStatusLabel}
                            </span>
                        </div>
                        <div className="pfo-kpi">
                            <small>Montant</small>
                            <strong style={{ color: 'var(--pfo-pink)' }}>
                                {formatDh(detail.summary.requestedAmount)}
                            </strong>
                        </div>
                        <div className="pfo-kpi">
                            <small>Échéance / Remboursement</small>
                            <strong>
                                {detail.summary.instalments && detail.summary.instalments > 0
                                    ? `${formatDh(detail.summary.instalmentAmount)} × ${detail.summary.instalments}`
                                    : 'Aucun (Don)'}
                            </strong>
                        </div>
                        <div className="pfo-kpi">
                            <small>Net à virer</small>
                            <strong style={{ color: 'var(--pfo-success)' }}>
                                {formatDh(detail.summary.netDisbursed)}
                            </strong>
                        </div>
                        <div className="pfo-kpi">
                            <small>Date de soumission</small>
                            <strong>{detail.summary.submittedDate || '—'}</strong>
                        </div>
                    </div>

                    {(detail.summary.expectedMemberAction === 'RESCAN_DOC' ||
                        detail.summary.expectedMemberAction === 'UPLOAD_PHASE2_DOC') && (
                        <div className="pfo-alert warning">
                            <strong>Action requise :</strong>{' '}
                            {detail.lastMessage ||
                                'Le gestionnaire demande un nouveau scan de votre justificatif. Veuillez téléverser le fichier corrigé ci-dessous.'}
                        </div>
                    )}

                    <div className="pfo-card">
                        <h4 style={{ margin: 0, color: 'var(--pfo-navy)', fontSize: 16 }}>
                            Pièces justificatives ({detail.documents.length})
                        </h4>
                        {detail.documents.length === 0 ? (
                            <div style={{ fontSize: 13.5, color: 'var(--pfo-muted)' }}>Aucune pièce jointe.</div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {detail.documents.map((doc) => (
                                    <div
                                        key={doc.demandeDocumentId}
                                        className="pfo-soft-box"
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 12,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <div>
                                            <strong>{doc.nature}</strong>{' '}
                                            {doc.latestVersionNumber && (
                                                <span className="pfo-badge">v{doc.latestVersionNumber}</span>
                                            )}
                                            <div style={{ fontSize: 12.5, color: 'var(--pfo-muted)' }}>
                                                {doc.latestFileName || 'Aucun fichier'}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            {doc.latestFileId && (
                                                <button
                                                    type="button"
                                                    className="pfo-btn secondary small"
                                                    onClick={() =>
                                                        pretFrontApi.downloadOwnFile(
                                                            doc.latestFileId!,
                                                            doc.latestFileName || undefined
                                                        )
                                                    }
                                                >
                                                    <i className="bi bi-download" /> Télécharger
                                                </button>
                                            )}
                                            {(detail.summary.expectedMemberAction === 'RESCAN_DOC' ||
                                                detail.summary.expectedMemberAction === 'UPLOAD_PHASE2_DOC') && (
                                                <label className="pfo-btn small" style={{ margin: 0 }}>
                                                    <i className="bi bi-upload" /> Nouveau scan
                                                    <input
                                                        type="file"
                                                        accept=".pdf"
                                                        style={{ display: 'none' }}
                                                        disabled={actionBusy}
                                                        onChange={(e) =>
                                                            handleRescan(
                                                                doc.requiredDocumentId,
                                                                e.target.files?.[0] || null
                                                            )
                                                        }
                                                    />
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {detail.contract && (
                        <div className="pfo-card">
                            <h4 style={{ margin: 0, color: 'var(--pfo-navy)', fontSize: 16 }}>
                                Contrat {detail.contract.contractNumber} &amp; Échéancier
                            </h4>
                            <div className="pfo-table-wrap" style={{ maxHeight: 300, overflowY: 'auto' }}>
                                <table className="pfo-table">
                                    <thead>
                                        <tr>
                                            <th>#</th>
                                            <th>Date d’échéance</th>
                                            <th>Montant</th>
                                            <th>Capital</th>
                                            <th>Statut</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {detail.contract.schedule.map((s) => (
                                            <tr key={s.number}>
                                                <td>{s.number}</td>
                                                <td>{s.dueDate}</td>
                                                <td>
                                                    <strong>{formatDh(s.amount)}</strong>
                                                </td>
                                                <td>{formatDh(s.principal)}</td>
                                                <td>
                                                    <span className="pfo-badge">{s.status}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    <div className="pfo-card">
                        <h4 style={{ margin: 0, color: 'var(--pfo-navy)', fontSize: 16 }}>
                            Historique de traitement ({detail.history.length})
                        </h4>
                        <div className="pfo-timeline">
                            {detail.history.map((h) => (
                                <div key={h.id} className="pfo-timeline-item">
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: 10,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <strong>{h.frontStatusLabel}</strong>
                                        <small style={{ color: 'var(--pfo-muted)' }}>
                                            {h.actionAtUtc?.replace('T', ' ').slice(0, 16)}
                                        </small>
                                    </div>
                                    {h.comment && (
                                        <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>
                                            {h.comment}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : list.length === 0 ? (
                <div className="pfo-card" style={{ textAlign: 'center', padding: 40 }}>
                    <h4 style={{ color: 'var(--pfo-navy)' }}>Aucune demande déposée</h4>
                    <p style={{ color: 'var(--pfo-muted)' }}>
                        Consultez le catalogue pour déposer une demande de Prêt ou de Don.
                    </p>
                    <div>
                        <button type="button" className="pfo-btn" onClick={() => navigate('/pret')}>
                            Accéder au catalogue
                        </button>
                    </div>
                </div>
            ) : (
                <div className="pfo-table-wrap">
                    <table className="pfo-table">
                        <thead>
                            <tr>
                                <th>N° Dossier</th>
                                <th>Prestation</th>
                                <th>Montant</th>
                                <th>Statut</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.map((d) => (
                                <tr key={d.id}>
                                    <td>
                                        <strong>{d.dossierNumber}</strong>
                                    </td>
                                    <td>
                                        <div>{d.prestationLabel}</div>
                                        <small style={{ color: 'var(--pfo-muted)' }}>{d.campaignTitle}</small>
                                    </td>
                                    <td>
                                        <strong>{formatDh(d.requestedAmount)}</strong>
                                    </td>
                                    <td>
                                        <span className={`pfo-badge ${badgeClass(d.badgeKind)}`}>
                                            {d.frontStatusLabel}
                                        </span>
                                    </td>
                                    <td>{d.submittedDate || '—'}</td>
                                    <td>
                                        <button
                                            type="button"
                                            className="pfo-btn small navy"
                                            onClick={() => navigate(`/pret/mes-demandes/${d.id}`)}
                                        >
                                            <i className="bi bi-eye" /> Consulter
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </PretFrontShell>
    );
};
