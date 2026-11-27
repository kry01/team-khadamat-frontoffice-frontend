import React, { useEffect, useRef, useState } from "react";
import DossierApi from "../api/DossierApi";
import { useLocation, useNavigate } from "react-router-dom";
import MesDossiers from "../components/MesDossiers";

const Dashboard: React.FC = () => {
  const [dossiers, setDossiers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { state } = useLocation();
  const navigate = useNavigate();
  const { matricule } = state as { matricule: number };
  // Récupérer les dossiers quand l'utilisateur est disponible
  useEffect(() => {
    const fetchDossiers = async () => {
      try {
        setLoading(true);
        // Utiliser l'ID de l'utilisateur connecté
        // const response = await DossierApi.getDossiersByAdherentId(28);
        const response = await DossierApi.getAllDossiers();
        setDossiers(response.data);
        setError(null);
      } catch (err) {
        setError("Erreur lors du chargement des dossiers");
        console.error("Error fetching dossiers:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDossiers();
  }, []);
  const handleEspacePersonnelClick = () => {
    navigate("/espace-personnel", { state: { matricule } });
  };
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [userData, setUserData] = useState({
    name: "Fatima Zahra",
    matricule: "EMP001",
    role: "Actif",
  });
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

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const handleProfileClick = () => {
    navigate("/profile", { state: { matricule } });
    setIsDropdownOpen(false);
  };

  const handleLogout = () => {
    // Logique de déconnexion
    navigate("/");
    setIsDropdownOpen(false);
    // Ajoutez votre logique de déconnexion ici
  };
  // Calculer les statistiques depuis les données réelles
  const totalDemandes = dossiers.length;
  const enAttente = dossiers.filter((p) => p.statut === "Envoyé").length;
  const approves = dossiers.filter(
    (p) => p.statut === "Viré" || p.statut === "Approuvé"
  ).length;
  const rejetes = dossiers.filter((p) => p.statut === "Rejeté").length;

  const totalMontantDossiers = dossiers
    .filter((p) => p.pret?.type === "Prêt" && p.statut === "Viré")
    .reduce((sum, p) => sum + (p.montant || 0), 0)
    .toFixed(2);

  const totalMontantDons = dossiers
    .filter((p) => p.pret?.type === "Don" && p.statut === "Viré")
    .reduce((sum, p) => sum + (p.montant || 0), 0)
    .toFixed(2);

  if (loading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center"
        style={{ height: "100vh" }}
      >
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Chargement...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger m-5" role="alert">
        {error}
      </div>
    );
  }

  return (
    <>
      <div id="userInfoBar" className="user-info-bar">
        <div className="container d-flex justify-content-between align-items-center">
          {/* Logo */}
          <div className="logo-section">
            <strong>
              <img
                src="/images.jpeg"
                className="logo-img"
                alt="FOS Logo"
              />
            </strong>
          </div>
          {/* Tableau de bord */}
          <button
            className="btn btn-dashboard"
            onClick={handleEspacePersonnelClick}
          >
            {/* <i className="bi bi-house-door-fill me-2"></i> */}
            <strong>Espace Personnel</strong>
          </button>
          <div className="user-menu-container" ref={dropdownRef}>
            <button
              className="btn btn-user-profile"
              onClick={(e) => {
                e.stopPropagation(); // IMPORTANT: empêche la fermeture immédiate
                toggleDropdown();
              }}
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
            >
              <div className="user-info">
                <span className="user-name">{userData.name}</span>
                <span className="user-matricule">{userData.matricule}</span>
              </div>
              <div className="user-avatar">
                <i className="bi bi-person-circle"></i>
              </div>
              <div className={`dropdown-arrow ${isDropdownOpen ? "open" : ""}`}>
                <i className="bi bi-chevron-down"></i>
              </div>
            </button>

            {/* Dropdown menu - TOUJOURS rendu mais contrôlé par display/opacity */}
            <div
              className={`dropdown-menu ${isDropdownOpen ? "show" : ""}`}
              style={{
                display: isDropdownOpen ? "block" : "none",
                position: "absolute",
                top: "calc(100% + 10px)",
                right: 0,
                zIndex: 9999, // TRÈS IMPORTANT
              }}
            >
              <div className="dropdown-header">
                <div className="user-avatar-large">
                  <i className="bi bi-person-circle"></i>
                </div>
                <div className="user-details">
                  <div className="user-detail-name">{userData.name}</div>
                  <div className="user-detail-matricule">
                    {userData.matricule}
                  </div>
                  <div className="user-detail-role">{userData.role}</div>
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

      <div
        style={{
          display: "block",
          paddingTop: "50px",
          width: "100%",
          minHeight: "100vh",
          background:
            "linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(118, 75, 162, 0.05) 100%)",
        }}
      >
        <div className="container-fluid py-5 w-100">
          <div className="text-center mb-5">
            <h5 className="display-6 fw-bold mb-2">Tableau de Bord</h5>
          </div>

          {/* Cartes de statistiques */}
          <div className="row g-4 mb-5">
            {[
              {
                icon: "bi-file-earmark-text",
                count: totalDemandes.toString(),
                label: "Total Demandes",
                color: "#667eea",
              },
              {
                icon: "bi-clock-history",
                count: enAttente.toString(),
                label: "Envoyées",
                color: "#f39c12",
              },
              {
                icon: "bi-check-circle",
                count: approves.toString(),
                label: "Approuvées",
                color: "#27ae60",
              },
              {
                icon: "bi-x-circle",
                count: rejetes.toString(),
                label: "Rejetées",
                color: "#e74c3c",
              },
            ].map((card, idx) => (
              <div key={idx} className="col-md-3 col-sm-6">
                <div className="card text-center bg-white bg-opacity-75 rounded-3 shadow-sm p-4">
                  <div className="mb-3">
                    <i
                      className={`bi ${card.icon}`}
                      style={{ fontSize: "2rem", color: card.color }}
                    ></i>
                  </div>
                  <h3 className="fw-bold mb-1">{card.count}</h3>
                  <p className="text-muted mb-0">{card.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Cartes de montants */}
          <div className="row g-4 mb-5">
            <div className="col-md-6">
              <div className="card bg-white bg-opacity-75 rounded-3 shadow-sm p-4">
                <div className="d-flex align-items-center mb-3">
                  <i
                    className="bi bi-cash-coin me-3"
                    style={{ fontSize: "2rem", color: "#667eea" }}
                  ></i>
                  <div>
                    <h5 className="mb-0">Prêts Reçus</h5>
                    <p className="text-muted mb-0 small">
                      Total des prêts accordés
                    </p>
                  </div>
                </div>
                <h2 className="fw-bold mb-2">{totalMontantDossiers} Dhs</h2>
                <div className="d-flex justify-content-between text-muted small">
                  <span>
                    Prêts actifs:{" "}
                    {
                      dossiers.filter(
                        (p) => p.pret?.type === "Prêt" && p.statut !== "Rejeté"
                      ).length
                    }
                  </span>
                  <span>
                    Nombre de prêts:{" "}
                    {dossiers.filter((p) => p.pret?.type === "Prêt").length}
                  </span>
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card bg-white bg-opacity-75 rounded-3 shadow-sm p-4">
                <div className="d-flex align-items-center mb-3">
                  <i
                    className="bi bi-gift me-3"
                    style={{ fontSize: "2rem", color: "#27ae60" }}
                  ></i>
                  <div>
                    <h5 className="mb-0">Dons Reçus</h5>
                    <p className="text-muted mb-0 small">
                      Total des dons accordés
                    </p>
                  </div>
                </div>
                <h2 className="fw-bold mb-2">{totalMontantDons} Dhs</h2>
                <div className="d-flex justify-content-between text-muted small">
                  <span>
                    Nombre de dons:{" "}
                    {dossiers.filter((p) => p.pret?.type === "Don").length}
                  </span>
                  <span>
                    Dernier don:{" "}
                    {dossiers.filter((p) => p.pret?.type === "Don").length > 0
                      ? Math.max(
                        ...dossiers
                          .filter((p) => p.pret?.type === "Don")
                          .map((p) => p.montant)
                      ).toFixed(2)
                      : "0"}{" "}
                    Dhs
                  </span>
                </div>
              </div>
            </div>
          </div>
          <MesDossiers />
        </div>
      </div>
    </>
  );
};

export default Dashboard;
