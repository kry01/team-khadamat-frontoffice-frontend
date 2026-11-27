// pages/Fail.tsx
import React from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

// Correspondance des codes erreurs CMI
const MESSAGES_ERREUR = {
  "99": "Paiement refusé par la plateforme CMI.",
  "05": "Autorisation refusée par votre banque.",
  "51": "Solde insuffisant sur votre carte.",
  "54": "Carte expirée ou date d'expiration incorrecte.",
  "82": "Code CVV incorrect.",
  "61": "Plafond de paiement dépassé.",
  "65": "Limite d'activité dépassée.",
  "57": "Opération non permise avec cette carte.",
  "04": "Carte signalée volée — contacter votre banque.",
  "14": "Numéro de carte invalide.",
  "13": "Montant invalide.",
  "91": "Banque temporairement indisponible. Veuillez réessayer.",
  "96": "Erreur système. Veuillez réessayer.",
};

export default function Fail() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const oid = params.get("oid") || "—";
  const reservationId = sessionStorage.getItem('pendingReservationId');
  sessionStorage.removeItem('pendingReservationId');
  const procCode = params.get("procCode") || "";
  const errMsgRaw = params.get("errMsg") || "";
  const responseCode = params.get("responseCode") || "";
  const typeReservation = params.get("typeReservation") || "";

  // Message à afficher
  const messageErreur =
    MESSAGES_ERREUR[procCode] ||
    errMsgRaw ||
    "Une erreur est survenue lors du traitement de votre paiement.";



  // Redirection vers les réservations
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
  };

  return (
    <div style={styles.page}>
      <div style={styles.carte}>
        {/* Icône échec */}
        <div style={styles.iconeCercle}>
          <span style={styles.icone}>✕</span>
        </div>

        <h2 style={styles.titre}>Paiement non abouti</h2>
        <p style={styles.sousTitre}>
          Votre réservation n'a pas pu être confirmée.
        </p>

        {/* Détails de l'erreur */}
        <div style={styles.details}>
          <div style={styles.ligne}>
            <span style={styles.cle}>N° de commande</span>
            <span style={styles.valeur}>{oid}</span>
          </div>
          {reservationId && (
            <div style={styles.ligne}>
              <span style={styles.cle}>N° de réservation</span>
              <span style={styles.valeur}>{reservationId}</span>
            </div>
          )}
          {procCode && (
            <div style={styles.ligne}>
              <span style={styles.cle}>Code erreur</span>
              <span style={styles.valeur}>{procCode}</span>
            </div>
          )}
          {responseCode && responseCode !== "00" && (
            <div style={styles.ligne}>
              <span style={styles.cle}>Code réponse</span>
              <span style={styles.valeur}>{responseCode}</span>
            </div>
          )}
          <div style={{ ...styles.ligne, borderBottom: "none" }}>
            <span style={styles.cle}>Motif</span>
            <span style={{ ...styles.valeur, color: "#c62828", maxWidth: "200px", textAlign: "right" }}>
              {messageErreur}
            </span>
          </div>
        </div>

        {/* Informations sur la réservation */}
        {reservationId && (
          <div style={styles.infoReservation}>
            <p style={styles.infoTexte}>
              Votre réservation (n°{reservationId}) est actuellement en attente de paiement.
            </p>
          </div>
        )}

        {/* Conseils */}
        <div style={styles.conseils}>
          <p style={styles.conseilsTitre}>Que faire ?</p>
          <ul style={styles.liste}>
            <li>Vérifiez les informations de votre carte bancaire</li>
            <li>Assurez-vous que votre solde est suffisant</li>
            <li>Contactez votre banque si le problème persiste</li>
            <li>Réessayez le paiement avec une autre carte</li>
          </ul>
        </div>

        <div style={styles.groupBoutons}>
          <button style={styles.boutonSecondaire} onClick={handleMesReservations}>
            Retour
          </button>
        </div>

        <p style={styles.note}>
          Transaction sécurisée par CMI
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontFamily: "'Segoe UI', Arial, sans-serif",
    padding: "20px"
  },
  carte: {
    backgroundColor: "#fff",
    padding: "40px",
    borderRadius: "16px",
    maxWidth: "500px",
    width: "100%",
    boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
    textAlign: "center"
  },
  iconeCercle: {
    width: "80px",
    height: "80px",
    borderRadius: "50%",
    backgroundColor: "#f44336",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    margin: "0 auto 20px"
  },
  icone: {
    color: "#fff",
    fontSize: "36px",
    fontWeight: "bold"
  },
  titre: {
    color: "#c62828",
    fontSize: "24px",
    fontWeight: "700",
    marginBottom: "8px"
  },
  sousTitre: {
    color: "#666",
    fontSize: "15px",
    marginBottom: "24px"
  },
  details: {
    backgroundColor: "#fff8f8",
    border: "1px solid #ffcdd2",
    borderRadius: "10px",
    padding: "16px",
    marginBottom: "20px",
    textAlign: "left"
  },
  ligne: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: "8px 0",
    borderBottom: "1px solid #ffebee"
  },
  cle: {
    color: "#888",
    fontSize: "13px",
    flexShrink: 0
  },
  valeur: {
    color: "#333",
    fontSize: "13px"
  },
  infoReservation: {
    backgroundColor: "#fff3e0",
    borderRadius: "10px",
    padding: "12px",
    marginBottom: "20px"
  },
  infoTexte: {
    color: "#e65100",
    fontSize: "13px",
    margin: 0,
    lineHeight: "1.5"
  },
  conseils: {
    backgroundColor: "#f5f5f5",
    borderRadius: "10px",
    padding: "16px",
    marginBottom: "24px",
    textAlign: "left"
  },
  conseilsTitre: {
    fontWeight: "700",
    color: "#555",
    fontSize: "13px",
    margin: "0 0 8px 0"
  },
  liste: {
    margin: "0",
    padding: "0 0 0 18px",
    color: "#555",
    fontSize: "13px",
    lineHeight: "1.8"
  },
  groupBoutons: {
    display: "flex",
    gap: "12px",
    marginBottom: "16px"
  },
  boutonReessayer: {
    flex: 1,
    padding: "12px",
    backgroundColor: "#c62828",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "bold",
    fontSize: "14px",
    cursor: "pointer"
  },
  boutonSecondaire: {
    flex: 1,
    padding: "12px",
    backgroundColor: "#6c757d",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "bold",
    fontSize: "14px",
    cursor: "pointer"
  },
  note: {
    color: "#aaa",
    fontSize: "12px"
  }
};