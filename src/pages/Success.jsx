// pages/Success.jsx
import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { PaiementApi } from "../api/PaymentApi";
import { useAuth } from "../contexts/AuthContext";

export default function Success() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [transaction, setTransaction] = useState(null);
  const [tentatives, setTentatives] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [reservationId, setReservationId] = useState(null);
  const [contextData, setContextData] = useState(null);

  // Paramètres de l'URL
  const oid = params.get("oid") || "";
  const amount = params.get("amount") || "";
  const authCode = params.get("authCode") || "";
  const responseCode = params.get("responseCode") || "";
  const tranId = params.get("tranId") || "";
  const typeReservation = params.get("typeReservation") || "";
  // RESTAURER LE CONTEXTE AU CHARGEMENT (avant tout)
  useEffect(() => {
    // console.log("🔄 Restoration du contexte...");

    // Récupérer toutes les données sauvegardées
    let savedReservationId = sessionStorage.getItem('pendingReservationId');
    let savedContext = sessionStorage.getItem('paymentContext');

    // Si pas dans sessionStorage, essayer localStorage
    if (!savedReservationId) {
      savedReservationId = localStorage.getItem('pendingReservationId');
    }
    if (!savedContext) {
      savedContext = localStorage.getItem('paymentContext');
    }

    if (savedReservationId) {
      setReservationId(savedReservationId);
      // console.log("✅ ReservationId restauré:", savedReservationId);
    }

    if (savedContext) {
      try {
        const parsed = JSON.parse(savedContext);
        setContextData(parsed);
        // console.log("✅ Contexte restauré:", parsed);
      } catch (e) {
        console.error("Erreur parsing contexte:", e);
      }
    }

    // Vérifier si on a un token de backup
    const backupToken = sessionStorage.getItem('authTokenBackup') || localStorage.getItem('authTokenBackup');
    if (backupToken && !localStorage.getItem('authToken')) {
      localStorage.setItem('authToken', backupToken);
      // console.log("✅ Token restauré");
    }

    setChargement(false);
  }, []);

  // Vérifier le statut du paiement
  useEffect(() => {
    if (chargement) return;

    // Si pas d'oid et pas de reservationId, on ne peut rien faire
    if (!oid && !reservationId) {
      console.warn(" Aucun transaction trouvée");
      setChargement(false);
      return;
    }

    // Si déjà responseCode=00 dans l'URL, succès immédiat
    if (responseCode === "00") {
      // console.log("✅ Succès immédiat détecté dans l'URL");
      setTransaction({
        statut: "payée",
        montant: amount,
        authCode: authCode,
        responseCode: responseCode,
        idCommande: oid,
        typeReservation: typeReservation,
      });
      setChargement(false);
      return;
    }

    const verifierTransaction = async () => {
      try {
        let data = null;

        // Essayer d'abord avec oid, sinon avec reservationId
        if (oid) {
          // console.log(`🔍 Vérification transaction ${oid} (tentative ${tentatives + 1}/10)`);
          const res = await PaiementApi.verifierPaiement(oid);
          data = res.data;
        } else if (reservationId) {
          // Alternative: vérifier par réservation
          // console.log(`🔍 Vérification par réservation ${reservationId}`);
          if (typeReservation === "ETE") {
            const res = await fetch(`/api/reservations/${reservationId}/statut`);
            if (res.ok) {
              data = await res.json();
            }
          } else if (typeReservation === "HORS_ETE") {
            const res = await fetch(`/api/reservations-hors-ete/${reservationId}/statut`);
            if (res.ok) {
              data = await res.json();
            }
          }
        }

        if (data) {
          // console.log("📦 Données reçues:", data);
          setTransaction(data);

          // Statut final
          if (data.statut === "payée" || data.statut === "échoué" || data.statut === "annulée") {
            // console.log(`🏁 Statut final: ${data.statut}`);
            setChargement(false);
            return;
          }
        }

        // Pas encore de statut final, continuer le polling
        if (tentatives < 10) {
          setTentatives(t => t + 1);
        } else {
          // Après 10 tentatives, on arrête le polling
          // console.log("⏰ Fin du polling, statut toujours en cours");
          setChargement(false);
        }

      } catch (error) {
        // console.error("❌ Erreur vérification:", error);
        if (tentatives >= 10) {
          setChargement(false);
        } else {
          setTentatives(t => t + 1);
        }
      }
    };

    // Délai progressif: 500ms, puis 2s
    const delai = tentatives === 0 ? 500 : 2000;
    const timer = setTimeout(verifierTransaction, delai);

    return () => clearTimeout(timer);
  }, [oid, reservationId, tentatives, responseCode, amount, authCode, chargement]);

  // Nettoyer les données temporaires après un délai (pour permettre le refresh)
  useEffect(() => {
    if (!chargement && (transaction?.statut === "payée" || transaction?.statut === "échoué")) {
      // Nettoyer après 5 secondes pour éviter les données orphelines
      const timer = setTimeout(() => {
        sessionStorage.removeItem('pendingReservationId');
        sessionStorage.removeItem('paymentContext');
        sessionStorage.removeItem('authTokenBackup');
        // Garder localStorage plus longtemps
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [chargement, transaction]);

  // Redirection vers mes réservations
  const handleRetour = () => {
    const templateId = contextData?.templateId || sessionStorage.getItem('templateId');
    const matricule = contextData?.matricule || sessionStorage.getItem('matricule') || user?.matricule;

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

  // Redirection pour réessayer
  const handleReessayer = () => {
    navigate('/estivage', {
      state: {
        templateId,
        matricule: matricule,
        refreshReservations: true
      }
    });
  };

  // Données affichées
  const oidAff = transaction?.idCommande || oid || "—";
  const montantAff = transaction?.montant || amount || contextData?.montantTotal || "—";
  const authAff = transaction?.authCode || authCode || "—";

  const estPaye = transaction?.statut === "payée" || responseCode === "00";
  const estEchec = transaction?.statut === "échoué" || transaction?.statut === "annulée";
  const estEnCours = !estPaye && !estEchec && tentatives < 10;

  // Écran de chargement initial
  if (chargement && tentatives === 0) {
    return (
      <div style={styles.page}>
        <style>{spinnerAnim}</style>
        <div style={styles.carte}>
          <div style={styles.spinner} />
          <p style={{ color: "#555", marginTop: 20, fontWeight: "500" }}>
            Vérification de votre paiement...
          </p>
          <p style={{ color: "#aaa", fontSize: "12px", marginTop: 10 }}>
            Patientez quelques instants
          </p>
        </div>
      </div>
    );
  }

  // Écran de polling (en attente du callback)
  if (estEnCours) {
    return (
      <div style={styles.page}>
        <style>{spinnerAnim}</style>
        <div style={styles.carte}>
          <div style={styles.spinner} />
          <p style={{ color: "#555", marginTop: 20, fontWeight: "500" }}>
            Finalisation de votre transaction...
          </p>
          <p style={{ color: "#aaa", fontSize: "12px", marginTop: 10 }}>
            Vérification en cours ({tentatives}/10)
          </p>
          <div style={{ ...styles.details, marginTop: 20 }}>
            <div style={styles.ligne}>
              <span style={styles.cle}>N° réservation</span>
              <span style={styles.valeur}>{ oidAff}</span>
            </div>
            <div style={styles.ligne}>
              <span style={styles.cle}>Montant</span>
              <span style={{ fontWeight: "700", color: "#16186B" }}>{montantAff} MAD</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Écran de succès
  if (estPaye) {
    return (
      <div style={styles.page}>
        <div style={styles.carte}>
          <div style={{ ...styles.iconeCercle, backgroundColor: "#4caf50" }}>
            <span style={styles.icone}>✓</span>
          </div>

          <h2 style={{ ...styles.titre, color: "#2e7d32" }}>
            Paiement accepté !
          </h2>

          <p style={styles.sousTitre}>
            Votre réservation a été confirmée et payée avec succès.
          </p>

          <div style={styles.details}>
            <h3 style={styles.detailsTitre}>Récapitulatif</h3>

            <div style={styles.ligne}>
              <span style={styles.cle}>N° du dossier</span>
              <span style={styles.valeur}>{transaction.numero_dossier}</span>
            </div>

            <div style={styles.ligne}>
              <span style={styles.cle}>Montant payé</span>
              <span style={{ ...styles.valeur, fontWeight: "700", color: "#16186B" }}>
                {montantAff} MAD
              </span>
            </div>

            {authAff && authAff !== "—" && (
              <div style={styles.ligne}>
                <span style={styles.cle}>Code d'autorisation</span>
                <span style={styles.valeur}>{authAff}</span>
              </div>
            )}

            <div style={styles.ligne}>
              <span style={styles.cle}>Statut</span>
              <span style={{ ...styles.valeur, color: "#2e7d32", fontWeight: "bold" }}>
                PAYÉE
              </span>
            </div>
          </div>

          <div style={styles.groupBoutons}>
            <button style={styles.boutonPrincipal} onClick={handleRetour}>
              Retour
            </button>
          </div>

          <div style={styles.footer}>
            <p style={styles.note}>Transaction sécurisée par CMI</p>
            {tranId && <p style={{ fontSize: "10px", color: "#ccc" }}>Réf: {tranId}</p>}
          </div>
        </div>
      </div>
    );
  }

  // Écran d'échec
  return (
    <div style={styles.page}>
      <div style={styles.carte}>
        <div style={{ ...styles.iconeCercle, backgroundColor: "rgb(248, 100, 26)" }}>
          <span style={styles.icone}>✗</span>
        </div>

        <h2 style={{ ...styles.titre, color: "rgb(243, 84, 4)"  }}>
              En attente de confirmation de paiement par la banque
        </h2>

        <p style={styles.sousTitre}>
          Votre paiement n'a pas pu être traité.
        </p>

        {/* <div style={styles.details}>
          <div style={styles.ligne}>
            <span style={styles.cle}>N° de réservation</span>
            <span style={styles.valeur}>{reservationId || oidAff}</span>
          </div>

          <div style={styles.ligne}>
            <span style={styles.cle}>Montant</span>
            <span style={{ fontWeight: "700", color: "#16186B" }}>{montantAff} MAD</span>
          </div>

          <div style={styles.ligne}>
            <span style={styles.cle}>Statut</span>
            <span style={{ ...styles.valeur, color: "rgb(243, 84, 4)", fontWeight: "bold" }}>
              En attente de confirmation de paiement par la banque
            </span>
          </div>
        </div> */}

        <div style={styles.infoReservation}>
          <p style={styles.infoTexte}>
            Votre réservation (n°{oidAff}) est actuellement en attente de confirmation de paiement par la banque.
            Vous devez refaire la réservation si un message de confirmation de paiement n'est pas reçu dans les prochaines 30 minutes.
          </p>
        </div>

        <div style={styles.groupBoutons}>
          <button style={styles.boutonSecondaire} onClick={handleRetour}>
            Retour
          </button>
          {/* <button style={styles.boutonReessayer} onClick={handleReessayer}>
            🔄 Réessayer
          </button> */}
        </div>

        <p style={styles.note}>
          Transaction sécurisée par CMI
        </p>
      </div>
    </div>
  );
}

// Animation CSS
const spinnerAnim = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`;

// Styles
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
  spinner: {
    width: "50px",
    height: "50px",
    border: "4px solid #f3f3f3",
    borderTop: "4px solid #16186B",
    borderRadius: "50%",
    animation: "spin 1s linear infinite",
    margin: "0 auto"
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
  icone: {
    color: "#fff",
    fontSize: "35px",
    fontWeight: "bold"
  },
  titre: {
    fontSize: "22px",
    fontWeight: "700",
    marginBottom: "10px"
  },
  sousTitre: {
    color: "#777",
    fontSize: "14px",
    marginBottom: "30px",
    lineHeight: "1.5"
  },
  details: {
    backgroundColor: "#f8f9fa",
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "30px",
    textAlign: "left",
    border: "1px solid #edf2f7"
  },
  detailsTitre: {
    color: "#4a5568",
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
  cle: {
    color: "#718096",
    fontSize: "13px"
  },
  valeur: {
    color: "#2d3748",
    fontSize: "13px"
  },
  groupBoutons: {
    display: "flex",
    gap: "12px",
    marginBottom: "20px"
  },
  boutonPrincipal: {
    flex: 1,
    padding: "14px",
    backgroundColor: "#16186B",
    color: "white",
    border: "none",
    borderRadius: "10px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
    transition: "background 0.3s"
  },
  boutonSecondaire: {
    flex: 1,
    padding: "14px",
    backgroundColor: "#16186B",
    color: "white",
    border: "none",
    borderRadius: "10px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
    transition: "background 0.3s"
  },
  boutonReessayer: {
    flex: 1,
    padding: "14px",
    backgroundColor: "#c62828",
    color: "white",
    border: "none",
    borderRadius: "10px",
    fontWeight: "600",
    fontSize: "14px",
    cursor: "pointer",
    transition: "background 0.3s"
  },
  infoReservation: {
    backgroundColor: "#fff3e0",
    borderRadius: "10px",
    padding: "12px",
    marginBottom: "20px"
  },
  infoTexte: {
    color: "black",
    fontSize: "1.25rem",
    margin: 0,
    lineHeight: "1.5"
  },
  footer: {
    marginTop: "20px"
  },
  note: {
    color: "#a0aec0",
    fontSize: "12px",
    marginBottom: "5px"
  }
};


// // pages/Success.jsx
// import React, { useEffect, useState } from "react";
// import { useSearchParams, useNavigate } from "react-router-dom";
// import ReservationApi from "../api/ReservationApi";
// import { useAuth } from "../contexts/AuthContext";

// const API_URL = "http://localhost:8080/api/paiement";

// export default function Success() {
//   const [params] = useSearchParams();
//   const navigate = useNavigate();
//   const { user } = useAuth();
//   const [transaction, setTransaction] = useState(null);
//   const [tentatives, setTentatives] = useState(0);
//   const [chargement, setChargement] = useState(true);
//   const [reservationMaj, setReservationMaj] = useState(null);
//   const [erreurMaj, setErreurMaj] = useState(null);

//   // Récupération des paramètres CMI
//   const oid = params.get("oid") || "";
//   const reservationId = sessionStorage.getItem('pendingReservationId');
//   sessionStorage.removeItem('pendingReservationId');
//   const authCode = params.get("authCode") || "";
//   const responseCode = params.get("responseCode") || "";

//   useEffect(() => {
//     if (!oid && !reservationId) {
//       setChargement(false);
//       setErreurMaj("Aucune information de transaction reçue");
//       return;
//     }

//     const interrogerStatut = async () => {
//       try {
//         // 1. Vérifier le statut de la transaction côté backend
//         let transactionData = null;
//         let reservationData = null;

//         if (oid) {
//           const res = await fetch(`${API_URL}/statut/${oid}`);
//           if (res.ok) {
//             transactionData = await res.json();
//             setTransaction(transactionData);
//           }
//         }

//         // 2. Mettre à jour la réservation si on a l'ID
//         if (reservationId && responseCode === "00") {
//           // Paiement réussi - Mettre à jour la réservation
//           const updatedReservation = await ReservationApi.marquerPayee(parseInt(reservationId));
//           setReservationMaj(updatedReservation.data);

//           // Afficher un message de succès
//           console.log(`✅ Réservation ${reservationId} mise à jour avec statut PAYEE`);
//         } else if (reservationId && transactionData?.statut === "payée") {
//           // Alternative: mise à jour via le statut de transaction
//           const updatedReservation = await ReservationApi.marquerPayee(parseInt(reservationId));
//           setReservationMaj(updatedReservation.data);
//         }

//         // Si le backend n'a pas encore reçu le callback, on continue le polling
//         const estPaye = transactionData?.statut === "payée" || responseCode === "00";

//         if (!estPaye && tentatives < 10) {
//           setTentatives(t => t + 1);
//         } else {
//           setChargement(false);
//         }

//       } catch (error) {
//         console.error("Erreur lors de la mise à jour:", error);
//         setErreurMaj(error.response?.data?.message || "Erreur lors de la validation du paiement");
//         setChargement(false);
//       }
//     };

//     // Délai progressif pour laisser le temps au serveur CMI de notifier votre backend
//     const delai = tentatives === 0 ? 500 : 2000;
//     const timer = setTimeout(interrogerStatut, delai);

//     return () => clearTimeout(timer);
//   }, [oid, reservationId, responseCode, tentatives]);

//   // Redirection vers la page des réservations
//   const handleRetour = () => {
//     navigate('/estivage', { state: { templateId, matricule: user?.matricule } });
//   };

//   const templateId = sessionStorage.getItem('templateId'); // ← Récupérer templateId
//   const matricule = sessionStorage.getItem('matricule'); // ← Récupérer matricule

//   sessionStorage.removeItem('pendingReservationId');


//   // Préparation de l'affichage
//   const oidAff = transaction?.idCommande || oid || reservationId;
//   const montantAff = transaction?.montant || params.get("amount") || reservationMaj?.montantTotal || "—";
//   const authAff = transaction?.authCode || authCode || "—";

//   // Le paiement est considéré comme validé
//   const estValide = transaction?.statut === "payée" ||
//     responseCode === "00" ||
//     !!reservationMaj ||
//     !!authCode;

//   if (chargement) {
//     return (
//       <div style={styles.page}>
//         <style>{spinnerAnim}</style>
//         <div style={styles.carte}>
//           <div style={styles.spinner} />
//           <p style={{ color: "#555", marginTop: 20, fontWeight: "500" }}>
//             Finalisation de votre transaction...
//           </p>
//           <p style={{ color: "#aaa", fontSize: "12px" }}>
//             Mise à jour de votre réservation en cours
//           </p>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div style={styles.page}>
//       <div style={styles.carte}>
//         <div style={{
//           ...styles.iconeCercle,
//           backgroundColor: estValide ? "#4caf50" : "#ff9800"
//         }}>
//           <span style={styles.icone}>{estValide ? "✓" : "!"}</span>
//         </div>

//         <h2 style={{ ...styles.titre, color: estValide ? "#2e7d32" : "#e65100" }}>
//           {estValide ? "Paiement accepté !" : "Paiement en attente"}
//         </h2>

//         <p style={styles.sousTitre}>
//           {estValide
//             ? "Votre réservation a été confirmée et payée avec succès."
//             : "Votre paiement est en cours de validation par nos services."}
//         </p>

//         {erreurMaj && (
//           <div style={styles.alerteErreur}>
//             <span>⚠️ {erreurMaj}</span>
//           </div>
//         )}

//         <div style={styles.details}>
//           <h3 style={styles.detailsTitre}>Récapitulatif de votre réservation</h3>

//           <div style={styles.ligne}>
//             <span style={styles.cle}>N° de réservation</span>
//             <span style={styles.valeur}>{reservationMaj?.id || oidAff}</span>
//           </div>

//           <div style={styles.ligne}>
//             <span style={styles.cle}>Montant payé</span>
//             <span style={{ ...styles.valeur, fontWeight: "700", color: "#16186B" }}>
//               {montantAff} MAD
//             </span>
//           </div>

//           <div style={styles.ligne}>
//             <span style={styles.cle}>Code d'autorisation</span>
//             <span style={styles.valeur}>{authAff}</span>
//           </div>

//           <div style={styles.ligne}>
//             <span style={styles.cle}>Statut réservation</span>
//             <span style={{
//               ...styles.valeur,
//               color: estValide ? "#2e7d32" : "#e65100",
//               fontWeight: "bold"
//             }}>
//               {reservationMaj?.statut === "PAYEE" ? "✅ PAYÉE" : (estValide ? "✅ CONFIRMÉE" : "⏳ EN ATTENTE")}
//             </span>
//           </div>

//           {reservationMaj?.appartement && (
//             <div style={styles.ligne}>
//               <span style={styles.cle}>Appartement</span>
//               <span style={styles.valeur}>{reservationMaj.appartement.numeroAppartement}</span>
//             </div>
//           )}

//           {reservationMaj?.periode && (
//             <div style={styles.ligne}>
//               <span style={styles.cle}>Période</span>
//               <span style={styles.valeur}>{reservationMaj.periode.libelle}</span>
//             </div>
//           )}
//         </div>

//         <div style={styles.groupBoutons}>
//           {/* <button style={styles.boutonSecondaire} onClick={handleAccueil}>
//             🏠 Accueil
//           </button> */}
//           <button style={styles.boutonPrincipal} onClick={handleRetour}>
//             📋 Mes réservations
//           </button>
//         </div>

//         <div style={styles.footer}>
//           <p style={styles.note}>Transaction sécurisée par CMI</p>
//           <p style={{ fontSize: "10px", color: "#ccc" }}>
//             Réf: {params.get("tranId") || "N/A"}
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }

// // Animation CSS
// const spinnerAnim = `
//   @keyframes spin {
//     0% { transform: rotate(0deg); }
//     100% { transform: rotate(360deg); }
//   }
// `;

// // Styles
// const styles = {
//   page: {
//     minHeight: "100vh",
//     background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
//     display: "flex",
//     justifyContent: "center",
//     alignItems: "center",
//     fontFamily: "'Segoe UI', Roboto, sans-serif",
//     padding: "20px"
//   },
//   carte: {
//     backgroundColor: "#fff",
//     padding: "40px",
//     borderRadius: "20px",
//     maxWidth: "500px",
//     width: "100%",
//     boxShadow: "0 15px 35px rgba(0,0,0,0.1)",
//     textAlign: "center"
//   },
//   spinner: {
//     width: "50px",
//     height: "50px",
//     border: "4px solid #f3f3f3",
//     borderTop: "4px solid #16186B",
//     borderRadius: "50%",
//     animation: "spin 1s linear infinite",
//     margin: "0 auto"
//   },
//   iconeCercle: {
//     width: "70px",
//     height: "70px",
//     borderRadius: "50%",
//     display: "flex",
//     justifyContent: "center",
//     alignItems: "center",
//     margin: "0 auto 20px"
//   },
//   icone: { color: "#fff", fontSize: "35px", fontWeight: "bold" },
//   titre: { fontSize: "22px", fontWeight: "700", marginBottom: "10px" },
//   sousTitre: { color: "#777", fontSize: "14px", marginBottom: "30px", lineHeight: "1.5" },
//   alerteErreur: {
//     backgroundColor: "#fdecea",
//     color: "#c0392b",
//     border: "1px solid #e74c3c",
//     borderRadius: "8px",
//     padding: "12px",
//     marginBottom: "16px",
//     fontSize: "13px",
//     textAlign: "left"
//   },
//   details: {
//     backgroundColor: "#f8f9fa",
//     borderRadius: "12px",
//     padding: "20px",
//     marginBottom: "30px",
//     textAlign: "left",
//     border: "1px solid #edf2f7"
//   },
//   detailsTitre: {
//     color: "#4a5568",
//     fontSize: "12px",
//     fontWeight: "800",
//     marginBottom: "15px",
//     textTransform: "uppercase",
//     letterSpacing: "1px"
//   },
//   ligne: {
//     display: "flex",
//     justifyContent: "space-between",
//     padding: "10px 0",
//     borderBottom: "1px solid #eee"
//   },
//   cle: { color: "#718096", fontSize: "13px" },
//   valeur: { color: "#2d3748", fontSize: "13px" },
//   groupBoutons: {
//     display: "flex",
//     gap: "12px",
//     marginBottom: "20px"
//   },
//   boutonPrincipal: {
//     flex: 1,
//     padding: "14px",
//     backgroundColor: "#16186B",
//     color: "white",
//     border: "none",
//     borderRadius: "10px",
//     fontWeight: "600",
//     fontSize: "14px",
//     cursor: "pointer",
//     transition: "background 0.3s"
//   },
//   boutonSecondaire: {
//     flex: 1,
//     padding: "14px",
//     backgroundColor: "#6c757d",
//     color: "white",
//     border: "none",
//     borderRadius: "10px",
//     fontWeight: "600",
//     fontSize: "14px",
//     cursor: "pointer",
//     transition: "background 0.3s"
//   },
//   footer: { marginTop: "20px" },
//   note: { color: "#a0aec0", fontSize: "12px", marginBottom: "5px" }
// };