import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BiArrowBack } from "react-icons/bi";
import { useAuth } from "../hooks/useAuth";
import AlertModal from "../components/AlertModal";
import { getEligibilite, getMesDemandes } from "../api/subventionPcApi";
import "../css/EstivageDetails.css";
import { DemandeResume } from "../model/DemandeResume";

const MONTANT_DEFAUT = 2000;

const statutLibelle = (statut?: string): string => {
    switch (statut) {
        case "ENVOYE": return "Envoyé";
        case "VISE": return "Traitement en cours";
        case "VIRE": return "Viré";
        case "PAYE": return "Payé";
        case "RESCAN": return "Documents rescannés";
        case "REJET_POUR_RESCAN": return "Rejeté pour rescan";
        default:
            if (statut?.toUpperCase().includes("REJET")) return "Rejeté";
            return statut || "Inconnu";
    }
};





const statutClasse = (statut?: string): string => {
    if (statut?.toUpperCase().includes("REJET")) return "status-refuse";
    if (statut === "ENVOYE") return "envoye";
    if (statut === "VISE" || statut === "VIRE" || statut === "PAYE" || statut === "RESCAN") return "status-valide";
    return "status-termine";
};

const SubventionPcPrestation: React.FC = () => {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const matricule = user?.matricule || state?.matricule;

    const [demandes, setDemandes] = useState<DemandeResume[]>([]);
    const [loading, setLoading] = useState(true);
    const [checking, setChecking] = useState(false);

    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: "",
        message: "",
        type: "info" as "info" | "warning" | "success" | "error",
    });

    const showAlertModal = (title: string, message: string, type: "info" | "warning" | "success" | "error") => {
        setAlertConfig({ title, message, type });
        setShowAlert(true);
    };

    useEffect(() => {
        if (!matricule) {
            navigate("/espace-personnel", { replace: true });
            return;
        }
        let annule = false;
        getMesDemandes(matricule)
            .then((data: any) => {
                if (annule) return;
                const tries = [...data].sort(
                    (a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime()
                );
                setDemandes(tries);
            })
            .catch(() => !annule && showAlertModal("Erreur", "Impossible de charger vos demandes.", "error"))
            .finally(() => !annule && setLoading(false));
        return () => {
            annule = true;
        };
    }, [matricule, navigate]);


    const handleNouvelleDemande = async () => {
        setChecking(true);
        try {
            const eligibilite = await getEligibilite(matricule);
            if (!eligibilite.eligible) {
                showAlertModal(
                    "Demande impossible",
                    eligibilite.motifs.length > 0
                        ? eligibilite.motifs.join("\n")
                        : "Vous ne remplissez pas les conditions pour déposer cette demande.",
                    "warning"
                );
                return;
            }
            navigate("/subvention-pc-flow", { state: { matricule } });
        } catch {
            showAlertModal("Erreur", "Impossible de vérifier votre éligibilité pour le moment.", "error");
        } finally {
            setChecking(false);
        }
    };

    if (loading) {
        return (
            <div className="loading-container">
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Chargement...</span>
                </div>
            </div>
        );
    }

const handleVoirDossier = (id: number) => {
    navigate("/subvention-pc/details", {
        state: { id, matricule },
    });
};

    return (
        <div className="estivage-details">
            {/* En-tête */}
            <div className="estivage-header">
                <div className="container d-flex flex-lg-row align-items-start justify-content-between">
                    <div>
                        <h1>Subvention Achat PC {new Date().getFullYear()}</h1>
                    </div>
                    <button
                        className="btn btn-sm back-button"
                        onClick={() => navigate("/espace-personnel", { state: { matricule } })}
                    >
                        <BiArrowBack /> Retour
                    </button>
                </div>
            </div>

            {/* Bannière d'information */}
            <div className="phase-banner">
                <div className="container">
                    <div className="alert alert-info d-flex justify-content-between align-items-center">
                        <div>
                            <i className="bi bi-info-circle-fill me-2"></i>
                            <strong>
                                Subvention de {MONTANT_DEFAUT} Dhs pour l'achat d'un ordinateur portable
                            </strong>
                            <span className="ms-2 small">
                                (facture d'achat requise)
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bouton nouvelle demande */}
            <div className="section-top">
                <div className="container">
                    <div className="d-flex justify-content-between align-items-center">
                        <h3>Informations générales</h3>
                        <div className="text-center">
                            <button
                                className="nouvelle-demande-btn"
                                onClick={handleNouvelleDemande}
                                disabled={checking}
                            >
                                {checking ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Vérification...
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-plus-circle"></i> Faire une demande de subvention
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Historique des demandes */}
            <div className="section-bottom container mt-6">
                <div className="section-header">
                    <h2>Mes demandes de subvention</h2>
                    <span className="demande-count">
                        {demandes.length} demande{demandes.length !== 1 ? "s" : ""}
                    </span>
                </div>

                {demandes.length === 0 ? (
                    <div className="no-demandes">
                        <i className="bi bi-inbox" style={{ fontSize: "3rem", color: "#6c757d" }}></i>
                        <p>Vous n'avez encore fait aucune demande de subvention</p>
                    </div>
                ) : (
                    <div className="demandes-container">
                        <table className="demandes-table" id="table">
                            <thead>
                                <tr>
                                    <th>N° Dossier</th>
                                    <th>Date création</th>
                                    <th>Enfant</th>
                                    <th>Montant</th>
                                    <th>Statut</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {demandes.map((d) => (
                                    <tr key={d.id}>
                                        <td className="dossier-numero">{d.numeroDossier}</td>
                                        <td className="dossier-date">
                                            {d.dateCreation
                                                ? new Date(d.dateCreation).toLocaleDateString("fr-FR")
                                                : "N/A"}
                                        </td>
                                        <td>
                                            {d.prenomEnfant} {d.nomEnfant}
                                        </td>
                                        <td>{d.montant} Dhs</td>
                                        <td className="dossier-statut">
                                            <span className={`status-badge ${statutClasse(d.dernierStatut)}`}>
                                                {statutLibelle(d.dernierStatut )}
                                            </span>
                                        </td>
                                          <td className="dossier-actions">
                                                                                          <div className="action-buttons">
                                                                                             <button
                                                                                                 type="button"
                                                                                                 className="view-btn"
                                                                                                 onClick={() => handleVoirDossier(d.id!)}
                                                                                                 title="Voir les détails"
                                                                                             >
                                                                                                 <i className="bi bi-eye"></i> Voir
                                                                                             </button>
                                                                                          </div>
                                                                                      </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <AlertModal
                isOpen={showAlert}
                onClose={() => setShowAlert(false)}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                confirmText="Fermer"
            />
        </div>
    );
};

export default SubventionPcPrestation;
