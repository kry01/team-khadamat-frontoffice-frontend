import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../css/Profile.css";
import { BiArrowBack } from "react-icons/bi";
import AdherentApi from "../api/AdherentApi";
import { Adherent } from "../model/Adherent";
import { useAuth } from "../contexts/AuthContext";
import DossierEstivageEteApi from "../api/DossierEstivageApi";

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const { matricule: locationMatricule } = state.state as { matricule?: number } || {};

  // Utiliser le matricule du contexte d'authentification ou du state
  const matricule = user?.matricule || locationMatricule; const [profile, setProfile] = useState<Adherent>();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<any>>({});
  const [activeTab, setActiveTab] = useState("informations");
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [beneficeStats, setBeneficeStats] = useState<any>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  useEffect(() => {
    if (!isAuthenticated && !loading) {
      logout();
    }
  }, [isAuthenticated, loading, logout]);

  // Simuler le chargement des données utilisateur
  useEffect(() => {
    const fetchProfileData = async () => {
      try {

        const response = await AdherentApi.getAdherentByNumPpr(matricule);
        if (response.data) {
          setProfile(response.data);
          setFormData(response.data);
          setLoading(false);

        }
        const beneficeStats = (await DossierEstivageEteApi.getStatsByAdherent(matricule)).data;
        setBeneficeStats(beneficeStats);
        setLoading(false);

      }
      catch (error) {
        console.error("Erreur chargement profil:", error);
        setLoading(false);
      }
    };

    fetchProfileData();

  }, []);
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleEditToggle = () => {
    if (editing) {
      // Annuler les modifications
      setFormData(profile || {});
    }
    setEditing(!editing);
  };

  const handleSaveProfile = () => {
    // Simuler la sauvegarde
    setProfile(formData);
    setEditing(false);
    showMessage("success", "Profil mis à jour avec succès");
  };

  const handlePasswordChange = () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showMessage("error", "Les mots de passe ne correspondent pas");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      showMessage(
        "error",
        "Le mot de passe doit contenir au moins 6 caractères"
      );
      return;
    }

    // Simuler le changement de mot de passe
    setPasswordData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setShowPasswordModal(false);
    showMessage("success", "Mot de passe modifié avec succès");
  };

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 3000);
  };

  const handleExportData = () => {
    // Simuler l'export des données
    const dataStr = JSON.stringify(profile, null, 2);
    const dataUri =
      "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);
    const exportFileDefaultName = `profile_${profile?.id}_${new Date().toISOString().split("T")[0]
      }.json`;

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", exportFileDefaultName);
    linkElement.click();

    showMessage("success", "Données exportées avec succès");
  };

  if (loading) {
    return (
      <div className="profile-container">
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
          </div>
          <p className="mt-3">Chargement de votre profil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      {/* Message d'alerte */}
      {message.text && (
        <div
          className={`alert alert-${message.type} alert-dismissible fade show`}
          role="alert"
        >
          {message.text}
          <button
            type="button"
            className="btn-close"
            onClick={() => setMessage({ type: "", text: "" })}
          ></button>
        </div>
      )}

      <div className="row">
        {/* Sidebar avec photo de profil */}
        <div className="col-md-4 col-lg-3">
          <div className="profile-sidebar card shadow-sm sticky-top">
            <div className="card-body text-center">
              <div className="profile-avatar mb-3">
                <div className="avatar-circle">
                  <span className="avatar-initials">
                    {profile?.prenom_adherent?.charAt(0)}
                    {profile?.nom_adherent?.charAt(0)}
                  </span>
                </div>
                <div className="online-status online"></div>
              </div>

              <h4 className="mb-1 mt-4">
                {profile?.prenom_adherent} {profile?.nom_adherent}
              </h4>
              <p className="text-muted mb-3">{profile?.direction}</p>
              <button
                className=" w-100 mb-2 btn btn-primary"
                onClick={() => setActiveTab("informations")}
              >
                <i className="bi bi-person me-2 "></i>
                Informations
              </button>
            </div>
          </div>
        </div>

        {/* Contenu principal */}
        <div className="col-md-8 col-lg-9">
          <div className="profile-content">
            {/* En-tête avec actions */}
            <div className="d-flex justify-content-around align-items-center mb-4 mr-6">
              <div>
                <h1 className="h3 mb-0">Mon Profil</h1>
             
              </div>
              <div>
              </div>
              <button
                className="btn d-flex align-items-center gap-1 back-button mr-18"
                onClick={() => navigate(-1)}
              >
                <BiArrowBack />
                <span className="d-none d-sm-inline ">Retour</span>
              </button>
            </div>

            {/* Onglets */}
            <div className="card shadow-sm">
              <div className="card-body">
                {/* Informations personnelles */}
                {activeTab === "informations" && (
                  <div className="tab-content">
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <h5 className="mb-0">
                        <i className="bi bi-person-badge me-2"></i>
                        Informations personnelles
                      </h5>
                      {editing && (
                        <div>
                          <button
                            className="btn btn-outline-secondary me-2"
                            onClick={handleEditToggle}
                          >
                            Annuler
                          </button>
                          <button
                            className="btn btn-success"
                            onClick={handleSaveProfile}
                          >
                            Enregistrer
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Nom</label>
                        <input
                          type="text"
                          className="form-control"
                          name="nom"
                          value={formData.nom_adherent || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Prénom</label>
                        <input
                          type="text"
                          className="form-control"
                          name="prenom"
                          value={formData.prenom_adherent || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Email</label>
                        <input
                          type="email"
                          className="form-control"
                          name="email"
                          value={formData.email || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Téléphone</label>
                        <input
                          type="tel"
                          className="form-control"
                          name="telephone"
                          value={formData.gsm || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Adresse</label>
                      <input
                        type="text"
                        className="form-control"
                        name="adresse"
                        value={formData.adresse || ""}
                        onChange={handleInputChange}
                        disabled={!editing}
                      />
                    </div>

                    <div className="row">
                      <div className="col-md-4 mb-3">
                        <label className="form-label">Ville</label>
                        <input
                          type="text"
                          className="form-control"
                          name="ville"
                          value={formData.ville || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>

                      <div className="col-md-4 mb-3">
                        <label className="form-label">
                          Situation familiale
                        </label>
                        <select
                          className="form-select"
                          name="situationFamiliale"
                          value={formData.situation_famille || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        >
                          <option value="C">Célibataire</option>
                          <option value="M">Marié(e)</option>
                          <option value="D">Divorcé(e)</option>
                          <option value="V">Veuf(ve)</option>
                        </select>
                      </div>
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Direction</label>
                        <input
                          type="text"
                          className="form-control"
                          name="profession"
                          value={formData.direction || ""}
                          onChange={handleInputChange}
                          disabled={!editing}
                        />
                      </div>
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Nombre d'enfants</label>
                        <input
                          type="number"
                          className="form-control"
                          name="nombreEnfants"
                          value={beneficeStats?.nbEnfants || 0}
                          onChange={handleInputChange}
                          disabled={!editing}
                          min="0"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de changement de mot de passe */}
      {showPasswordModal && (
        <div
          className="modal show d-block"
          tabIndex={-1}
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Changer le mot de passe</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowPasswordModal(false)}
                ></button>
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label">Mot de passe actuel</label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwordData.currentPassword}
                    onChange={(e) =>
                      setPasswordData({
                        ...passwordData,
                        currentPassword: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Nouveau mot de passe</label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwordData.newPassword}
                    onChange={(e) =>
                      setPasswordData({
                        ...passwordData,
                        newPassword: e.target.value,
                      })
                    }
                  />
                  <small className="text-muted">Minimum 6 caractères</small>
                </div>
                <div className="mb-3">
                  <label className="form-label">
                    Confirmer le nouveau mot de passe
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwordData.confirmPassword}
                    onChange={(e) =>
                      setPasswordData({
                        ...passwordData,
                        confirmPassword: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowPasswordModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handlePasswordChange}
                >
                  Changer le mot de passe
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
