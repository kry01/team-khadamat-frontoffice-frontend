import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { extractFrontPretError, pretFrontApi } from '../../api/pret/pretFrontApi';
import type { MemberDemandeDetail } from '../../model/pret/pretFrontTypes';
import { usePretFront } from './PretFrontShell';
import { PretIcon } from './PretIcon';
import {
    formatDateFr,
    formatDateTimeFr,
    formatDh,
    repaymentModeLabel,
    resolveSelectedDemandeId,
    tagKindClass,
} from './pretFrontUtils';

export const PretDemandeTrackingPage: React.FC = () => {
    const location = useLocation();
    const demandeId = resolveSelectedDemandeId((location.state as any)?.demandeId);
    const { profile, refreshAll } = usePretFront();

    const [detail, setDetail] = useState<MemberDemandeDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ kind: 'success' | 'warning' | 'danger'; text: string } | null>(
        (location.state as any)?.justSubmitted
            ? {
                  kind: 'success',
                  text: 'Votre demande a été transmise avec succès ! Vous pouvez suivre son avancement en temps réel ci-dessous.',
              }
            : null
    );

    const [uploadingDocId, setUploadingDocId] = useState<number | null>(null);
    const [stagedFiles, setStagedFiles] = useState<Record<number, File>>({});
    const [confirmWithdraw, setConfirmWithdraw] = useState(false);
    const [withdrawReason, setWithdrawReason] = useState('');
    const [withdrawing, setWithdrawing] = useState(false);

    const loadDetail = useCallback(async () => {
        if (!demandeId) {
            setLoading(false);
            setError('Aucun dossier sélectionné.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await pretFrontApi.getMyDemandeDetail(demandeId);
            setDetail(data);
        } catch (err) {
            setError(extractFrontPretError(err));
        } finally {
            setLoading(false);
        }
    }, [demandeId]);

    useEffect(() => {
        loadDetail();
    }, [loadDetail]);

    const handleRescanUpload = async (
        demandeDocumentId: number,
        requiredDocumentId: number | null | undefined,
        file: File | null
    ) => {
        if (!file || !detail) return;
        setUploadingDocId(demandeDocumentId);
        setFeedback(null);
        try {
            const updated = await pretFrontApi.rescanDocument(
                detail.summary.id,
                requiredDocumentId,
                file,
                'Nouvelle version transmise par l’adhérent',
                demandeDocumentId
            );
            setDetail(updated);
            setStagedFiles((prev) => {
                const next = { ...prev };
                delete next[demandeDocumentId];
                return next;
            });
            setFeedback({
                kind: 'success',
                text: 'Votre nouveau document a bien été transmis au gestionnaire métier.',
            });
            refreshAll();
        } catch (err) {
            setFeedback({
                kind: 'danger',
                text: extractFrontPretError(err),
            });
        } finally {
            setUploadingDocId(null);
        }
    };

    const handleWithdraw = async () => {
        if (!detail || withdrawing) return;
        setWithdrawing(true);
        setFeedback(null);
        try {
            const updated = await pretFrontApi.withdrawDemande(
                detail.summary.id,
                withdrawReason.trim() || undefined
            );
            setDetail(updated);
            setConfirmWithdraw(false);
            setWithdrawReason('');
            setFeedback({
                kind: 'warning',
                text: 'Votre désistement a bien été enregistré.',
            });
            refreshAll();
        } catch (err) {
            setFeedback({
                kind: 'danger',
                text: extractFrontPretError(err),
            });
        } finally {
            setWithdrawing(false);
        }
    };

    if (loading) {
        return (
            <div className="pfo-loading" role="status">
                <div className="pfo-spinner" />
                <span>Chargement du suivi de votre dossier…</span>
            </div>
        );
    }

    if (error || !detail) {
        return (
            <div className="pfo-panel">
                <div className="pfo-empty">
                    <PretIcon name="alert" size={34} />
                    <h3>Dossier introuvable</h3>
                    <p>{error || 'Ce dossier n’existe pas ou ne vous appartient pas.'}</p>
                    <Link to="/pret/mes-demandes" className="pfo-btn secondary">
                        Retour à mes demandes
                    </Link>
                </div>
            </div>
        );
    }

    const { summary } = detail;
    const statusUpper = (summary.statusCode || '').toUpperCase();
    const actionUpper = (summary.expectedMemberAction || '').toUpperCase();
    const needsRescan = actionUpper === 'RESCAN_DOC';
    const needsPhase2 = actionUpper === 'UPLOAD_PHASE2_DOC';
    const isRejectedOrWithdrawn =
        ['DESISTE'].includes(statusUpper) ||
        statusUpper.includes('REJETE') ||
        statusUpper.includes('REFUS');

    const visitedStatusCodes = new Set<string>();
    for (const h of detail.history || []) {
        if (h.newStatus) visitedStatusCodes.add(h.newStatus.toUpperCase());
        if (h.previousStatus) visitedStatusCodes.add(h.previousStatus.toUpperCase());
    }

    const baseWfSteps = [...(detail.workflowSteps || [])];
    if (
        statusUpper === 'DESISTE' &&
        !baseWfSteps.some((w) => (w.code || '').toUpperCase() === 'DESISTE')
    ) {
        const maxOrder = baseWfSteps.reduce((acc, w) => Math.max(acc, w.stepOrder || 0), 0);
        baseWfSteps.push({
            id: -1,
            code: 'DESISTE',
            frontofficeLabel: 'Désisté',
            frontDescription: 'Vous vous êtes désisté de cette demande.',
            stepOrder: maxOrder + 1,
            responsibleRole: 'ADHERENT',
            expectedMemberAction: 'NONE',
            condition: 'ALL',
            badgeKind: 'danger',
            initialState: false,
            finalState: true,
        });
    }

    const currentWfStep = baseWfSteps.find(
        (w) => (w.code || '').toUpperCase() === statusUpper
    );
    const currentWfOrder = currentWfStep?.stepOrder ?? 1;

    const visibleWfSteps = baseWfSteps.filter((w) => {
        const code = (w.code || '').toUpperCase();
        if (
            (w.condition || '').toUpperCase() === 'RETIRED' &&
            profile?.population !== 'RETIRED'
        ) {
            return false;
        }
        if (
            (w.condition || '').toUpperCase() === 'ACTIVE' &&
            profile?.population === 'RETIRED'
        ) {
            return false;
        }
        if (isRejectedOrWithdrawn) {
            return code === statusUpper || visitedStatusCodes.has(code) || w.initialState;
        }
        // Exception / rejection / refusal / return / rescan branches only appear if current or actually visited
        const isExceptionBranch =
            code === 'DESISTE' ||
            code.includes('REJET') ||
            code.includes('REFUS') ||
            code.includes('RESCAN') ||
            code.includes('RETOUR') ||
            (w.finalState && code !== 'VIRE');
        if (isExceptionBranch) {
            return code === statusUpper || visitedStatusCodes.has(code);
        }
        return true;
    });

    const customParamEntries = Object.entries(detail.customParameters || {}).filter(
        ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
    );

    return (
        <div className="pfo-stack">
            {/* Heading */}
            <div className="pfo-heading" style={{ marginBottom: 4 }}>
                <div>
                    <h1>
                        Suivi du dossier · {summary.dossierNumber}
                    </h1>
                    <p>
                        {summary.prestationLabel}
                        {summary.campaignTitle ? ` — ${summary.campaignTitle}` : ''}
                        {summary.frontStatusDescription
                            ? ` · ${summary.frontStatusDescription}`
                            : ''}
                    </p>
                </div>
                <div className="pfo-actions">
                    <span className={`pfo-tag ${tagKindClass(summary.badgeKind)}`}>
                        {summary.frontStatusLabel}
                    </span>
                    <button
                        type="button"
                        className="pfo-btn secondary small"
                        onClick={loadDetail}
                    >
                        <PretIcon name="refresh" size={14} />
                        <span>Actualiser</span>
                    </button>
                    {summary.canWithdraw && !confirmWithdraw && (
                        <button
                            type="button"
                            className="pfo-btn danger-soft small"
                            onClick={() => setConfirmWithdraw(true)}
                        >
                            Me désister
                        </button>
                    )}
                    <Link to="/pret/mes-demandes" className="pfo-btn secondary small">
                        <PretIcon name="arrowLeft" size={14} />
                        <span>Mes demandes</span>
                    </Link>
                </div>
            </div>

            {feedback && (
                <div className={`pfo-note ${feedback.kind}`} role="status">
                    <PretIcon
                        name={
                            feedback.kind === 'success'
                                ? 'check'
                                : feedback.kind === 'danger'
                                ? 'alert'
                                : 'info'
                        }
                        size={18}
                    />
                    <div>{feedback.text}</div>
                </div>
            )}

            {/* Action Required Banner */}
            {(needsRescan || needsPhase2) && (
                <div className="pfo-alert-action" style={{ marginBottom: 0 }}>
                    <div>
                        <h3>
                            {needsRescan
                                ? 'Action requise : Nouveau scan demandé par le gestionnaire métier'
                                : 'Action requise : Dépôt des pièces complémentaires (Phase 2)'}
                        </h3>
                        <p>
                            {detail.lastMessage ||
                                'Veuillez téléverser le justificatif demandé dans la section « Pièces justificatives » ci-dessous.'}
                        </p>
                    </div>
                </div>
            )}

            {/* Rejection Motifs Banner */}
            {detail.rejections && detail.rejections.length > 0 && (
                <div className="pfo-note danger">
                    <PretIcon name="alert" size={18} />
                    <div>
                        <strong>Motif communiqué par le service :</strong>{' '}
                        {detail.rejections[0].reasonLabel}
                        {detail.rejections[0].comment ? ` — ${detail.rejections[0].comment}` : ''}
                    </div>
                </div>
            )}

            {/* Inline Withdrawal Confirmation */}
            {confirmWithdraw && (
                <div className="pfo-panel">
                    <div className="pfo-panel-head" style={{ marginBottom: 12 }}>
                        <h2>Confirmer le désistement</h2>
                    </div>
                    <div className="pfo-note warning" style={{ marginBottom: 16 }}>
                        <PretIcon name="alert" size={18} />
                        <div>
                            Confirmez-vous le désistement définitif de ce dossier ? Cette action met
                            fin immédiatement à l’instruction et ne peut pas être annulée.
                        </div>
                    </div>
                    <div className="pfo-field">
                        <label htmlFor="withdraw-reason">Motif du désistement (facultatif)</label>
                        <textarea
                            id="withdraw-reason"
                            rows={3}
                            value={withdrawReason}
                            onChange={(e) => setWithdrawReason(e.target.value)}
                            placeholder="Précisez éventuellement la raison de votre désistement…"
                        />
                    </div>
                    <div className="pfo-form-actions">
                        <button
                            type="button"
                            className="pfo-btn secondary"
                            onClick={() => setConfirmWithdraw(false)}
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            className="pfo-btn danger"
                            disabled={withdrawing}
                            onClick={handleWithdraw}
                        >
                            {withdrawing ? 'Enregistrement…' : 'Confirmer mon désistement'}
                        </button>
                    </div>
                </div>
            )}

            {/* Main 2-Column Tracking Grid */}
            <div className="pfo-ratio">
                {/* Left Column: Dossier Info, Documents, Contract/Schedule */}
                <div className="pfo-stack">
                    {/* Dossier Summary */}
                    <div className="pfo-panel">
                        <div className="pfo-panel-head">
                            <h2>Informations du dossier</h2>
                        </div>
                        <dl className="pfo-dl">
                            <div>
                                <dt>Numéro du dossier</dt>
                                <dd>{summary.dossierNumber}</dd>
                            </div>
                            <div>
                                <dt>Date de soumission</dt>
                                <dd>{formatDateFr(summary.submittedDate)}</dd>
                            </div>
                            <div>
                                <dt>Montant demandé</dt>
                                <dd style={{ color: 'var(--fos-pink)', fontSize: 15.5 }}>
                                    {formatDh(summary.requestedAmount)}
                                </dd>
                            </div>
                            <div>
                                <dt>Montant net à virer</dt>
                                <dd style={{ color: 'var(--success)', fontSize: 15.5 }}>
                                    {formatDh(summary.netDisbursed)}
                                </dd>
                            </div>
                            <div>
                                <dt>Frais de dossier / Contribution</dt>
                                <dd>{formatDh(detail.processingFee)}</dd>
                            </div>
                            <div>
                                <dt>Assurance</dt>
                                <dd>{formatDh(detail.insuranceAmount)}</dd>
                            </div>
                            <div>
                                <dt>Mode de remboursement</dt>
                                <dd>{repaymentModeLabel(summary.repaymentMode)}</dd>
                            </div>
                            <div>
                                <dt>Échéances</dt>
                                <dd>
                                    {summary.instalments && summary.instalments > 0
                                        ? `${formatDh(summary.instalmentAmount)} × ${
                                              summary.instalments
                                          }`
                                        : 'Aucun remboursement (Don)'}
                                </dd>
                            </div>
                            {detail.startDate && (
                                <div>
                                    <dt>Date de 1ère échéance</dt>
                                    <dd>{formatDateFr(detail.startDate)}</dd>
                                </div>
                            )}
                            {detail.endDate && (
                                <div>
                                    <dt>Date de dernière échéance</dt>
                                    <dd>{formatDateFr(detail.endDate)}</dd>
                                </div>
                            )}
                            {detail.ribSnapshot && (
                                <div>
                                    <dt>RIB de virement</dt>
                                    <dd style={{ fontFamily: 'monospace', fontSize: 13 }}>
                                        {detail.ribSnapshot}
                                    </dd>
                                </div>
                            )}
                            <div>
                                <dt>Statut actuel</dt>
                                <dd>{summary.frontStatusLabel}</dd>
                            </div>
                            {detail.purpose && (
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <dt>Objet / Précisions</dt>
                                    <dd>{detail.purpose}</dd>
                                </div>
                            )}
                            {detail.lastMessage && (
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <dt>Dernier message du service</dt>
                                    <dd>{detail.lastMessage}</dd>
                                </div>
                            )}
                            {customParamEntries.map(([code, val]) => (
                                <div key={code}>
                                    <dt>{code}</dt>
                                    <dd>{val}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>

                    {/* Documents & Inline Rescan / Phase 2 Upload */}
                    <div className="pfo-panel">
                        <div className="pfo-panel-head">
                            <h2>Pièces justificatives</h2>
                        </div>

                        {detail.documents.length === 0 ? (
                            <p>Aucune pièce justificative requise pour cette prestation.</p>
                        ) : (
                            <div className="pfo-stack" style={{ gap: 14 }}>
                                {detail.documents.map((doc) => {
                                    const canUploadHere =
                                        needsRescan ||
                                        (needsPhase2 && doc.documentPhase === 'PHASE_2');
                                    const isUploading = uploadingDocId === doc.demandeDocumentId;
                                    return (
                                        <div
                                            key={doc.demandeDocumentId}
                                            style={{
                                                borderBottom: '1px solid var(--line)',
                                                paddingBottom: 14,
                                            }}
                                        >
                                            <div className="pfo-doc-row" style={{ padding: 0, border: 0 }}>
                                                <div className="pfo-doc-info">
                                                    <PretIcon name="file" size={18} />
                                                    <div>
                                                        <strong style={{ display: 'block', fontSize: 14 }}>
                                                            {doc.nature}{' '}
                                                            {doc.latestVersionNumber && (
                                                                <span
                                                                    className="pfo-tag neutral"
                                                                    style={{ marginLeft: 6 }}
                                                                >
                                                                    v{doc.latestVersionNumber}
                                                                </span>
                                                            )}
                                                        </strong>
                                                        <small style={{ color: 'var(--muted)' }}>
                                                            {doc.latestFileName || 'Aucun fichier déposé'}
                                                            {doc.documentPhase === 'PHASE_2'
                                                                ? ' · Phase 2'
                                                                : ''}
                                                            {doc.uploadedAtUtc
                                                                ? ` · ${formatDateTimeFr(
                                                                      doc.uploadedAtUtc
                                                                  )}`
                                                                : ''}
                                                        </small>
                                                    </div>
                                                </div>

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
                                                        <PretIcon name="download" size={14} />
                                                        <span>Télécharger</span>
                                                    </button>
                                                )}
                                            </div>

                                            {canUploadHere && (() => {
                                                const stagedFile = stagedFiles[doc.demandeDocumentId] || null;
                                                const handleStage = (selected: File | null) => {
                                                    if (!selected) return;
                                                    setStagedFiles((prev) => ({
                                                        ...prev,
                                                        [doc.demandeDocumentId]: selected,
                                                    }));
                                                };
                                                const handleClearStaged = () => {
                                                    setStagedFiles((prev) => {
                                                        const next = { ...prev };
                                                        delete next[doc.demandeDocumentId];
                                                        return next;
                                                    });
                                                };
                                                return (
                                                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                                                        <label
                                                            className="pfo-upload-zone"
                                                            onDragOver={(e) => e.preventDefault()}
                                                            onDrop={(e) => {
                                                                e.preventDefault();
                                                                if (isUploading) return;
                                                                const dropped = e.dataTransfer.files?.[0] || null;
                                                                if (dropped) handleStage(dropped);
                                                            }}
                                                        >
                                                            <PretIcon name="upload" size={20} />
                                                            <strong style={{ fontSize: 13 }}>
                                                                {stagedFile
                                                                    ? 'Fichier prêt à être envoyé — cliquez ou déposez un autre PDF pour remplacer'
                                                                    : 'Cliquez ou déposez le nouveau scan (PDF)'}
                                                            </strong>
                                                            <small style={{ color: 'var(--muted)' }}>
                                                                {stagedFile
                                                                    ? `${stagedFile.name} (${(stagedFile.size / 1024).toFixed(1)} Ko)`
                                                                    : 'Format PDF accepté'}
                                                            </small>
                                                            <input
                                                                type="file"
                                                                accept="application/pdf,.pdf"
                                                                style={{ display: 'none' }}
                                                                disabled={isUploading}
                                                                onChange={(e) => {
                                                                    const selected = e.target.files?.[0] || null;
                                                                    e.target.value = '';
                                                                    handleStage(selected);
                                                                }}
                                                            />
                                                        </label>

                                                        {stagedFile && (
                                                            <div
                                                                style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    gap: 10,
                                                                    flexWrap: 'wrap',
                                                                    padding: '10px 12px',
                                                                    borderRadius: 10,
                                                                    background: '#f5f9fb',
                                                                    border: '1px solid var(--line)',
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                                                    <PretIcon name="file" size={16} />
                                                                    <span
                                                                        style={{
                                                                            fontSize: 13,
                                                                            fontWeight: 600,
                                                                            color: 'var(--ink)',
                                                                            overflow: 'hidden',
                                                                            textOverflow: 'ellipsis',
                                                                            whiteSpace: 'nowrap',
                                                                        }}
                                                                    >
                                                                        {stagedFile.name}
                                                                    </span>
                                                                </div>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                                    <button
                                                                        type="button"
                                                                        className="pfo-btn secondary small"
                                                                        disabled={isUploading}
                                                                        onClick={handleClearStaged}
                                                                    >
                                                                        Retirer
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="pfo-btn small"
                                                                        disabled={isUploading}
                                                                        onClick={() =>
                                                                            handleRescanUpload(
                                                                                doc.demandeDocumentId,
                                                                                doc.requiredDocumentId,
                                                                                stagedFile
                                                                            )
                                                                        }
                                                                    >
                                                                        <PretIcon name="upload" size={14} />
                                                                        <span>
                                                                            {isUploading
                                                                                ? 'Envoi en cours…'
                                                                                : 'Envoyer le nouveau scan'}
                                                                        </span>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Contract & Schedule (shown automatically when generated) */}
                    {detail.contract && (
                        <div className="pfo-panel">
                            <div className="pfo-panel-head">
                                <h2>Contrat {detail.contract.contractNumber} &amp; Échéancier</h2>
                                <span className="pfo-tag">{detail.contract.status}</span>
                            </div>

                            <dl className="pfo-dl" style={{ marginBottom: 18 }}>
                                <div>
                                    <dt>Capital accordé</dt>
                                    <dd>{formatDh(detail.contract.grantedAmount)}</dd>
                                </div>
                                <div>
                                    <dt>Date d’effet</dt>
                                    <dd>{formatDateFr(detail.contract.effectiveDate)}</dd>
                                </div>
                                <div>
                                    <dt>Nombre d’échéances</dt>
                                    <dd>{detail.contract.instalments}</dd>
                                </div>
                                <div>
                                    <dt>Taux annuel</dt>
                                    <dd>{detail.contract.rate} %</dd>
                                </div>
                            </dl>

                            {detail.contract.schedule.length > 0 && (
                                <div className="pfo-tablebox">
                                    <div
                                        className="pfo-table-scroll"
                                        style={{ maxHeight: 340, overflowY: 'auto' }}
                                    >
                                        <table className="pfo-table">
                                            <thead>
                                                <tr>
                                                    <th>#</th>
                                                    <th>Date d’échéance</th>
                                                    <th>Montant</th>
                                                    <th>Capital</th>
                                                    <th>Capital restant</th>
                                                    <th>Statut</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {detail.contract.schedule.map((s) => (
                                                    <tr key={s.number}>
                                                        <td>
                                                            <strong>#{s.number}</strong>
                                                        </td>
                                                        <td>{formatDateFr(s.dueDate)}</td>
                                                        <td className="pfo-amount">
                                                            <strong>{formatDh(s.amount)}</strong>
                                                        </td>
                                                        <td className="pfo-amount">
                                                            {formatDh(s.principal)}
                                                        </td>
                                                        <td className="pfo-amount">
                                                            {formatDh(s.remainingBalance)}
                                                        </td>
                                                        <td>
                                                            <span className="pfo-tag neutral">
                                                                {s.status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Right Column: 3-Stage Avancement du traitement */}
                <div className="pfo-stack">
                    {(() => {
                        const historyByStatus = new Map<string, string>();
                        for (const h of detail.history || []) {
                            const key = (h.newStatus || '').toUpperCase();
                            if (key && h.actionAtUtc && !historyByStatus.has(key)) {
                                historyByStatus.set(key, h.actionAtUtc);
                            }
                        }

                        const initialStep = visibleWfSteps.find(
                            (w) => w.initialState || (w.code || '').toUpperCase() === 'ENVOYE'
                        );
                        const initialCode = (initialStep?.code || 'ENVOYE').toUpperCase();

                        const finalVireStep = visibleWfSteps.find(
                            (w) => (w.code || '').toUpperCase() === 'VIRE'
                        );
                        const terminalCodes = new Set([
                            initialCode,
                            'VIRE',
                            'REJETE',
                            'REJETE_METIER',
                            'DESISTE',
                        ]);
                        const middleSteps = visibleWfSteps.filter(
                            (w) => !terminalCodes.has((w.code || '').toUpperCase())
                        );

                        const isVire = statusUpper === 'VIRE';
                        const isInProcessing = !isVire && !isRejectedOrWithdrawn;
                        const isMiddleDone = isVire;

                        const envDate =
                            historyByStatus.get(initialCode) || summary.submittedAtUtc || undefined;
                        const finalDate = historyByStatus.get(statusUpper) || undefined;

                        const finalTitle = isRejectedOrWithdrawn
                            ? statusUpper === 'DESISTE'
                                ? 'Désisté'
                                : 'Rejeté'
                            : 'Viré';
                        const finalSubtitle = isRejectedOrWithdrawn
                            ? statusUpper === 'DESISTE'
                                ? 'Vous vous êtes désisté de cette demande.'
                                : 'Votre demande n’a pas pu être retenue.'
                            : finalVireStep?.frontDescription ||
                              'Le montant accordé est viré sur votre compte bancaire.';

                        return (
                            <div className="pfo-panel">
                                <div className="pfo-panel-head">
                                    <h2>Avancement du traitement</h2>
                                </div>

                                <div className="pfo-stage-list">
                                    {/* Stage 1: Envoyé */}
                                    <div className="pfo-stage done">
                                        <div className="pfo-stage-marker">
                                            <span className="pfo-stage-icon done">
                                                <PretIcon name="check" size={14} />
                                            </span>
                                            <span className="pfo-stage-line done" />
                                        </div>
                                        <div className="pfo-stage-content">
                                            <div className="pfo-stage-head">
                                                <strong>Envoyé</strong>
                                                <span className="pfo-stage-pill done">Validée</span>
                                            </div>
                                            <p className="pfo-stage-desc">
                                                Votre demande a bien été transmise.
                                            </p>
                                            {envDate && (
                                                <small className="pfo-stage-date">
                                                    {formatDateTimeFr(envDate)}
                                                </small>
                                            )}
                                        </div>
                                    </div>

                                    {/* Stage 2: En cours de traitement (always opened with sub-steps) */}
                                    <div
                                        className={`pfo-stage ${
                                            isMiddleDone
                                                ? 'done'
                                                : isInProcessing
                                                ? 'current'
                                                : 'done'
                                        }`}
                                    >
                                        <div className="pfo-stage-marker">
                                            <span
                                                className={`pfo-stage-icon ${
                                                    isMiddleDone || isRejectedOrWithdrawn
                                                        ? 'done'
                                                        : 'current'
                                                }`}
                                            >
                                                {isMiddleDone || isRejectedOrWithdrawn ? (
                                                    <PretIcon name="check" size={14} />
                                                ) : (
                                                    <span className="pfo-stage-dot current" />
                                                )}
                                            </span>
                                            <span
                                                className={`pfo-stage-line ${
                                                    isVire || isRejectedOrWithdrawn ? 'done' : ''
                                                }`}
                                            />
                                        </div>
                                        <div className="pfo-stage-content">
                                            <div className="pfo-stage-head">
                                                <strong>En cours de traitement</strong>
                                                <span
                                                    className={`pfo-stage-pill ${
                                                        isMiddleDone
                                                            ? 'done'
                                                            : isInProcessing
                                                            ? 'current'
                                                            : 'neutral'
                                                    }`}
                                                >
                                                    {isMiddleDone
                                                        ? 'Terminé'
                                                        : isInProcessing
                                                        ? 'En cours'
                                                        : 'Interrompu'}
                                                </span>
                                            </div>

                                            {middleSteps.length > 0 && (
                                                <div className="pfo-substeps">
                                                    {middleSteps.map((w) => {
                                                        const code = (w.code || '').toUpperCase();
                                                        const isSubCurrent = code === statusUpper;
                                                        const isSubDone =
                                                            !isSubCurrent &&
                                                            (isVire ||
                                                                visitedStatusCodes.has(code) ||
                                                                (!isRejectedOrWithdrawn &&
                                                                    w.stepOrder < currentWfOrder));
                                                        const isSubDanger =
                                                            isSubCurrent &&
                                                            ((w.badgeKind || '').toLowerCase() ===
                                                                'danger' ||
                                                                (w.badgeKind || '').toLowerCase() ===
                                                                    'warning' ||
                                                                code.includes('REJETE') ||
                                                                code.includes('RESCAN'));
                                                        const subDate = historyByStatus.get(code);
                                                        const stateClass = isSubCurrent
                                                            ? `current${isSubDanger ? ' danger' : ''}`
                                                            : isSubDone
                                                            ? 'done'
                                                            : 'upcoming';

                                                        const hideRepeatedTitle =
                                                            (w.frontofficeLabel || '')
                                                                .trim()
                                                                .toLowerCase() ===
                                                            'en cours de traitement';

                                                        return (
                                                            <div
                                                                key={w.id}
                                                                className={`pfo-substep ${stateClass}`}
                                                            >
                                                                <span className="pfo-substep-indicator">
                                                                    {isSubDone ? (
                                                                        <PretIcon
                                                                            name="check"
                                                                            size={12}
                                                                        />
                                                                    ) : isSubCurrent ? (
                                                                        <span
                                                                            className={`pfo-substep-dot current${
                                                                                isSubDanger
                                                                                    ? ' danger'
                                                                                    : ''
                                                                            }`}
                                                                            aria-hidden="true"
                                                                        />
                                                                    ) : (
                                                                        <span className="pfo-substep-dot" />
                                                                    )}
                                                                </span>
                                                                <div className="pfo-substep-body">
                                                                    {!hideRepeatedTitle && (
                                                                        <strong>
                                                                            {w.frontofficeLabel}
                                                                        </strong>
                                                                    )}
                                                                    {w.frontDescription ? (
                                                                        <p
                                                                            className={
                                                                                hideRepeatedTitle
                                                                                    ? 'pfo-substep-primary'
                                                                                    : undefined
                                                                            }
                                                                        >
                                                                            {w.frontDescription}
                                                                        </p>
                                                                    ) : hideRepeatedTitle ? (
                                                                        <p className="pfo-substep-primary">
                                                                            {w.frontofficeLabel}
                                                                        </p>
                                                                    ) : null}
                                                                    {subDate && (
                                                                        <small>
                                                                            {formatDateTimeFr(
                                                                                subDate
                                                                            )}
                                                                        </small>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Stage 3: Viré (or terminal Rejeté / Désisté) */}
                                    <div
                                        className={`pfo-stage ${
                                            isVire
                                                ? 'done'
                                                : isRejectedOrWithdrawn
                                                ? 'danger'
                                                : 'upcoming'
                                        }`}
                                    >
                                        <div className="pfo-stage-marker">
                                            <span
                                                className={`pfo-stage-icon ${
                                                    isVire
                                                        ? 'done'
                                                        : isRejectedOrWithdrawn
                                                        ? 'danger'
                                                        : 'upcoming'
                                                }`}
                                            >
                                                {isVire ? (
                                                    <PretIcon name="check" size={14} />
                                                ) : isRejectedOrWithdrawn ? (
                                                    <PretIcon name="close" size={14} />
                                                ) : (
                                                    <span className="pfo-stage-dot" />
                                                )}
                                            </span>
                                        </div>
                                        <div className="pfo-stage-content">
                                            <div className="pfo-stage-head">
                                                <strong>{finalTitle}</strong>
                                                {isVire && (
                                                    <span className="pfo-stage-pill done">
                                                        Effectué
                                                    </span>
                                                )}
                                                {isRejectedOrWithdrawn && (
                                                    <span className="pfo-stage-pill danger">
                                                        Clôturé
                                                    </span>
                                                )}
                                                {!isVire && !isRejectedOrWithdrawn && (
                                                    <span className="pfo-stage-pill neutral">
                                                        À venir
                                                    </span>
                                                )}
                                            </div>
                                            <p className="pfo-stage-desc">{finalSubtitle}</p>
                                            {(isVire || isRejectedOrWithdrawn) && finalDate && (
                                                <small className="pfo-stage-date">
                                                    {formatDateTimeFr(finalDate)}
                                                </small>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </div>
        </div>
    );
};
