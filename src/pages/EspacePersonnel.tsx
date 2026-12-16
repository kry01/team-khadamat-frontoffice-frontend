// pages/EspacePersonnel.tsx
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import TemplateApi from "../api/TemplateApi";
import AdherentApi from "../api/AdherentApi";
import "../css/TemplateCss.css";
import { Template } from "../model/Template";
import { Adherent } from "../model/Adherent";
import { useAuth } from "../contexts/AuthContext";
const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL;

const EspacePersonnel: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout, isAuthenticated } = useAuth();

    // États
    const [matricule, setMatricule] = useState<number | null>(null);
    const [email, setEmail] = useState<string | null>(null);
    const [templates, setTemplates] = useState<Template[]>([]);
    const [visibleTemplates, setVisibleTemplates] = useState<Template[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>("");
    const [currentPage, setCurrentPage] = useState<number>(0);
    const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
    const [adherent, setAdherent] = useState<Adherent>();
    const [windowSize, setWindowSize] = useState({
        width: window.innerWidth,
        height: window.innerHeight,
    });
    const dropdownRef = useRef<HTMLDivElement>(null);

    // État pour l'alerte
    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: "",
        message: "",
        type: "info" as "info" | "warning" | "success" | "error",
        showConfirmButton: false,
        confirmText: "Fermer",
        onConfirm: () => { }
    });

    // Récupérer les infos depuis le contexte d'auth
    useEffect(() => {
        if (user?.matricule) {
            setMatricule(parseInt(user.matricule, 10));
            setEmail(user.email);
        }
    }, [user]);

    // Charger les données quand l'utilisateur est authentifié
    useEffect(() => {
        if (isAuthenticated && matricule) {
            fetchAdherentFromMyDB();
            fetchTemplates();
        }
    }, [isAuthenticated, matricule]);

    // Étape 2: Charger l'adhérent depuis VOTRE base de données avec le matricule
    const fetchAdherentFromMyDB = async () => {
        if (!matricule) return;

        try {
            const response = await AdherentApi.getAdherentByNumPpr(matricule);
            setAdherent(response.data);
        } catch (err: any) {
            console.error("Erreur chargement adhérent"
                // , err
            );
            if (err.response?.status === 404) {
                setError(`Aucun adhérent trouvé avec le matricule ${matricule}`);
            } else {
                setError("Erreur lors du chargement de l'adhérent");
            }
            setLoading(false);
        }
    };

    // Étape 3: Charger les templates
    const fetchTemplates = async () => {
        try {
            const response = await TemplateApi.getAllTemplates();

            const templatesWithImages = await Promise.all(
                response.data.map(async (template: Template) => {
                    try {
                        const imageResponse = await TemplateApi.getTemplateImageUrl(template.id);
                        return {
                            ...template,
                            image: imageResponse.data || null
                        };
                    } catch (imageError) {
                        console.warn(`Aucune image pour la template `);
                        return {
                            ...template,
                            image: null
                        };
                    }
                })
            );
            setTemplates(templatesWithImages);
            setLoading(false);
        } catch (err: any) {
            console.error("Erreur lors du chargement des templates"
                // , err
            );
            setError("Erreur lors du chargement des templates");
            setLoading(false);
        }
    };

    // Fonction pour afficher l'alerte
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
            showConfirmButton: options?.showConfirmButton ?? true,
            confirmText: options?.confirmText ?? "Fermer",
            onConfirm: options?.onConfirm ?? (() => {
                setShowAlert(false);
                // handleLogout();
            })
        });
        setShowAlert(true);
    };

    //     // Fonction de vérification d'éligibilité
    //     const verifierEligibilite = (): { eligible: boolean; message: string; titre: string; type: 'error' | 'warning' | 'info' | 'success' } => {
    //         if (!adherent) {
    //             return {
    //                 eligible: false,
    //                 titre: "Adhérent non connecté",
    //                 message: "Vous devez être connecté en tant qu'adhérent pour faire une demande.",
    //                 type: "error"
    //             };
    //         }

    //         if (adherent.direction?.toUpperCase() === "DOUANES") {
    //             return {
    //                 eligible: false,
    //                 titre: "Droit non accordé",
    //                 message: "Vous n'avez pas le droit de bénéficier de l'estivage selon votre position administrative.",
    //                 type: "error"
    //             };
    //         }

    //         if (!adherent.position) {
    //             return {
    //                 eligible: false,
    //                 titre: "Position non définie",
    //                 message: "Votre position administrative n'est pas définie. Veuillez contacter le centre relation adhérent.",
    //                 type: "error"
    //             };
    //         }

    //         if (!adherent.position.droit) {
    //             return {
    //                 eligible: false,
    //                 titre: "Droit non accordé",
    //                 message: "Vous n'avez pas le droit de bénéficier de l'estivage selon votre position administrative.",
    //                 type: "error"
    //             };
    //         }

    //         return {
    //             eligible: true,
    //             titre: "Éligible",
    //             message: `✅ **VOUS ÊTES ÉLIGIBLE**

    // • Direction: ${adherent.direction || 'Non spécifiée'}
    // • Position: ${adherent.position?.position || 'Normale'}
    // • Situation financière: Aucun impayé

    // Vous pouvez procéder à votre demande d'estivage.`,
    //             type: "success"
    //         };
    //     };

    // Vérification après chargement de l'adhérent
    // useEffect(() => {
    //     if (adherent) {
    //         const verification = verifierEligibilite();
    //         if (!verification.eligible) {
    //             showAlertModal(verification.titre, verification.message, verification.type);
    //         }
    //     }
    // }, [adherent]);

    // Fermer le dropdown quand on clique en dehors
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Écouter le redimensionnement de la fenêtre
    useEffect(() => {
        const handleResize = () => {
            setWindowSize({
                width: window.innerWidth,
                height: window.innerHeight,
            });
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const toggleDropdown = () => {
        setIsDropdownOpen(!isDropdownOpen);
    };

    const handleProfileClick = () => {
        navigate("/profile", { state: { matricule } });
        setIsDropdownOpen(false);
    };

    const handleLogout = async () => {
        await logout();
        window.location.replace(PROJET_1_LOGIN_URL);

    };
    // Juste après : const gridConfig = calculateGridConfig();
    // Ajoutez cette variable :
    const isSingleTemplate = templates.length === 1;
    //console.log(adherent?.adroitAaccesAprestation, "adherent?.adroitAaccesAprestation");
    const handleTemplateClick = (templateId: number, code: string, active: boolean) => {

        if (active || adherent?.adroitAaccesAprestation) {
            if (code === "CENTRE_ESTIVAGE") {
                navigate("/estivage", { state: { templateId, matricule } });
            }
            else if (code === "ESTIVAGE_HORS_ETE") {
                navigate("/estivage-hors-ete", { state: { templateId, matricule } });
            }
            else if (code === "PC") {
                navigate("/subvention-pc", { state: { templateId, matricule } });
            }
            else if (code === "PRET" || code?.startsWith("PRET")) {
                navigate("/pret");
            }
            else {
                navigate("/template-details", { state: { templateId, matricule } });
            }
        }
        else if (adherent?.adroitAaccesAprestation === true) {
            if (code === "CENTRE_ESTIVAGE") {
                navigate("/estivage", { state: { templateId, matricule } });
            }
            else if (code === "ESTIVAGE_HORS_ETE") {
                navigate("/estivage-hors-ete", { state: { templateId, matricule } });
            }
            else if (code === "PC") {
                navigate("/subvention-pc", { state: { templateId, matricule } });
            }
            else navigate("/template-details", { state: { templateId } });
        }
        else showAlertModal("Prestation non disponible", "Cette prestation sera disponible incessamment. Merci pour votre compréhension.", "info");
    };

    // Calcul dynamique du nombre de colonnes et lignes
    const calculateGridConfig = () => {
        const { width, height } = windowSize;

        let columns = 3;
        if (width >= 1920) columns = 4;
        else if (width >= 1400) columns = 3;
        else if (width >= 992) columns = 2;
        else if (width >= 768) columns = 2;
        else columns = 1;

        const cardAspectRatio = 16 / 9;
        const availableHeight = height - 200;
        const cardHeight = Math.min(250, availableHeight / 2.5);

        const rows = Math.max(2, Math.floor(availableHeight / cardHeight));

        return {
            columns,
            rows,
            cardWidth: `${cardHeight * cardAspectRatio}px`,
            cardHeight: `${cardHeight}px`,
        };
    };

    const calculateTemplatesPerPage = () => {
        const { columns, rows } = calculateGridConfig();
        return columns * rows;
    };

    useEffect(() => {
        const updateVisibleTemplates = () => {
            const templatesPerPage = calculateTemplatesPerPage();
            const startIndex = currentPage * templatesPerPage;
            const endIndex = startIndex + templatesPerPage;
            setVisibleTemplates(templates.slice(startIndex, endIndex));
        };

        updateVisibleTemplates();
    }, [currentPage, templates, windowSize]);

    const handleNext = () => {
        const templatesPerPage = calculateTemplatesPerPage();
        const totalPages = Math.ceil(templates.length / templatesPerPage);
        if (currentPage < totalPages - 1) {
            setCurrentPage((prev) => prev + 1);
        }
    };

    const handlePrev = () => {
        if (currentPage > 0) {
            setCurrentPage((prev) => prev - 1);
        }
    };

    const handleCloseAlert = () => {
        setShowAlert(false);
        if (alertConfig.onConfirm) {
            alertConfig.onConfirm();
        }
    };

    if (loading) return <div className="loading">Chargement...</div>;
    if (error) return <div className="error">{error}</div>;

    const gridConfig = calculateGridConfig();

    return (
        <div className="espace-personnel">
            {/* Modal d'alerte */}
            {showAlert && (
                <div className="alert-modal-overlay">
                    <div className={`alert-modal alert-modal-${alertConfig.type}`}>
                        <div className="alert-header">
                            <h3>{alertConfig.title}</h3>
                            <button className="alert-close" onClick={() => { setShowAlert(false); handleLogout(); }}>×</button>
                        </div>
                        <div className="alert-body">
                            <p>{alertConfig.message}</p>
                        </div>
                        <div className="alert-footer">
                            <button
                                className={`alert-btn alert-btn-${alertConfig.type}`}
                                onClick={handleCloseAlert}
                            >
                                {alertConfig.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div id="userInfoBar" className="user-info-bar">
                <div className="container d-flex justify-content-between align-items-center">
                    <div className="logo-section">
                        <strong>
                            <img src="/images.jpeg" className="logo-img" alt="FOS Logo" />
                        </strong>
                    </div>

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
                                <span className="user-name">{adherent?.nom_prenom_adherent || adherent?.nom_adherent || 'Utilisateur'}</span>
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
                                    <div className="user-detail-name">{adherent?.nom_prenom_adherent || adherent?.nom_adherent || 'Utilisateur'}</div>
                                    <div className="user-detail-matricule">{matricule}</div>
                                    <div className="user-detail-email">{email}</div>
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

            <div className="template-list">
                <div className="header-section">
                    <h3>Bonjour {adherent?.genre === 'M' ? 'M.' : adherent?.genre === 'F' ? 'Mme' : ''}  {adherent?.nom_adherent || adherent?.prenom_adherent || 'Cher adhérent'}</h3>
                    <p className="subtitle">Gérez vos demandes de prestations</p>
                </div>

                {/* Accès direct au module Prêts & Dons */}
                <div
                    style={{
                        maxWidth: 960,
                        margin: "0 auto 20px",
                        padding: "16px 22px",
                        borderRadius: 14,
                        background: "linear-gradient(135deg, #005779 0%, #00729e 100%)",
                        color: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 16,
                        flexWrap: "wrap",
                        boxShadow: "0 4px 14px rgba(0, 87, 121, 0.18)",
                    }}
                >
                    <div>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>
                            <i className="bi bi-wallet2 me-2" />
                            Prêts &amp; Dons FOS-MEF
                        </div>
                        <div style={{ fontSize: 13.5, opacity: 0.92 }}>
                            Consultez les prêts et dons publiés, vérifiez votre éligibilité et suivez vos demandes en ligne.
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                            type="button"
                            className="btn btn-light fw-semibold"
                            style={{ color: "#005779", borderRadius: 10 }}
                            onClick={() => navigate("/pret/mes-demandes")}
                        >
                            <i className="bi bi-file-earmark-text me-1" /> Mes demandes
                        </button>
                        <button
                            type="button"
                            className="btn fw-semibold"
                            style={{ background: "#d9006b", color: "#fff", borderRadius: 10, border: "none" }}
                            onClick={() => navigate("/pret")}
                        >
                            Accéder aux Prêts &amp; Dons <i className="bi bi-arrow-right ms-1" />
                        </button>
                    </div>
                </div>

                <div className="templates-section">
                    {templates.length === 0 ? (
                        <div className="no-data">
                            <p>Aucune prestation disponible pour le moment</p>
                        </div>
                    ) : (
                        <>
                            <div className="templates-wrapper">
                                {templates.length > calculateTemplatesPerPage() && (
                                    <button
                                        className="nav-button prev-button"
                                        onClick={handlePrev}
                                        disabled={currentPage === 0}
                                        aria-label="Page précédente"
                                    >
                                        <span className="arrow">
                                            <i className="bi bi-arrow-left"></i>
                                        </span>
                                    </button>
                                )}

                                <div className="templates-grid-container">
                                    {isSingleTemplate ? (
                                        // ── Cas 1 template : centré et plus grand ──
                                        <div style={{
                                            display: "flex",
                                            justifyContent: "center",
                                            alignItems: "center",
                                            padding: "2rem 0",
                                        }}>
                                            <div
                                                className="template-card"
                                                onClick={() => handleTemplateClick(
                                                    templates[0].id,
                                                    templates[0].code,
                                                    templates[0].active
                                                )}
                                                style={{
                                                    width: "420px",
                                                    height: "260px",
                                                    cursor: "pointer",
                                                }}
                                            >
                                                <div
                                                    className="template-image"
                                                    style={{
                                                        backgroundImage: templates[0].image
                                                            ? `url( /images/${templates[0].code.toLowerCase()}.jpg)`
                                                            : `url(/images/placeholder.jpg)`,
                                                        backgroundSize: "cover",
                                                        backgroundPosition: "center",
                                                    }}
                                                >
                                                    <div className="image-overlay"></div>
                                                </div>
                                                <div className="template-content">
                                                    <div className="template-info">
                                                        <h3>{templates[0].libelle}</h3>
                                                        {/* ← "Suivant →" au lieu du cercle + */}
                                                        <div className="template-arrow">
                                                            <span style={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: "6px",
                                                                fontSize: "20px",
                                                                fontWeight: 500,
                                                            }}>
                                                                Suivant <i className="bi bi-arrow-right"></i>
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        // ── Cas multiple templates : grille normale ──
                                        <div
                                            className="templates-grid"
                                            style={{
                                                gridTemplateColumns: `repeat(${gridConfig.columns}, minmax(250px, 1fr))`,
                                                gridTemplateRows: `repeat(${gridConfig.rows}, 1fr)`,
                                                gap: "20px",
                                                padding: "10px",
                                            }}
                                        >
                                            {visibleTemplates.map((template) => (
                                                <div
                                                    key={template.id}
                                                    className="template-card"
                                                    onClick={() => handleTemplateClick(template.id, template.code, template.active)}
                                                    style={{ height: gridConfig.cardHeight, minHeight: "180px" }}
                                                >
                                                    <div
                                                        className="template-image"
                                                        style={{
                                                            backgroundImage: template.image
                                                                ? `url(/images/${template.code.toLowerCase()}.jpg)`
                                                                : `url(/images/placeholder.jpg)`,
                                                            backgroundSize: "cover",
                                                            backgroundPosition: "center",
                                                        }}
                                                    >
                                                        <div className="image-overlay"></div>
                                                    </div>
                                                    <div className="template-content">
                                                        <div className="template-info">
                                                            <h3>{template.libelle}</h3>
                                                            {/* ← "Suivant →" au lieu du cercle + */}
                                                            <div className="template-arrow">
                                                                <span style={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    gap: "6px",
                                                                    fontSize: "20px",
                                                                    fontWeight: 500,
                                                                }}>
                                                                    Suivant <i className="bi bi-arrow-right"></i>
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {templates.length > calculateTemplatesPerPage() && (
                                    <button
                                        className="nav-button next-button"
                                        onClick={handleNext}
                                        disabled={
                                            currentPage >=
                                            Math.ceil(
                                                templates.length / calculateTemplatesPerPage()
                                            ) -
                                            1
                                        }
                                        aria-label="Page suivante"
                                    >
                                        <span className="arrow">
                                            <i className="bi bi-arrow-right"></i>
                                        </span>
                                    </button>
                                )}
                            </div>

                            {Math.ceil(templates.length / calculateTemplatesPerPage()) > 1 && (
                                <div className="page-indicators">
                                    {Array.from({
                                        length: Math.ceil(
                                            templates.length / calculateTemplatesPerPage()
                                        ),
                                    }).map((_, index) => (
                                        <button
                                            key={index}
                                            className={`page-indicator ${currentPage === index ? "active" : ""
                                                }`}
                                            onClick={() => setCurrentPage(index)}
                                            aria-label={`Aller à la page ${index + 1}`}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EspacePersonnel;