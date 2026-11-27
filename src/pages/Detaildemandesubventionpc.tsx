import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BiArrowBack, BiInfoCircle, BiUser, BiCreditCard, BiFile } from "react-icons/bi";
import { useAuth } from "../hooks/useAuth";

import "../css/subventionpc.css";
import "../css/mesdemandes.css";

import {
    DemandeAdherent,
    getDetailDemande,
    libelleStatut,
    telechargerDocument,
    TypeDocument,
} from "../api/subventionPcApi";

interface DocumentCharge {
    url: string;
    mime: string;
}

type EtatDocument = DocumentCharge | "chargement" | "absent" | "erreur";

function formaterDate(valeur?: string): string {
    if (!valeur) return "—";
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleDateString("fr-FR");
}

const DetailDemandeSubventionPc: React.FC = () => {

 const location = useLocation();
 const navigate = useNavigate();
 const { user } = useAuth();

 const id = location.state?.id as number | undefined;
 const matricule = user?.matricule || location.state?.matricule;

    const retourListe = () => navigate("/subvention-pc", { state: { matricule } });

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [demande, setDemande] = useState<DemandeAdherent | null>(null);
    const [documents, setDocuments] = useState<Record<TypeDocument, EtatDocument>>({
        facture: "chargement",
        // attestation: "chargement",
    });

    // 1. La demande
   useEffect(() => {
       if (!matricule) {
           navigate("/espace-personnel", { replace: true });
           return;
       }

       if (id == null) {
           setErreur("Identifiant de la demande manquant.");
           setChargement(false);
           return;
       }

       let annule = false;

       getDetailDemande(id)
           .then((data) => {
               if (!annule) setDemande(data);
           })
           .catch(() => {
               if (!annule) {
                   setErreur("Impossible de charger cette demande pour le moment.");
               }
           })
           .finally(() => {
               if (!annule) setChargement(false);
           });

       return () => {
           annule = true;
       };
   }, [id, matricule, navigate]);

    // 2. Les documents scannés, une fois la demande chargée
    useEffect(() => {
        if (!demande) return;
        let annule = false;
        const urls: string[] = [];

        const charger = (type: TypeDocument, present: boolean) => {
            if (!present) {
                setDocuments((prev) => ({ ...prev, [type]: "absent" }));
                return;
            }
            telechargerDocument(demande.id, type)
                .then((fichier) => {
                    if (annule) return;
                    const url = URL.createObjectURL(fichier);
                    urls.push(url);
                    setDocuments((prev) => ({ ...prev, [type]: { url, mime: fichier.type } }));
                })
                .catch(() => !annule && setDocuments((prev) => ({ ...prev, [type]: "erreur" })));
        };

        charger("facture", Boolean(demande.scanFacture));
        // charger("attestation", Boolean(demande.scanAttestationScolarite));

        return () => {
            annule = true;
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [demande]);

    if (chargement) {
        return (
            <div className="container py-5">
                <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Chargement...</span>
                    </div>
                    <p className="mt-3">Chargement de la demande…</p>
                </div>
            </div>
        );
    }

    if (!demande) {
        return (
            <div className="container py-5">
                <div className="text-center py-5">
                    <h3>Demande non trouvée</h3>
                    <p className="text-muted">{erreur ?? "Cette demande est introuvable."}</p>
                    <button type="button" className="btn back-button" onClick={retourListe}>
                        <BiArrowBack className="me-2" />
                        Retour à mes demandes
                    </button>
                </div>
            </div>
        );
    }

    const enfant = `${demande.prenomEnfant ?? ""} ${demande.nomEnfant ?? ""}`.trim();

    return (
        <div className="details-dossier-container">
            <style>{`
                .details-dossier-container {
                    padding: 0.5rem;
                    min-height: 100vh;
                }

                @media (min-width: 768px) {
                    .details-dossier-container {
                        padding: 1rem;
                    }
                }

                .content-container {
                    padding: 1rem;
                    overflow: visible !important;
                }

                .info-item {
                    margin-bottom: 1rem;
                    padding: 0.75rem;
                    background-color: #f8f9fa;
                    border-radius: 8px;
                    border: 1px solid #e9ecef;
                    overflow: visible;
                    word-break: break-word;
                }

                @media (min-width: 768px) {
                    .info-item {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                    }
                }

                .info-label {
                    font-size: 0.875rem;
                    color: #6c757d;
                    font-weight: 500;
                    margin-bottom: 0.25rem;
                    display: flex;
                    justify-self: center;
                }

                @media (min-width: 768px) {
                    .info-label {
                        margin-bottom: 0;
                    }
                }

                .info-value {
                    font-size: 1rem;
                    font-weight: 500;
                    color: #212529;
                    text-align: center;
                    overflow-wrap: break-word;
                    word-wrap: break-word;
                    max-width: 100%;
                    display: flex;
                    justify-self: center;
                }

                .dossier-number {
                    font-size: 1.25rem;
                    font-weight: 600;
                    color: #009bb4;
                }

                .info-section {
                    margin-bottom: 1.5rem;
                    padding: 1rem;
                    background-color: white;
                    border-radius: 8px;
                    border: 1px solid #dee2e6;
                }

                .section-title {
                    font-size: 1.1rem;
                    font-weight: 600;
                    color: #495057;
                    margin-bottom: 1rem;
                    padding-bottom: 0.5rem;
                    border-bottom: 2px solid #e9ecef;
                }

                .status-badge {
                    font-size: 0.75rem;
                    padding: 0.375rem 0.75rem;
                }

                @media (min-width: 768px) {
                    .status-badge {
                        font-size: 0.875rem;
                    }
                }

                .total-amount {
                    font-size: 1.1rem;
                    color: #28a745;
                    font-weight: 700;
                }

                .doc-card {
                    border: 1px solid #dee2e6;
                    border-radius: 8px;
                    padding: 1rem;
                    margin-bottom: 0.75rem;
                    background-color: white;
                }

                .doc-card .doc-titre {
                    font-size: 0.9rem;
                    font-weight: 600;
                    color: #495057;
                    margin-bottom: 0.75rem;
                }

                .doc-card .sp-doc-apercu {
                    width: 100%;
                    max-height: 600px;
                    border-radius: 8px;
                    border: 1px solid #e9ecef;
                    object-fit: contain;
                }

                @media (max-width: 600px) {
                    .details-title {
                        margin-top: 70px;
                    }
                }
            `}</style>

            <div className="card shadow-sm border-0">
                <div className="card-header details-title bg-white border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2 py-3">
                    <h4 className="mb-0 fw-bold">Détails de la demande de subvention</h4>
                    <div className="d-flex gap-2">
                        <button type="button" className="btn back-button btn-sm" onClick={retourListe}>
                            <BiArrowBack /> <span className="d-none d-sm-inline">Retour</span>
                        </button>
                    </div>
                </div>

                <div className="card-body p-0">
                    <div className="content-container">

                        {/* Section 1 : Suivi */}
                        <div className="info-section">
                            <div className="section-title">
                                <BiInfoCircle className="me-2" />
                                Suivi de la demande
                            </div>
                            <div className="row g-3">
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Numéro de dossier</div>
                                        <div className="info-value dossier-number">{demande.numeroDossier}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Statut</div>
                                        <div className="info-value" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                            <span
                                                className="badge status-badge d-inline-block"
                                                style={{ background: "#009bb4" }}
                                            >
                                                {libelleStatut(demande.dernierStatut)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Date de dépôt</div>
                                        <div className="info-value">{formaterDate(demande.dateCreation)}</div>
                                    </div>
                                </div>
                                {demande.motif && (
                                    <div className="col-12 col-md-6">
                                        <div className="info-item">
                                            <div className="info-label">Motif</div>
                                            <div className="info-value">{demande.motif}</div>
                                        </div>
                                    </div>
                                )}
                                {demande.refOv && (
                                    <div className="col-12 col-md-6">
                                        <div className="info-item">
                                            <div className="info-label">Référence du virement</div>
                                            <div className="info-value">{demande.refOv}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Section 2 : Enfant bénéficiaire */}
                        <div className="info-section">
                            <div className="section-title">
                                <BiUser className="me-2" />
                                Enfant bénéficiaire
                            </div>
                            <div className="row g-3">
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Nom et prénom</div>
                                        <div className="info-value">{enfant || "—"}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Date de naissance</div>
                                        <div className="info-value">{formaterDate(demande.dateNaissanceEnfant)}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Code Massar</div>
                                        <div className="info-value">{demande.codeMassar || "—"}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 3 : Versement et coordonnées */}
                        <div className="info-section">
                            <div className="section-title">
                                <BiCreditCard className="me-2" />
                                Versement et coordonnées
                            </div>
                            <div className="row g-3">
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Montant de la subvention</div>
                                        <div className="info-value total-amount">
                                            {demande.montant != null ? `${demande.montant} Dhs` : "—"}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">RIB</div>
                                        <div className="info-value">{demande.rib || "—"}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">E-mail</div>
                                        <div className="info-value">{demande.email || "—"}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Téléphone</div>
                                        <div className="info-value">{demande.telephone || "—"}</div>
                                    </div>
                                </div>
                                <div className="col-12">
                                    <div className="info-item">
                                        <div className="info-label">Adresse</div>
                                        <div className="info-value">{demande.adresse || "—"}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 4 : Documents scannés */}
                        <div className="info-section">
                            <div className="section-title">
                                <BiFile className="me-2" />
                                Documents scannés
                            </div>
                            <div className="row g-3">
                                <div className="col-12 col-md-6">
                                    <ApercuDocument libelle="Facture d'achat" etat={documents.facture} />
                                </div>
                                {/* <div className="col-12 col-md-6">
                                    <ApercuDocument libelle="Attestation de scolarité" etat={documents.attestation} />
                                </div> */}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ApercuDocument: React.FC<{ libelle: string; etat: EtatDocument }> = ({ libelle, etat }) => (
    <div className="doc-card">
        <div className="doc-titre">{libelle}</div>
        {etat === "chargement" && (
            <div className="text-center py-3">
                <div className="spinner-border spinner-border-sm text-primary" role="status">
                    <span className="visually-hidden">Chargement...</span>
                </div>
                <p className="text-muted small mt-2 mb-0">Chargement du document…</p>
            </div>
        )}
        {etat === "absent" && <p className="text-muted mb-0">Aucun document transmis.</p>}
        {etat === "erreur" && <p className="text-danger mb-0">Le document n'a pas pu être chargé.</p>}
        {typeof etat === "object" && (
            <>
                {etat.mime.startsWith("image/") ? (
                    <img src={etat.url} alt={libelle} className="sp-doc-apercu" />
                ) : (
                    <object
                        data={etat.url}
                        type={etat.mime || "application/pdf"}
                        title={libelle}
                        className="sp-doc-apercu"
                    >
                        <p className="text-muted small mb-0">Aperçu indisponible sur cet appareil.</p>
                    </object>
                )}
                <div className="mt-2">
                    <a
                        href={etat.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline-primary btn-sm"
                    >
                        <BiFile className="me-2" />
                        Ouvrir dans un nouvel onglet
                    </a>
                </div>
            </>
        )}
    </div>
);

export default DetailDemandeSubventionPc;
