import React from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { FaHandLizard } from "react-icons/fa";

export default function Cancel() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Récupération de l'ID de commande depuis l'URL (oid envoyé par CMI lors de l'annulation)
  const oid = params.get("oid") || "N/A";
  const typeReservation = params.get("typeReservation") || "";

  const handleMesReservations = () => {
    const templateId = sessionStorage.getItem('templateId');
    const matricule = sessionStorage.getItem('matricule') || user?.matricule;

    if (typeReservation === "ETE") {
      navigate('/estivage', {
        state: {
          templateId,
          matricule: matricule,
          refreshReservations: true

        }
      });
    } else if (typeReservation === "HORS_ETE") {
      navigate('/estivage-hors-ete', {
        state: {
          templateId,
          matricule: matricule,
          refreshReservations: true
        }
      });
    }
    else {
      navigate('/', {
        state: {
          matricule: matricule,
        }
      });
    }
  };
  return (
    <div style={styles.page}>
      <div style={styles.carte}>
        {/* Icône d'alerte orange/rouge pour l'annulation */}
        <div style={{ ...styles.iconeCercle, backgroundColor: "#ff9800" }}>
          <span style={styles.icone}>!</span>
        </div>

        <h2 style={{ ...styles.titre, color: "#e65100" }}>
          Paiement annulé
        </h2>

        <p style={styles.sousTitre}>
          Aucun débit n'a été effectué.
        </p>

        <div style={styles.details}>
          <h3 style={styles.detailsTitre}>Récapitulatif de l'annulation</h3>

          <div style={styles.ligne}>
            <span style={styles.cle}>N° de commande</span>
            <span style={styles.valeur}>{oid}</span>
          </div>

          <div style={styles.ligne}>
            <span style={styles.cle}>Statut</span>
            <span style={{ ...styles.valeur, color: "#e65100", fontWeight: "bold" }}>
              Annulé
            </span>
          </div>
        </div>

        <button style={styles.bouton} onClick={handleMesReservations}>
          Retourner à l'accueil
        </button>

        <div style={styles.footer}>
          <p style={styles.note}>Centre de Monétique Interbancaire (CMI)</p>
          <p style={{ fontSize: "10px", color: "#ccc" }}>Ref interne: {oid}</p>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontFamily: "'Segoe UI', Roboto, sans-serif",
    padding: "20px"
  },
  carte: {
    backgroundColor: "#fff",
    padding: "40px",
    borderRadius: "20px",
    maxWidth: "450px",
    width: "100%",
    boxShadow: "0 15px 35px rgba(0,0,0,0.1)",
    textAlign: "center"
  },
  iconeCercle: {
    width: "70px",
    height: "70px",
    borderRadius: "50%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    margin: "0 auto 20px"
  },
  icone: { color: "#fff", fontSize: "35px", fontWeight: "bold" },
  titre: { fontSize: "22px", fontWeight: "700", marginBottom: "10px" },
  sousTitre: { color: "#777", fontSize: "14px", marginBottom: "30px", lineHeight: "1.5" },
  details: {
    backgroundColor: "#fef8f0", // Teinte légèrement orangée pour l'alerte
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "30px",
    textAlign: "left",
    border: "1px solid #fbd38d"
  },
  detailsTitre: {
    color: "#7b341e",
    fontSize: "12px",
    fontWeight: "800",
    marginBottom: "15px",
    textTransform: "uppercase",
    letterSpacing: "1px"
  },
  ligne: {
    display: "flex",
    justifyContent: "space-between",
    padding: "10px 0",
    borderBottom: "1px solid #eee"
  },
  cle: { color: "#718096", fontSize: "13px" },
  valeur: { color: "#2d3748", fontSize: "13px" },
  bouton: {
    width: "100%",
    padding: "14px",
    backgroundColor: "#16186B",
    color: "white",
    border: "none",
    borderRadius: "10px",
    fontWeight: "600",
    fontSize: "16px",
    cursor: "pointer",
    transition: "background 0.3s"
  },
  footer: { marginTop: "20px" },
  note: { color: "#a0aec0", fontSize: "12px", marginBottom: "5px" }
};