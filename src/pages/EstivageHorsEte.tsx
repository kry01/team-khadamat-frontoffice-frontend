import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useEffect, useRef, useState } from "react";
import { Adherent } from "../model/Adherent";
import AdherentApi from "../api/AdherentApi";
import { BiArrowBack } from "react-icons/bi";
import EstivagePrestationApi from "../api/EstivagePrestationApi";
import { EstivagePrestation } from "../model/EstivagePrestation";
import { DossierEstivageHorsEteApi } from "../api/DossierEstivageHorsEteApi";
import AlertModal from "../components/AlertModal";
import CentreEstivageApi from "../api/CentreEstivageApi";

const EstivageHorsEte = () => {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { templateId = 1 } = state || {};

    // Récupérer le matricule depuis le contexte d'authentification
    const { user, logout, isAuthenticated } = useAuth();
    const matricule = user?.matricule || state?.matricule;
    const [adherent, setAdherent] = useState<Adherent | null>(null);
    const [estivagePrestation, setEstivagePrestation] = useState<EstivagePrestation>();
    const [dossiers, setDossiers] = useState<any[]>([]);
    const [centres, setCentres] = useState<any[]>([]);
    const handleEspacePersonnelClick = () => {
        navigate("/espace-personnel", { state: { matricule } });
    };

    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: "",
        message: "",
        type: "info" as "info" | "warning" | "success" | "error",
        showConfirmButton: false,
        confirmText: "Fermer",
        onConfirm: () => setShowAlert(false)
    });
    const [checkingEligibilite, setCheckingEligibilite] = useState(false);

    const showAlertModal = (
        title: string,
        message: string,
        type: "info" | "warning" | "success" | "error",
        options?: {
            showConfirmButton?: boolean;
            confirmText?: string;
            cancelText?: string;
            onConfirm?: () => void;
        }
    ) => {
        setAlertConfig({
            title,
            message,
            type,
            showConfirmButton: options?.showConfirmButton ?? false,
            confirmText: options?.confirmText ?? "Fermer",
            onConfirm: options?.onConfirm ?? (() => setShowAlert(false))
        });
        setShowAlert(true);
    };

    // User info states
    const dropdownRef = useRef<HTMLDivElement | null>(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const toggleDropdown = () => {
        setIsDropdownOpen(!isDropdownOpen);
    };


    const handleProfileClick = () => {
        navigate("/profile", { state: { matricule } });
        setIsDropdownOpen(false);
    };

    useEffect(() => {
        if (!isAuthenticated && !matricule) {
            logout();
        }
    }, [isAuthenticated, matricule]);

    const handleLogout = async () => {
        await logout();
    };

    const handleVoirDossier = (dossierId: number) => {
        navigate(`/dossier-estivage-hors-ete/details`, { state: { dossierId, templateId: templateId, prestationId: estivagePrestation?.id } });
    };

    const chargerAdherentData = async () => {
        try {
            const adherentRes = await AdherentApi.getAdherentByNumPpr(matricule);
            setAdherent(adherentRes.data);
            const prestationRes = await EstivagePrestationApi.getEstivagePrestationByTemplate(templateId);
            setEstivagePrestation(prestationRes.data);
            const centresRes = await CentreEstivageApi.getCentresDisponibles();
            setCentres(centresRes.data.filter((centre: any) => centre.typeLogement === "Centre estivage"));
            const dossiersRes = await DossierEstivageHorsEteApi.getByAdherent(matricule);
            const sortedDossiers = dossiersRes.data.sort(
                (a: any, b: any) =>
                    new Date(b.dateCreation!).getTime() - new Date(a.dateCreation!).getTime()
            );
            setDossiers(sortedDossiers);
        }
        catch (error) {
            console.error("Erreur lors de la récupération des données de l'adhérent :", error);
        }
    };

    // Charger les données de l'adhérent lors du montage du composant
    useEffect(() => {
        if (matricule) {
            chargerAdherentData();
        }
    }, [matricule]);

    const verifierEligibilite = async (): Promise<{ eligible: boolean; message: string; titre: string; type: 'error' | 'warning' | 'info' | 'success'; }> => {

        if (!adherent) {
            return {
                eligible: false,
                titre: "Adhérent non connecté",
                message: "Vous devez être connecté en tant qu'adhérent pour faire une demande.",
                type: "error"
            };
        }

        if (adherent.direction?.toUpperCase() === "DOUANES") {
            return {
                eligible: false,
                titre: "Droit non accordé",
                message: "Vous n'avez pas le droit de bénéficier de l'estivage selon votre position administrative.",
                type: "error"
            };
        }

        if (!adherent.position) {
            return {
                eligible: false,
                titre: "Position non définie",
                message: "Votre position administrative n'est pas définie. Veuillez contacter le centre relation adhérent.",
                type: "error"
            };
        }

        if (!adherent.position.droit || adherent.direction?.toUpperCase() === "DOUANES") {
            return {
                eligible: false,
                titre: "Droit non accordé",
                message: "Vous n'avez pas le droit de bénéficier de l'estivage selon votre position administrative.",
                type: "error"
            };
        }

        if (adherent) {
            const impayes = (await AdherentApi.checkImpayes(adherent.matricule!)).data;

            if (impayes === true) {
                return {
                    eligible: false,
                    titre: "Impayés détectés",
                    message: `Vous avez des impayés. Veuillez régulariser votre situation avant de faire une demande. `,
                    type: "error"
                };
            }
        }
        if (dossiers.some(dossier => dossier.dernierStatut === "ENVOYE")) {
            return {
                eligible: false,
                titre: "Demande en cours",
                message: "Vous avez déjà une demande en cours. Veuillez attendre la fin du traitement de votre demande actuelle avant d'en soumettre une nouvelle.",
                type: "error"
            };
        }

        return {
            eligible: true,
            titre: "Éligible",
            message: ` **VOUS ÊTES ÉLIGIBLE**
    
• Direction: ${adherent.direction || 'Non spécifiée'}
• Position: ${adherent.position?.position || 'Normale'}
• Situation financière: Aucun impayé

Vous pouvez procéder à votre demande d'estivage.`,
            type: "success"
        };
    };

    const handleNouvelleReservation = async () => {
        setCheckingEligibilite(true);
        try {
            if (!adherent)
                await chargerAdherentData();
            const verification = await verifierEligibilite();
            if (!verification.eligible) {
                showAlertModal(verification.titre, verification.message, verification.type);
                return;
            }
            navigate('/estivage-hors-ete/reservation-flow', {
                state: {
                    prestationId: estivagePrestation?.id,
                    templateId: templateId,
                    matricule: matricule
                }
            });
        } catch (error) {
            console.error("Erreur vérification éligibilité"
                // , error
            );
            if (error instanceof Error) {
                showAlertModal(
                    "Erreur",
                    "Une erreur est survenue lors de la vérification de votre éligibilité.",
                    "error"
                );
            }
        } finally {
            setCheckingEligibilite(false);
        }
    };

    return (
        <div className="estivage-details">
            <div id="userInfoBar" className="user-info-bar">
                <div className="container d-flex justify-content-between align-items-center">
                    <div className="logo-section">
                        <strong>
                            <img src="/images.jpeg" className="logo-img" alt="FOS Logo" />
                        </strong>
                    </div>

                    <button
                        className="btn btn-dashboard"
                        onClick={handleEspacePersonnelClick}
                    >
                        <strong>Tableau de bord</strong>
                    </button>

                    <div className="user-menu-container" ref={dropdownRef}>
                        <button
                            className="btn btn-user-profile"
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleDropdown();
                            }}
                            aria-expanded={isDropdownOpen}
                            aria-haspopup="true"
                        >
                            <div className="user-info">
                                <span className="user-name">{adherent?.nom_prenom_adherent || user?.matricule || 'Utilisateur'}</span>
                            </div>
                            <div className="user-avatar">
                                <i className="bi bi-person-circle"></i>
                            </div>
                            <div className={`dropdown-arrow ${isDropdownOpen ? "open" : ""}`}>
                                <i className="bi bi-chevron-down"></i>
                            </div>
                        </button>

                        <div
                            className={`dropdown-menu ${isDropdownOpen ? "show" : ""}`}
                            style={{
                                display: isDropdownOpen ? "block" : "none",
                                position: "absolute",
                                top: "calc(100% + 10px)",
                                right: 0,
                                zIndex: 9999,
                            }}
                        >
                            <div className="dropdown-header">
                                <div className="user-avatar-large">
                                    <i className="bi bi-person-circle"></i>
                                </div>
                                <div className="user-details">
                                    <div className="user-detail-name">{adherent?.nom_prenom_adherent || user?.matricule || 'Utilisateur'}</div>
                                    <div className="user-detail-matricule">{matricule}</div>
                                </div>
                            </div>
                            <div className="dropdown-divider"></div>
                            <button className="dropdown-item" onClick={handleProfileClick}>
                                <i className="bi bi-person me-2"></i>
                                <span>Mon Profil</span>
                                <i className="bi bi-chevron-right arrow-right"></i>
                            </button>

                            <div className="dropdown-divider"></div>
                            <button
                                className="dropdown-item logout-item"
                                onClick={handleLogout}
                            >
                                <i className="bi bi-box-arrow-right me-2"></i>
                                <span>Déconnexion</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {/* En-tête */}
            <div className="estivage-header">
                <div className="container d-flex flex-lg-row align-items-start justify-content-between">
                    <div>
                        <h1>Estivage Hors Été {new Date().getFullYear()} </h1>
                    </div>
                    <button
                        className="btn btn-sm back-button"
                        onClick={() => navigate("/espace-personnel", { state: { matricule } })}
                    >
                        <BiArrowBack /> Retour
                    </button>
                </div>
            </div>
            {/* Section principale */}
            <div className="section-top">
                <div className="container">
                    <div className="d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-4">
                            <h3>Réservation et paiement</h3>
                        </div>
                        <div className="text-center">
                            <button
                                className="nouvelle-demande-btn"
                                onClick={handleNouvelleReservation}
                                disabled={checkingEligibilite}
                            >
                                {checkingEligibilite ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Vérification...
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-plus-circle"></i> Faire une réservation
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {/* SECTION 2 : MES DEMANDES */}
            <div className="section-bottom container mt-4">
                <div className="section-header">
                    <h2>Mes demandes d'estivage</h2>
                    <span className="demande-count">
                        {dossiers.length} demande{dossiers.length !== 1 ? "s" : ""}
                    </span>
                </div>

                {dossiers.length === 0 ? (
                    <div className="no-demandes">
                        <i className="bi bi-inbox" style={{ fontSize: "3rem", color: "#6c757d" }}></i>
                        <p>Vous n'avez encore fait aucune demande d'estivage</p>
                    </div>
                ) : (
                    <div className="demandes-container mt-4">
                        <table className="demandes-table" id="table">
                            <thead>
                                <tr>
                                    <th>N° Dossier</th>
                                    <th>Date création</th>
                                    <th>Année</th>
                                    <th>Centre d'estivage</th>
                                    <th>Statut</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dossiers.map((dossier) => {
                                    const getStatusClass = () => {
                                        switch (dossier.dernierStatut) {
                                            case "SELECTIONNE": return "envoye";
                                            case "ENVOYE": return "envoye";
                                            case "VISE": return "status-valide";
                                            case "REJETE_APRES_SELECTION": return "status-refuse";
                                            case "REJETE_ADHERENT": return "status-refuse";
                                            case "REJETE": return "status-refuse";
                                            case "REJETE_AVANT_SELECTION": return "status-refuse";
                                            case "REJET_AVEC_BENEFICE": return "status-refuse";
                                            case "REJET_SANS_BENEFICE": return "status-refuse";
                                            case "VIRE": return "status-valide";
                                            case "PAYE": return "status-valide";
                                            case "NON_PAYE": return "status-refuse";
                                            case "DOCS_ENVOYES": return "status-valide";
                                            case "RESCAN": return "status-valide";
                                            case "REJET_POUR_RESCAN": return "status-refuse";
                                            default: return "status-termine";
                                        }
                                    };

                                    const getStatusText = () => {
                                        switch (dossier.dernierStatut) {
                                            case "SELECTIONNE": return "Sélectionné";
                                            case "ENVOYE": return "En attente de confirmation de paiement par la banque";
                                            case "VISE": return "Traitement en cours";
                                            case "REJETE_AVANT_SELECTION": return "Rejeté";
                                            case "REJETE": return "Rejeté";
                                            case "REJETE_APRES_SELECTION": return "Rejeté";
                                            case "REJETE_ADHERENT": return "Rejeté";
                                            case "REJET_AVEC_BENEFICE": return "Rejeté";
                                            case "REJET_SANS_BENEFICE": return "Rejeté";
                                            case "VIRE": return "Viré";
                                            case "PAYE": return "Payé - Réservation confirmée";
                                            case "NON_PAYE": return "Non payé - Réservation rejetée";
                                            case "DOCS_ENVOYES": return "Documents envoyés";
                                            case "RESCAN": return "Documents rescannés";
                                            case "REJET_POUR_RESCAN": return "Rejeté pour rescan";
                                            default: return dossier.dernierStatut || "Inconnu";
                                        }
                                    };

                                    return (
                                        <tr key={dossier.id}>
                                            <td className="dossier-numero">{dossier.numeroDossier}</td>
                                            <td className="dossier-date">
                                                {dossier.dateCreation
                                                    ? new Date(dossier.dateCreation).toLocaleDateString("fr-FR")
                                                    : "N/A"}
                                            </td>
                                            <td className="dossier-annee">{dossier.annee}</td>
                                            <td className="dossier-centre">
                                                {centres.find((centre) => centre.id === dossier.centreId)?.nom || "-"}
                                            </td>
                                            <td className="dossier-statut">
                                                <span className={`status-badge ${getStatusClass()}`}>
                                                    {getStatusText()}
                                                </span>
                                            </td>

                                            <td className="dossier-actions">
                                                <div className="action-buttons">
                                                    <button
                                                        className="view-btn"
                                                        onClick={() => handleVoirDossier(dossier.id!)}
                                                        title="Voir les détails"
                                                    >
                                                        <i className="bi bi-eye"></i> Voir
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            {/* Modal d'alerte */}
            <AlertModal
                isOpen={showAlert}
                onClose={() => setShowAlert(false)}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                confirmText={alertConfig.confirmText || "Fermer"}
                onConfirm={alertConfig.onConfirm}
            />
        </div>
    );
};

export default EstivageHorsEte;
