import React, { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BiArrowBack } from "react-icons/bi";
import AlertModal from "../components/AlertModal";
import CentreEstivageApi from "../api/CentreEstivageApi";
import DossierEstivageApi from "../api/DossierEstivageApi";
import EstivagePrestationApi from "../api/EstivagePrestationApi";
import FactureApi from "../api/FactureApi";
import AdherentApi from "../api/AdherentApi";
import PhaseApi from "../api/PhaseApi";
import PeriodeApi from "../api/PeriodeApi";
import ReservationApi from "../api/ReservationApi";
import AppartementApi from "../api/AppartementApi";
import "../css/EstivageDetails.css";
import { CentreEstivage } from "../model/CentreEstivage";
import { DossierEstivageEte } from "../model/DossierEstivageEte";
import { EstivagePrestation } from "../model/EstivagePrestation";
import { Facture } from "../model/Facture";
import { Adherent } from "../model/Adherent";
import { Modal } from 'react-bootstrap';
import { Appartement } from "../model/Appartement";
import { Reservation } from "../model/Reservation";
import { Periode } from "../model/Periode";
import { Phase } from "../model/Phase";
import { useAuth } from "../contexts/AuthContext";

const EstivageDetails = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { templateId = 1 } = state || {};

  // Récupérer le matricule depuis le contexte d'authentification
  const { user, logout, isAuthenticated } = useAuth();
  const matricule = user?.matricule || state?.matricule;

  const [estivagePrestation, setEstivagePrestation] = useState<EstivagePrestation>();
  const [centres, setCentres] = useState<CentreEstivage[]>([]);
  const [locations, setLocations] = useState<CentreEstivage[]>([]);
  const [factures, setFactures] = useState<Facture[]>([]);
  const [dossiers, setDossiers] = useState<DossierEstivageEte[]>([]);
  const [adherent, setAdherent] = useState<Adherent | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingEligibilite, setCheckingEligibilite] = useState(false);
  const [appartements, setAppartements] = useState<Appartement[]>([]);
  const [loadingAppartements, setLoadingAppartements] = useState(false);
  const [periodes, setPeriodes] = useState<Periode[]>([]);
  // const [reservationsPayees, setReservationsPayees] = useState<Reservation[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [phaseActive, setPhaseActive] = useState<Phase | null>(null);

  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: "",
    message: "",
    type: "info" as "info" | "warning" | "success" | "error",
    showConfirmButton: false,
    confirmText: "Fermer",
    onConfirm: () => setShowAlert(false)
  });

  // User info states
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // États pour la gestion des phases
  const [phaseActuelle, setPhaseActuelle] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [centreAffecte, setCentreAffecte] = useState<CentreEstivage | null>(null);
  const [dossierSelectionne, setDossierSelectionne] = useState<DossierEstivageEte | null>(null);

  // États pour les modaux
  const [selectedCentre, setSelectedCentre] = useState<CentreEstivage | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<CentreEstivage | null>(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showCentreModal, setShowCentreModal] = useState(false);
  const [showPeriodesModal, setShowPeriodesModal] = useState(false);

  // Ajouter ces états après les états existants (vers ligne 60)
  const [centreSelectionnePhase3, setCentreSelectionnePhase3] = useState<CentreEstivage | null>(null);
  const [centresDisponiblesPhase3, setCentresDisponiblesPhase3] = useState<CentreEstivage[]>([]);
  const [dossierEligiblePhase3, setDossierEligiblePhase3] = useState<DossierEstivageEte | null>(null);
  const [loadingCentresPhase3, setLoadingCentresPhase3] = useState(false);

  const [centreSelectionnePhase4, setCentreSelectionnePhase4] = useState<CentreEstivage | null>(null);
  const [centresDisponiblesPhase4, setCentresDisponiblesPhase4] = useState<CentreEstivage[]>([]);
  const [dossierEligiblePhase4, setDossierEligiblePhase4] = useState<DossierEstivageEte | null>(null);
  const [dossierEligiblePhase5, setDossierEligiblePhase5] = useState<DossierEstivageEte | null>(null);
  const [loadingCentresPhase4, setLoadingCentresPhase4] = useState(false);
  // Vérifier l'authentification
  useEffect(() => {
    if (!isAuthenticated && !matricule) {
      logout();
    }
  }, [isAuthenticated, matricule]);

  /* ===================== CHARGEMENT DONNÉES ===================== */
  useEffect(() => {
    if (matricule) {
      chargerDonneesInitiales();
    }
  }, [matricule]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const chargerDonneesInitiales = async () => {
    setLoading(true);
    try {
      // 1. Charger l'adhérent depuis votre base avec le matricule
      const adherentRes = await AdherentApi.getAdherentByNumPpr(matricule);
      setAdherent(adherentRes.data);

      // 2. Charger la prestation
      const prestationRes = await EstivagePrestationApi.getEstivagePrestationByTemplate(templateId);
      setEstivagePrestation(prestationRes.data);

      // Set phase immediately after getting prestation
      if (prestationRes.data?.phase) {
        const phaseFromPrestation = prestationRes.data.phase;
        setPhaseActive(phaseFromPrestation);

        switch (phaseFromPrestation.code) {
          case "PHASE1":
            setPhaseActuelle(1);
            break;
          case "PHASE2":
            setPhaseActuelle(2);
            break;
          case "PHASE3":
            setPhaseActuelle(3);
            break;
          case "PHASE4":
            setPhaseActuelle(4);
            break;
          case "PHASE5":
            setPhaseActuelle(5);
            break;
          default:
            setPhaseActuelle(null);
        }
      } else {
        setPhaseActuelle(null);
        setPhaseActive(null);
      }

      // 3. Charger les phases pour cette prestation
      const phasesRes = await PhaseApi.getAllphases();
      setPhases(phasesRes.data);

      // 4. Charger les centres et locations
      const centresRes = await CentreEstivageApi.getDisponibles();
      setCentres(centresRes.data.filter((c: CentreEstivage) => c.typeLogement === "Centre estivage"));
      setLocations(centresRes.data.filter((c: CentreEstivage) => c.typeLogement === "Location"));

      // 5. Charger les factures
      const facturesRes = await FactureApi.getDisponibles();
      setFactures(facturesRes.data);

      // 6. Charger les dossiers de l'adhérent
      const dossiersRes = await DossierEstivageApi.getByAdherentId(matricule);
      const sortedDossiers = dossiersRes.data.sort(
        (a: DossierEstivageEte, b: DossierEstivageEte) =>
          new Date(b.dateCreation!).getTime() - new Date(a.dateCreation!).getTime()
      );
      setDossiers(sortedDossiers);

      // 7. Si on est en phase 2, vérifier le dossier sélectionné d'abord
      if (phaseActuelle === 2 || phaseActuelle === 3) {
        await verifierDossierSelectionne(sortedDossiers);
      }
    } catch (error) {
      console.error("Erreur lors du chargement"
        // , error
      );
      showAlertModal(
        "Erreur",
        "Impossible de charger les données. Veuillez réessayer.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Vérifier le dossier sélectionné pour la phase 2
  const verifierDossierSelectionne = async (dossiersList: DossierEstivageEte[]) => {
    const anneeCourante = new Date().getFullYear();

    // Chercher un dossier avec dernierStatut "SELECTIONNE"
    const dossierSelectionne = dossiersList.find(
      d => d.annee === anneeCourante && d.dernierStatut === "SELECTIONNE"
    );

    if (dossierSelectionne) {
      setDossierSelectionne(dossierSelectionne);

      // Chercher le choix avec statut "ATTRIBUE"
      const choixAttribue = dossierSelectionne.choix?.find(choix => choix.statut === 'ATTRIBUE');

      if (choixAttribue?.centre) {
        const centreOuLocation = choixAttribue.centre;
        setCentreAffecte(centreOuLocation);

        // Charger les appartements du centre/location
        await chargerAppartementsCentre(centreOuLocation.id!);
      } else {
        setCentreAffecte(null);
      }
    } else {
      setCentreAffecte(null);
    }
  };


  // Fonction dédiée pour charger les périodes
  const chargerPeriodes = async (typeLogement: string) => {
    try {
      const periodesRes = await PeriodeApi.getPeriodesEteByTypeLogement(
        new Date().getFullYear(),
        typeLogement
      );
      setPeriodes(periodesRes.data);
    } catch (error) {
      console.error("Erreur lors du chargement des périodes"
        // , error
      );
    }
  };

  useEffect(() => {
    if (phaseActuelle === 2 && centreAffecte) {
      chargerPeriodes(centreAffecte.typeLogement!);
    }
  }, [centreAffecte]);

  useEffect(() => {
    // Si on est en phase 2 et qu'on a des dossiers mais pas de centre affecté
    if (phaseActuelle === 2 && dossiers.length > 0 && !centreAffecte) {
      verifierDossierSelectionne(dossiers);
    }
  }, [phaseActuelle, dossiers]);

  const chargerAppartementsCentre = async (centreId: number) => {
    setLoadingAppartements(true);
    try {
      const response = await AppartementApi.getByCentreEstivage(centreId);
      setAppartements(response.data.filter((appart: Appartement) => appart.disponible));

      // Charger les réservations payées pour ce centre
      // await chargerReservationsPayees(centreId);
    } catch (error) {
      console.error("Erreur chargement appartements"
        // , error
      );
    } finally {
      setLoadingAppartements(false);
    }
  };

  // const chargerReservationsPayees = async (centreId: number) => {
  //   try {
  //     // Récupérer toutes les réservations PAYEES pour ce centre
  //     const response = await ReservationApi.getReservationsPayeesByCentre(centreId);
  //     setReservationsPayees(response.data);
  //   } catch (error) {
  //     console.error("Erreur chargement réservations payées"
  //       // , error
  //     );
  //   }
  // };
  // console.log("Réservations payées pour le centre " + centreAffecte?.nom + ":", reservationsPayees);

  // Vérifier si un appartement est disponible pour une période donnée
  const verifierDisponibilite = async (appartementId: number, periodeId: number): Promise<boolean> => {
    // Vérifier dans les réservations PAYEES
    try {
      const response = await ReservationApi.checkDisponibilite(appartementId, periodeId);
      return response.data;
    } catch (error) {
      console.error("Erreur vérification disponibilité"
        // , error
      );
      return false;
    }
  };

  /* ===================== VÉRIFICATION D'ÉLIGIBILITÉ ===================== */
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

    const anneeCourante = new Date().getFullYear();

    const demandeEnCours = dossiers.find(
      (d) => d.dernierStatut !== "PAYE" &&
        d.dernierStatut !== "ANNULE" &&
        d.dernierStatut !== "VIRE" &&
        d.dernierStatut !== "REJETE" &&
        d.dernierStatut !== "REJETE_ADHERENT" &&
        d.dernierStatut !== "REJETE_APRES_SELECTION" &&
        d.dernierStatut !== "REJETE_AVANT_SELECTION" &&
        d.dernierStatut !== "REJET_DEFINITIF" &&
        d.annee == anneeCourante
    );

    const dejaBeneficie = dossiers.find(
      (d) =>
        d.annee === anneeCourante &&
        (d.dernierStatut !== "ANNULE" &&
          d.dernierStatut !== "REJETE" &&
          d.dernierStatut !== "REJETE_ADHERENT" &&
          d.dernierStatut !== "REJET_DEFINITIF" &&
          d.dernierStatut !== "REJETE_APRES_SELECTION"
          && d.dernierStatut !== "REJETE_AVANT_SELECTION")
    );

    if (demandeEnCours) {
      return {
        eligible: false,
        titre: "Demande existante",
        message: `Vous avez déjà une demande en cours (N° ${demandeEnCours.numeroDossier}).`,
        type: "warning"
      };
    }

    if (dejaBeneficie) {
      return {
        eligible: false,
        titre: "Déjà bénéficié",
        message: `Vous avez déjà bénéficié de l'estivage cette année (${dejaBeneficie.annee}). Veuillez attendre la prochaine période d'estivage.`,
        type: "warning"
      };
    }

    return {
      eligible: true,
      titre: "Éligible",
      message: `✅ **VOUS ÊTES ÉLIGIBLE**
    
• Direction: ${adherent.direction || 'Non spécifiée'}
• Position: ${adherent.position?.position || 'Normale'}
• Situation financière: Aucun impayé

Vous pouvez procéder à votre demande d'estivage.`,
      type: "success"
    };
  };

  // Fonction pour afficher le tableau des périodes d'un centre
  const handleVoirPeriodes = async (centre: CentreEstivage) => {
    setSelectedCentre(centre);
    setShowPeriodesModal(true);

    if (centre?.id) {
      await chargerAppartementsCentre(centre.id);
    }
  };

  // Fonction pour gérer le clic sur un centre en phase 1
  const handleCentreClickPhase1 = async (centre: any) => {
    setSelectedCentre(centre);
    setShowCentreModal(true);

    if (centre?.id) {
      setLoadingAppartements(true);
      try {
        const response = await AppartementApi.getByCentreEstivage(centre.id);
        setAppartements(response.data);
      } catch (error) {
        console.error("Erreur lors du chargement des appartements"
          // , error
        );
        setAppartements([]);
      } finally {
        setLoadingAppartements(false);
      }
    }
  };

  // Fonction pour gérer le clic sur une location en phase 1
  const handleLocationClickPhase1 = async (location: any) => {
    setSelectedLocation(location);
    setShowLocationModal(true);

    if (location?.id) {
      setLoadingAppartements(true);
      try {
        const response = await AppartementApi.getByCentreEstivage(location.id);
        setAppartements(response.data);
      } catch (error) {
        console.error("Erreur lors du chargement des appartements"
          // , error
        );
        setAppartements([]);
      } finally {
        setLoadingAppartements(false);
      }
    }
  };

  const handleNouvelleDemande = async () => {
    setCheckingEligibilite(true);

    try {
      if (!adherent) {
        await chargerDonneesInitiales();
      }

      const verification = await verifierEligibilite();

      if (!verification.eligible) {
        showAlertModal(verification.titre, verification.message, verification.type);
        return;
      }

      if (!estivagePrestation?.id) {
        showAlertModal(
          "Erreur",
          "Impossible de créer une demande. Information de prestation manquante.",
          "error"
        );
        return;
      }

      navigate('/dossier-estivage/flow', {
        state: {
          prestationId: estivagePrestation.id,
          templateId: templateId,
          matricule: matricule
        }
      });

    } catch (error) {
      console.error("Erreur vérification éligibilité"
        // , error
      );
      if (error instanceof Error && error.message !== "Rotation triennale non respectée") {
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


  const handleScanDocuments = () => {
    if (!dossierEligiblePhase5) {
      showAlertModal(
        "Dossier non éligible",
        "Aucun dossier éligible trouvé pour la phase 5.",
        "error"
      );
      return;
    }
    navigate('/estivage/scan-documents', {
      state: {
        dossierId: dossierEligiblePhase5.id,
        prestationId: estivagePrestation?.id,
        templateId,
        matricule
      }
    });
  };

  // Fonction pour démarrer le flow de réservation (phase 2 uniquement)
  // const handleNouvelleReservation = async () => {
  //   if (phaseActuelle !== 2) {
  //     showAlertModal(
  //       "Phase incorrecte",
  //       "La réservation n'est possible qu'en phase 2.",
  //       "warning"
  //     );
  //     return;
  //   }

  //   if (!centreAffecte) {
  //     showAlertModal(
  //       "Centre non affecté",
  //       "Aucun centre ne vous a été affecté pour cette phase.",
  //       "error"
  //     );
  //     return;
  //   }

  //   if (!dossierSelectionne) {
  //     showAlertModal(
  //       "Dossier non trouvé",
  //       "Aucun dossier sélectionné trouvé.",
  //       "error"
  //     );
  //     return;
  //   }

  //   setCheckingEligibilite(true);

  //   try {
  //     if (!adherent) {
  //       await chargerDonneesInitiales();
  //     }

  //     if (!estivagePrestation?.id) {
  //       showAlertModal(
  //         "Erreur",
  //         "Impossible de créer une réservation. Information de prestation manquante.",
  //         "error"
  //       );
  //       return;
  //     }

  //     navigate('/estivage/reservation-flow', {
  //       state: {
  //         dossierId: dossierSelectionne.id,
  //         prestationId: estivagePrestation.id,
  //         templateId: templateId,
  //         matricule: matricule,
  //         centreAffecteId: centreAffecte.id,
  //         periodes: periodes
  //       }
  //     });

  //   } catch (error) {
  //     console.error("Erreur vérification éligibilité:", error);
  //     showAlertModal(
  //       "Erreur",
  //       "Une erreur est survenue lors de la vérification de votre éligibilité.",
  //       "error"
  //     );
  //   } finally {
  //     setCheckingEligibilite(false);
  //   }
  // };
  const handleNouvelleReservation = async () => {
    if (phaseActuelle !== 2) {
      showAlertModal("Phase incorrecte", "La réservation n'est possible qu'en phase 2.", "warning");
      return;
    }
    if (!centreAffecte) {
      showAlertModal("Centre non affecté", "Aucun centre ne vous a été affecté pour cette phase.", "error");
      return;
    }
    if (!dossierSelectionne) {
      showAlertModal("Dossier non trouvé", "Aucun dossier sélectionné trouvé.", "error");
      return;
    }

    setCheckingEligibilite(true);

    try {
      if (!adherent) {
        await chargerDonneesInitiales();
      }

      if (!estivagePrestation?.id) {
        showAlertModal("Erreur", "Impossible de créer une réservation. Information de prestation manquante.", "error");
        return;
      }

      // ✅ Vérification réservation existante
      const response = await ReservationApi.getReservationsByDossier(dossierSelectionne?.id!);
      const reservationsExistantes = response?.data;
      // ou selon ton service : getByMatriculeAndPrestation(matricule, estivagePrestation.id)

      const reservationActive = reservationsExistantes?.find((r: any) =>
        ['PAYEE', 'EN_COURS', 'CONFIRMEE', 'EN_ATTENTE_PAIEMENT'].includes(r.statut)
      );

      if (reservationActive) {
        showAlertModal(
          "Réservation existante",
          `Vous avez déjà une réservation ${reservationActive.statut === 'PAYEE' ? 'payée' : 'en cours'
          }. Vous ne pouvez pas créer une nouvelle réservation.`,
          "warning"
        );
        return;
      }

      navigate('/estivage/reservation-flow', {
        state: {
          dossierId: dossierSelectionne.id,
          prestationId: estivagePrestation.id,
          templateId: templateId,
          matricule: matricule,
          centreAffecteId: centreAffecte.id,
          periodes: periodes
        }
      });

    } catch (error) {
      console.error("Erreur vérification éligibilité"
        // , error
      );
      showAlertModal("Erreur", "Une erreur est survenue lors de la vérification de votre éligibilité.", "error");
    } finally {
      setCheckingEligibilite(false);
    }
  };

  const handleVoirDossier = (dossierId: number) => {
    navigate(`/dossier-estivage/details`, { state: { dossierId, templateId: templateId, prestationId: estivagePrestation?.id } });
  };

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

  const handleEspacePersonnelClick = () => {
    navigate("/espace-personnel", { state: { matricule } });
  };

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const handleProfileClick = () => {
    navigate("/profile", { state: { matricule } });
    setIsDropdownOpen(false);
  };

  const handleLogout = async () => {
    await logout();

  };

  // Fonctions pour fermer les modaux
  const handleCloseCentreModal = () => {
    setSelectedCentre(null);
    setShowCentreModal(false);
  };

  const handleCloseLocationModal = () => {
    setSelectedLocation(null);
    setShowLocationModal(false);
  };

  const handleClosePeriodesModal = () => {
    setSelectedCentre(null);
    setShowPeriodesModal(false);
  };
  const handleReserverAppartement = (appartement: Appartement, periode: Periode) => {
    // Fermer le modal des disponibilités
    handleClosePeriodesModal();


    // Naviguer vers le flux de réservation simplifié
    navigate('/estivage/reservation-flow-simplified', {
      state: {
        // Données pré-sélectionnées
        centreAffecteId: selectedCentre?.id,
        appartementChoisi: appartement,
        periodeChoisie: periode,
        nbPersonnes: appartement.nbPlaces,

        // Pour éviter les premières étapes
        skipStep1: true,
        skipStep2: true,
        currentStep: 3,

        // Autres données nécessaires
        matricule: matricule,
        templateId: templateId,
        dossierId: dossierSelectionne?.id
      }
    });
  };

  // Obtenir le libellé de la phase
  const getPhaseLibelle = (): string => {
    const phase = phases.find(p => p.code === `PHASE${phaseActuelle}`);
    if (phase) {
      return phase.nom;
    }
    switch (phaseActuelle) {
      case 1: return "Création des demandes et choix des options";
      case 2: return "Choix des appartements et périodes";
      case 3: return "Réservation et paiement";
      case 4: return "Réservation et paiement";
      case 5: return "Scan des documents de facturation et paiement";
      default: return "L'étape suivante de la prestation Estivage Été 2026 n'est pas encore disponible.";
    }
  };

  const dossierEnCours = dossiers.some(
    (d) => !d.dernierStatut?.toUpperCase().includes("REJET")
  );

  // Obtenir les dates de la phase
  const getPhaseDates = (): string => {
    const phase = phases.find(p => p.code === `PHASE${phaseActuelle}`);
    if (phase) {
      const dateDebut = new Date(phase.dateDebut).toLocaleDateString('fr-FR');
      const dateFin = new Date(phase.dateFin).toLocaleDateString('fr-FR');
      return `du ${dateDebut} au ${dateFin}`;
    }
    return "";
  };
  const handleReservationPhase3 = async () => {
    if (!centreSelectionnePhase3) {
      showAlertModal(
        "Centre non sélectionné",
        "Veuillez sélectionner un centre ou une location avant de continuer.",
        "warning"
      );
      return;
    }

    if (!dossierEligiblePhase3) {
      showAlertModal("Dossier non trouvé", "Aucun dossier éligible trouvé.", "error");
      return;
    }

    setCheckingEligibilite(true);
    try {
      // Vérifier réservation existante
      const response = await ReservationApi.getReservationsByDossier(dossierEligiblePhase3.id!);
      const reservationActive = response?.data?.find((r: any) =>
        ['PAYEE', 'EN_COURS', 'CONFIRMEE', 'EN_ATTENTE_PAIEMENT'].includes(r.statut)
      );

      if (reservationActive) {
        showAlertModal(
          "Réservation existante",
          `Vous avez déjà une réservation ${reservationActive.statut === 'PAYEE' ? 'payée' : 'en cours'}.`,
          "warning"
        );
        return;
      }

      // Charger les périodes du centre sélectionné
      const periodesRes = await PeriodeApi.getPeriodesEteByTypeLogement(
        new Date().getFullYear(),
        centreSelectionnePhase3.typeLogement!
      );

      navigate('/estivage/reservation-flow', {
        state: {
          dossierId: dossierEligiblePhase3.id,
          prestationId: estivagePrestation?.id,
          templateId,
          matricule,
          centreAffecteId: centreSelectionnePhase3.id,
          periodes: periodesRes.data
        }
      });
    } catch (error) {
      console.error("Erreur réservation phase 3");
      showAlertModal("Erreur", "Une erreur est survenue.", "error");
    } finally {
      setCheckingEligibilite(false);
    }
  };

  // Ajouter cette fonction après chargerReservationsPayees
  const chargerCentresDisponiblesPhase3 = async () => {
    setLoadingCentresPhase3(true);
    try {
      const anneeCourante = new Date().getFullYear();

      // Trouver le dossier SELECTIONNE avec un choix ATTRIBUE vers un centre (pas facture)
      const dossierEligible = dossiers.find(d =>
        d.annee === anneeCourante &&
        d.dernierStatut === "SELECTIONNE" &&
        d.choix?.some(c => c.statut === "ATTRIBUE" && c.centre && !c.facture)
      );

      setDossierEligiblePhase3(dossierEligible || null);



      if (!dossierEligible) {
        setCentresDisponiblesPhase3([]);
        return;
      }

      // Récupérer tous les centres disponibles
      const centresRes = await CentreEstivageApi.getDisponibles();
      const tousLesCentres: CentreEstivage[] = centresRes.data;

      // Vérifier lesquels ont des appartements disponibles dans leurs périodes
      const centresAvecDispo: CentreEstivage[] = [];

      for (const centre of tousLesCentres) {
        if (!centre.id) continue;

        const appRes = await AppartementApi.getByCentreEstivage(centre.id);
        const appartementsDispo = appRes.data.filter((a: Appartement) => a.disponible);

        if (appartementsDispo.length === 0) continue;

        // Vérifier les périodes correspondantes
        const periodesRes = await PeriodeApi.getPeriodesEteByTypeLogement(
          new Date().getFullYear(),
          centre.typeLogement!
        );
        const periodesCentre: Periode[] = periodesRes.data;

        if (periodesCentre.length === 0) continue;

        // Vérifier si au moins un appartement a une période disponible
        let aUneDispo = false;
        for (const appart of appartementsDispo) {
          for (const periode of periodesCentre) {
            const dispo = await verifierDisponibilite(appart.id!, periode.id!);
            if (dispo) {
              aUneDispo = true;
              break;
            }
          }
          if (aUneDispo) break;
        }

        if (aUneDispo) {
          centresAvecDispo.push(centre);
        }
      }

      // setCentresDisponiblesPhase3(centresAvecDispo);
      setCentresDisponiblesPhase3(tousLesCentres);
    } catch (error) {
      console.error("Erreur chargement centres phase 3");
    } finally {
      setLoadingCentresPhase3(false);
    }
  };

  const chargerCentresDisponiblesPhase4 = async () => {
    setLoadingCentresPhase4(true);
    try {
      const anneeCourante = new Date().getFullYear();

      // Éligible : accepté en phase 3 (SELECTIONNE + choix ATTRIBUE centre, sans facture)
      // OU rejeté après sélection
      const dossierEligible = dossiers.find(d =>
        d.annee === anneeCourante &&
        (
          (d.dernierStatut === "SELECTIONNE" &&
            d.choix?.some(c => c.statut === "ATTRIBUE" && c.centre && !c.facture)) ||
          d.dernierStatut === "REJETE_APRES_SELECTION"
        )
      );

      setDossierEligiblePhase4(dossierEligible || null);

      if (!dossierEligible) {
        setCentresDisponiblesPhase4([]);
        return;
      }

      const centresRes = await CentreEstivageApi.getDisponibles();
      setCentresDisponiblesPhase4(centresRes.data);
    } catch (error) {
      console.error("Erreur chargement centres phase 4");
    } finally {
      setLoadingCentresPhase4(false);
    }
  };

  const handleReservationPhase4 = async () => {
    if (!centreSelectionnePhase4) {
      showAlertModal(
        "Centre non sélectionné",
        "Veuillez sélectionner un centre ou une location avant de continuer.",
        "warning"
      );
      return;
    }

    if (!dossierEligiblePhase4) {
      showAlertModal("Dossier non trouvé", "Aucun dossier éligible trouvé.", "error");
      return;
    }

    setCheckingEligibilite(true);
    try {
      // Vérification réservation en cours ou payée (même garde-fou que phase 3)
      const response = await ReservationApi.getReservationsByDossier(dossierEligiblePhase4.id!);
      const reservationActive = response?.data?.find((r: any) =>
        ['PAYEE', 'EN_COURS', 'CONFIRMEE', 'EN_ATTENTE_PAIEMENT'].includes(r.statut)
      );

      if (reservationActive) {
        showAlertModal(
          "Réservation existante",
          `Vous avez déjà une réservation ${reservationActive.statut === 'PAYEE' ? 'payée' : 'en cours'}.`,
          "warning"
        );
        return;
      }

      const periodesRes = await PeriodeApi.getPeriodesEteByTypeLogement(
        new Date().getFullYear(),
        centreSelectionnePhase4.typeLogement!
      );

      navigate('/estivage/reservation-flow', {
        state: {
          dossierId: dossierEligiblePhase4.id,
          prestationId: estivagePrestation?.id,
          templateId,
          matricule,
          centreAffecteId: centreSelectionnePhase4.id,
          periodes: periodesRes.data
        }
      });
    } catch (error) {
      console.error("Erreur réservation phase 4");
      showAlertModal("Erreur", "Une erreur est survenue.", "error");
    } finally {
      setCheckingEligibilite(false);
    }
  };
  const chargerDATAPhase5 = async () => {
  try {
    const anneeCourante = new Date().getFullYear();
    const now = new Date();

    // Récupérer la phase 5 pour connaître sa date de fin
    const phase5 = phases.find(p => p.code === "PHASE5");
    const phase5DateFin = phase5?.dateFin ? new Date(phase5.dateFin) : null;
    const phase5Terminee = phase5DateFin ? now > phase5DateFin : false;

    const dossierEligible = dossiers.find(d => {
      if (d.annee !== anneeCourante) return false;

      const choixValide = d.choix?.some(
        c => c.statut === "ATTRIBUE" && !c.centre && c.facture && c.facture.typeFacture === "Remboursement avec facture"
      );
      if (!choixValide) return false;

      // REJET_POUR_RESCAN : toujours autorisé à scanner, même après la date de fin de phase
      if (d.dernierStatut === "REJET_POUR_RESCAN") {
        return true;
      }

      // SELECTIONNE : autorisé uniquement tant que la phase 5 n'est pas terminée
      if (d.dernierStatut === "SELECTIONNE") {
        return !phase5Terminee;
      }

      return false;
    });

    setDossierEligiblePhase5(dossierEligible || null);
  } catch (error) {
    console.error('Erreur chargement centres phase 5', error);
    showAlertModal('Erreur', 'Une erreur est survenue lors du chargement des centres.', 'error');
  } finally {
    // if any loading state to reset, do here
  }
};

  // Ajouter ce useEffect après les useEffects existants
  useEffect(() => {
    if (phaseActuelle === 3 && dossiers.length > 0) {
      chargerCentresDisponiblesPhase3();
    }
  }, [phaseActuelle, dossiers]);

  useEffect(() => {
    if (phaseActuelle === 4 && dossiers.length > 0) {
      chargerCentresDisponiblesPhase4();
    }
  }, [phaseActuelle, dossiers]);

  useEffect(() => {
    if (phaseActuelle === 5 && dossiers.length > 0) {
      chargerDATAPhase5();
    }
  }, [phaseActuelle, dossiers]);
  // Composant pour le tableau des périodes
  const PeriodesTableau = ({ appartements, onReserver }: { appartements: Appartement[], onReserver: (appartement: Appartement, periode: Periode) => void }) => {
    const [disponibilites, setDisponibilites] = useState<Record<string, boolean | null>>({});

    const formatDate = (dateStr: Date) => {
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    };

    useEffect(() => {
      const initialDisponibilites: Record<string, boolean | null> = {};

      appartements.forEach((appartement) => {
        periodes.forEach((periode) => {
          const key = `${appartement.id}-${periode.id}`;
          initialDisponibilites[key] = appartement.disponible ? null : false;
        });
      });

      setDisponibilites(initialDisponibilites);

      const fetchDisponibilites = async () => {
        const results: Record<string, boolean | null> = { ...initialDisponibilites };

        for (const appartement of appartements) {
          if (!appartement.disponible) {
            continue;
          }

          for (const periode of periodes) {
            const key = `${appartement.id}-${periode.id}`;
            try {
              results[key] = await verifierDisponibilite(appartement.id!, periode.id!);
            } catch (error) {
              console.error("Erreur vérification disponibilité"
                // , error
              );
              results[key] = false;
            }
          }
        }

        setDisponibilites(results);
      };

      if (appartements.length > 0 && periodes.length > 0) {
        fetchDisponibilites();
      }
    }, [appartements, periodes]);

    const getDisponibiliteColor = (appartement: Appartement, periodeId: number) => {
      if (!appartement.disponible) return "#f5f5f5";
      const key = `${appartement.id}-${periodeId}`;
      const estDisponible = disponibilites[key];
      if (estDisponible === null || estDisponible === undefined) return "#f5f5f5";
      return estDisponible ? "#d4edda" : "#f8d7da";
    };

    const getDisponibiliteText = (appartement: Appartement, periodeId: number) => {
      if (!appartement.disponible) return "Indisponible";
      const key = `${appartement.id}-${periodeId}`;
      const estDisponible = disponibilites[key];
      if (estDisponible === null || estDisponible === undefined) return "Chargement...";
      return estDisponible ? "Disponible" : "Indisponible";
    };

    const isDisponible = (appartement: Appartement, periodeId: number): boolean => {
      if (!appartement.disponible) return false;
      const key = `${appartement.id}-${periodeId}`;
      return disponibilites[key] === true;
    };

    return (
      <div className="periodes-tableau-container">
        <table className="periodes-tableau">
          <thead>
            <tr>
              <th className="appartement-col">Appartement</th>
              {periodes.map(periode => (
                <th key={periode.id} className="periode-col">
                  <div className="periode-header">
                    <span className="periode-libelle me-1"> {formatDate(periode?.dateEntree!)} - {formatDate(periode?.dateDepart!)}
                    </span>
                    <span className="periode-dates">
                      {periode.libelle}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {appartements.map((appart: Appartement) => (
              <tr key={appart.id} className="tableau-row">
                <td className="appartement-info">
                  <div className="appartement-nom">{appart.numeroAppartement}</div>
                  <div className="d-flex flex-row">
                    <div className="appartement-capacite me-2">{appart.nbPlaces} pers.</div>
                    <div className="appartement-prix">{appart.prixHauteSaison} Dhs</div>
                  </div>
                </td>
                {periodes.map(periode => {
                  const bgColor = getDisponibiliteColor(appart, periode?.id!);
                  const disponible = isDisponible(appart, periode?.id!);
                  const disponibilite = getDisponibiliteText(appart, periode?.id!);

                  return (
                    <td
                      key={periode.id}
                      className="disponibilite-cell"
                      style={{ backgroundColor: bgColor }}
                    >
                      {disponible ? (
                        <div className="d-flex flex-column align-items-center">
                          <span className="disponibilite-indicator mb-2">{disponibilite}</span>
                          <button
                            className="btn btn-sm reserve-btn"
                            onClick={() => onReserver(appart, periode)}
                          // style={{
                          //   fontSize: '0.75rem',
                          //   padding: '4px 8px',
                          //   borderRadius: '4px',
                          //   color: 'white',
                          //   backgroundColor: '#6c757d important!'
                          // }}
                          >
                            Réserver
                          </button>
                        </div>
                      ) : (
                        <span className="disponibilite-indicator">{disponibilite}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="legende-couleurs">
          <div className="legende-item">
            <span className="couleur-vert"></span>
            <span>Disponible</span>
          </div>
          <div className="legende-item">
            <span className="couleur-rouge"></span>
            <span>Non disponible</span>
          </div>
        </div>
      </div>
    );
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

  return (
    <div className="estivage-details">
      {/* User Info Bar */}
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
            <h1>Estivage Été {new Date().getFullYear()} - {estivagePrestation?.phase?.nom}</h1>
          </div>
          <button
            className="btn btn-sm back-button"
            onClick={() => navigate("/espace-personnel", { state: { matricule } })}
          >
            <BiArrowBack /> Retour
          </button>
        </div>
      </div>

      {/* Bannière de phase */}
      <div className="phase-banner">
        <div className="container">
          <div className={`alert ${phaseActuelle === 1 || phaseActuelle === 3 || phaseActuelle === 4 ? 'alert-info' : phaseActuelle === 2 ? 'alert-success' : 'alert-info'} d-flex justify-content-between align-items-center`}>
            <div>
              <i className={`bi ${phaseActuelle === 1 || phaseActuelle === 3 || phaseActuelle === 4 ? 'bi-info-circle-fill' : phaseActuelle === 2 ? 'bi-check-circle-fill' : 'bi-clock-fill'} me-2`}></i>
              <strong>{getPhaseLibelle()} {phaseActuelle !== null ? ':' : ''}</strong>
              {phaseActive && (
                <span className="ms-2 small">
                  ({getPhaseDates()})
                </span>
              )}
            </div>
            {phaseActuelle === 2 && centreAffecte && (
              <div className="d-flex align-items-center gap-3">
                <span className="badge bg-white  centre-affecte-badge" style={{ color: '#d9206f', fontSize: '0.875rem' }}>
                  {/* <i className="bi bi-check-circle-fill me-1"></i> */}
                  {centreAffecte.typeLogement === "Centre estivage" ? 'Centre affecté' : 'Location affectée'} : {centreAffecte.nom}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section principale */}
      <div className="section-top">
        <div className="container">
          <div className="d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center gap-4">
              {phaseActuelle === 1 && !dossierEnCours ? (
                <h3>Informations générales</h3>) :
                phaseActuelle === 2 && centreAffecte ? (
                  <h3>Réservation et paiement</h3>
                ) :
                  phaseActuelle === 3 && dossierEligiblePhase3 ? (
                    <h3>Réservation et paiement</h3>
                  ) : phaseActuelle === 4 && dossierEligiblePhase4 ? (
                    <h3>Réservation et paiement</h3>
                  ) :
                    phaseActuelle === 5 && dossierEligiblePhase5 ? (
                      <h3>Scan des documents</h3>
                    ) : (
                      <></>
                    )
              }
            </div>
            <div className="text-center">
              {phaseActuelle === 2 && centreAffecte ? (
                <button
                  className="nouvelle-demande-btn"
                  onClick={handleNouvelleReservation}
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
              ) : phaseActuelle === 1 && !dossierEnCours ? (
                <button
                  className="nouvelle-demande-btn"
                  onClick={handleNouvelleDemande}
                  disabled={checkingEligibilite}
                >
                  {checkingEligibilite ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Vérification...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-plus-circle"></i> Faire une demande d'estivage
                    </>
                  )}
                </button>
              ) : phaseActuelle === 5 && dossierEligiblePhase5 ? (
                <button
                  className="nouvelle-demande-btn"
                  onClick={handleScanDocuments}
                  disabled={!dossierEligiblePhase5}
                >
                  <>
                    <i className="bi bi-plus-circle"></i> Commencer le scan des documents
                  </>

                </button>
              ) : (
                <div className="">
                  {/* Phase 3 : Réservations disponibles pour tous les centres */}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contenu principal conditionnel selon la phase */}
      {(phaseActuelle === 1 && !dossierEnCours) && (
        // PHASE 1 : Afficher tous les centres et locations
        <div className="estivage-content-three-columns container">
          {/* COLONNE 1 : Centres */}
          <div className="column centres-column">
            <div className="column-header">
              <h2>
                <i className="bi bi-building me-2"></i>
                Centres d'estivage
              </h2>
              <span className="column-count">{centres.length}</span>
            </div>

            {centres.length === 0 ? (
              <div className="no-data">
                <i className="bi bi-building" style={{ fontSize: "3rem", color: "#6c757d" }}></i>
                <p className="mt-3">Aucun centre disponible</p>
              </div>
            ) : (
              <div className="locations-list">
                {centres.map((c) => (
                  <div
                    key={c.id}
                    className="location-card"
                    onClick={() => handleCentreClickPhase1(c)}
                  >
                    <div className="location-card-header">
                      <h3 className="location-card-title" title={c.nom}>
                        {c.nom}
                      </h3>
                      <span className="availability-badge available">
                        Détails
                      </span>
                    </div>
                    <div className="location-card-body">
                      <p className="location-location">
                        <i className="bi bi-geo-alt"></i> {c.ville}, {c.region}
                      </p>
                      <div className="location-features">
                        <div className="feature-item">
                          <i className="bi bi-house"></i>
                          <span>{c.typeLogement || "Type non spécifié"}</span>
                        </div>
                        <div className="feature-item">
                          <i className="bi bi-people"></i>
                          <span> 7 Périodes dispo.</span>
                        </div>
                        <div className="feature-item">
                          <i className="bi bi-building"></i>
                          <span>{c.nombreAppartements || 0} app.</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* COLONNE 2 : Locations */}
          <div className="column locations-column">
            <div className="column-header">
              <h2>
                <i className="bi bi-house-door me-2"></i>
                Locations
              </h2>
              <span className="column-count">{locations.length}</span>
            </div>

            {locations.length === 0 ? (
              <div className="no-data">
                <i className="bi bi-house-door" style={{ fontSize: "3rem", color: "#6c757d" }}></i>
                <p className="mt-3">Aucune location disponible</p>
              </div>
            ) : (
              <div className="locations-list">
                {locations.map((location) => (
                  <div
                    key={location.id}
                    className="location-card"
                    onClick={() => handleLocationClickPhase1(location)}
                  >
                    <div className="location-card-header">
                      <h3 className="location-card-title" title={location.nom}>
                        {location.nom}
                      </h3>
                      <span className="availability-badge available">
                        Détails
                      </span>
                    </div>
                    <div className="location-card-body">
                      <p className="location-location">
                        <i className="bi bi-geo-alt"></i> {location.ville}, {location.region}
                      </p>
                      <div className="location-features">
                        <div className="feature-item">
                          <i className="bi bi-house"></i>
                          <span>{location.typeLogement || "Type non spécifié"}</span>
                        </div>
                        <div className="feature-item">
                          <i className="bi bi-people"></i>
                          <span> 7 Périodes dispo.</span>
                        </div>
                        <div className="feature-item">
                          <i className="bi bi-building"></i>
                          <span>{location.nombreAppartements || 0} app.</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* COLONNE 3 : Remboursements */}
          <div className="column right-column">
            <div className="remboursements-section">
              <div className="column-header">
                <h2>
                  <i className="bi bi-cash-coin me-2"></i>
                  Allocations & Remboursements de facture
                </h2>
                <span className="column-count">{factures.length}</span>
              </div>

              {factures.length === 0 ? (
                <div className="no-data small">
                  <i className="bi bi-cash-coin" style={{ fontSize: "2rem", color: "#6c757d" }}></i>
                  <p className="mt-2">Aucun remboursement</p>
                </div>
              ) : (
                <div className="remboursements-list">
                  {factures.map((facture) => (
                    <div key={facture.id} className="remboursement-card">
                      <div className="remboursement-card-header">
                        <h3 className="remboursement-card-title">
                          {facture.typeFacture}
                        </h3>
                      </div>
                      <div className="remboursement-card-body">
                        <div className="remboursement-amount">
                          <span className="amount">{facture.montant} Dhs</span>
                        </div>
                        <div className="remboursement-details">
                          <div className="detail-item">
                            <span className="detail-label">Type:</span>
                            <span className="detail-value">{facture.typeFacture || "Non spécifié"}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {phaseActuelle === 2 && centreAffecte && (
        // PHASE 2 : Afficher uniquement le centre/location affecté
        <div className="container">
          <div className="centre-affecte-card-simple">
            <div className="centre-affecte-header-simple">
              <h3>
                <i className="bi bi-building"></i>
                {centreAffecte.typeLogement === "Centre estivage" ? 'Votre centre affecté' : 'Votre location affectée'}
              </h3>
            </div>

            <div className="centre-affecte-body-simple">
              <div className="centre-info-simple">
                <h4>{centreAffecte.nom}</h4>
                <p>
                  <i className="bi bi-geo-alt"></i>
                  {centreAffecte.ville}, {centreAffecte.region}
                </p>

                {centreAffecte.serviceNettoyage && centreAffecte.montantNettoyage! > 0 && (
                  <div className="centre-service-simple">
                    <i className="bi bi-check-circle-fill text-success"></i>
                    Service de nettoyage disponible ({centreAffecte.montantNettoyage} Dhs)
                  </div>
                )}
              </div>

              <div className="text-end">
                <button
                  className="btn-disponibilites-simple"
                  onClick={() => centreAffecte && handleVoirPeriodes(centreAffecte)}
                >
                  <i className="bi bi-calendar-week me-2"></i>
                  Voir les disponibilités
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {phaseActuelle === 3 && (
        <div className="phase-3-content container">
          {!dossierEligiblePhase3 && !loadingCentresPhase3 ? (
            // Adhérent non éligible : dossier non sélectionné ou choix = facture
            <></>
          ) : (
            <div className="centre-affecte-card-simple mt-4">
              <div className="centre-affecte-body-simple p-4">
                {loadingCentresPhase3 ? (
                  <div className="text-center p-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Chargement des centres...</span>
                    </div>
                    <p className="mt-2 text-muted">Recherche des disponibilités...</p>
                  </div>
                ) : centresDisponiblesPhase3.length === 0 ? (
                  <div className="no-data text-center p-4">
                    <i className="bi bi-building-slash" style={{ fontSize: "2.5rem", color: "#6c757d" }}></i>
                    <p className="mt-3">Aucun centre ou location n'a de disponibilités pour le moment.</p>
                  </div>
                ) : (
                  <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4">
                    <label className="fw-semibold text-nowrap mb-0">
                      {/* <i className="bi bi-building me-2"></i> */}
                      Choisissez un centre ou une location :
                    </label>

                    <select
                      className="form-select"
                      style={{ maxWidth: "380px" }}
                      value={centreSelectionnePhase3?.id ?? ""}
                      onChange={(e) => {
                        const selected = centresDisponiblesPhase3.find(
                          c => c.id === Number(e.target.value)
                        ) || null;
                        setCentreSelectionnePhase3(selected);
                      }}
                    >
                      <option value="">-- Sélectionner --</option>
                      {centresDisponiblesPhase3.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.nom} — {c.ville}
                        </option>
                      ))}
                    </select>

                    <button
                      className="nouvelle-demande-btn text-nowrap"
                      onClick={handleReservationPhase3}
                      disabled={checkingEligibilite}
                    >
                      {checkingEligibilite ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2"></span>
                          Vérification...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-plus-circle me-1"></i>
                          Faire une réservation
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {phaseActuelle === 4 && (
        <div className="phase-4-content container">
          {!dossierEligiblePhase4 && !loadingCentresPhase4 ? (
            <></>
          ) : (
            <div className="centre-affecte-card-simple mt-4">
              <div className="centre-affecte-body-simple p-4">
                {loadingCentresPhase4 ? (
                  <div className="text-center p-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Chargement des centres...</span>
                    </div>
                    <p className="mt-2 text-muted">Recherche des disponibilités...</p>
                  </div>
                ) : centresDisponiblesPhase4.length === 0 ? (
                  <div className="no-data text-center p-4">
                    <i className="bi bi-building-slash" style={{ fontSize: "2.5rem", color: "#6c757d" }}></i>
                    <p className="mt-3">Aucun centre ou location n'a de disponibilités pour le moment.</p>
                  </div>
                ) : (
                  <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4">
                    <label className="fw-semibold text-nowrap mb-0">
                      Choisissez un centre ou une location :
                    </label>

                    <select
                      className="form-select"
                      style={{ maxWidth: "380px" }}
                      value={centreSelectionnePhase4?.id ?? ""}
                      onChange={(e) => {
                        const selected = centresDisponiblesPhase4.find(
                          c => c.id === Number(e.target.value)
                        ) || null;
                        setCentreSelectionnePhase4(selected);
                      }}
                    >
                      <option value="">-- Sélectionner --</option>
                      {centresDisponiblesPhase4.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.nom} — {c.ville}
                        </option>
                      ))}
                    </select>

                    <button
                      className="nouvelle-demande-btn text-nowrap"
                      onClick={handleReservationPhase4}
                      disabled={checkingEligibilite}
                    >
                      {checkingEligibilite ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2"></span>
                          Vérification...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-plus-circle me-1"></i>
                          Faire une réservation
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}


      {/* SECTION 2 : MES DEMANDES */}
      <div className="section-bottom container mt-6">
        <div className="section-header">
          <h2>Mes demandes d'estivage</h2>
          <span className="demande-count">
            {dossiers.length} demande{dossiers.length !== 1 ? "s" : ""}
          </span>
        </div>

        {dossiers.length === 0 ? (
          <div className="no-demandes">
            <i className="bi bi-inbox" style={{ fontSize: "3rem", color: "#6c757d" }}></i>
            <p>Vous n'avez encore fait aucune demande  d'estivage</p>
          </div>
        ) : (
          <div className="demandes-container">
            <table className="demandes-table" id="table">
              <thead>
                <tr>
                  <th>N° Dossier</th>
                  <th>Date création</th>
                  <th>Année</th>
                  <th>Statut</th>
                  <th>Choix affecté</th>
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
                      case "REJET_DEFINITIF": return "status-refuse";
                      case "REJETE_ADHERENT": return "status-refuse";
                      case "REJETE": return "status-refuse";
                      case "REJETE_AVANT_SELECTION": return "status-refuse";
                      case "REJET_AVEC_BENEFICE": return "status-refuse";
                      case "REJET_SANS_BENEFICE": return "status-refuse";
                      case "VIRE": return "status-valide";
                      case "VALIDE": return "status-valide";
                      case "PAYE": return "status-valide";
                      case "DOCS_ENVOYES": return "status-valide";
                      case "RESCAN": return "status-valide";
                      case "REJET_POUR_RESCAN": return "status-refuse";
                      default: return "status-termine";
                    }
                  };

                  const getStatusText = () => {
                    switch (dossier.dernierStatut) {
                      case "SELECTIONNE": return "Sélectionné";
                      case "ENVOYE": return "Envoyé";
                      case "VALIDE": return "Traitement en cours";
                      case "VISE": return "Traitement en cours";
                      case "REJETE_AVANT_SELECTION": return "Rejeté";
                      case "REJET_DEFINITIF": return "Rejeté définitivement";
                      case "REJETE": return "Rejeté";
                      case "REJETE_APRES_SELECTION": return "Rejeté";
                      case "REJETE_ADHERENT": return "Rejeté";
                      case "REJET_AVEC_BENEFICE": return "Rejeté";
                      case "REJET_SANS_BENEFICE": return "Rejeté";
                      case "VIRE": return "Viré";
                      case "PAYE": return "Payé";
                      case "DOCS_ENVOYES": return "Documents envoyés";
                      case "RESCAN" : return "Documents rescannés";
                      case "REJET_POUR_RESCAN": return "Rejeté pour rescan";
                      default: return dossier.dernierStatut || "Inconnu";
                    }
                  };

                  const choixAttribue = dossier.choix?.find(choix => choix.statut === 'ATTRIBUE');
                  const centreOuLocation = choixAttribue?.centre;
                  const facture = choixAttribue?.facture;
                  const nomAffecte = centreOuLocation ? centreOuLocation.nom : facture ? `${facture?.typeFacture}` : '-';

                  return (
                    <tr key={dossier.id}>
                      <td className="dossier-numero">{dossier.numeroDossier}</td>
                      <td className="dossier-date">
                        {dossier.dateCreation
                          ? new Date(dossier.dateCreation).toLocaleDateString("fr-FR")
                          : "N/A"}
                      </td>
                      <td className="dossier-annee">{dossier.annee}</td>
                      <td className="dossier-statut">
                        <span className={`status-badge ${getStatusClass()}`}>
                          {getStatusText()}
                        </span>
                      </td>
                      <td>
                        <div className="demande-centre-info">
                          <div className="demande-centre-nom">
                            {nomAffecte}
                          </div>
                          {choixAttribue?.periode && (
                            <small className="text-muted d-block demande-periode">
                              {choixAttribue.periode.libelle}
                            </small>
                          )}
                        </div>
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

      {/* MODAL pour le tableau des périodes (phase 2) */}
      <Modal
        show={showPeriodesModal}
        onHide={handleClosePeriodesModal}
        size="xl"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            Disponibilités - {selectedCentre?.nom}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedCentre && (
            <div className="periodes-modal-content">
              <div className="modal-header-section mb-4">
                <h4>{selectedCentre.nom} - {selectedCentre.ville}</h4>
                <button
                  className="btn btn-sm reserve-btn"
                  onClick={() => chargerAppartementsCentre(selectedCentre?.id!)}
                >
                  <i className="bi bi-arrow-repeat me-2"></i>
                  Actualiser
                </button>
              </div>

              {loadingAppartements ? (
                <div className="text-center p-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Chargement...</span>
                  </div>
                </div>
              ) : (
                <PeriodesTableau
                  appartements={appartements}
                  onReserver={handleReserverAppartement}
                />)}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button className="btn btn-secondary" onClick={handleClosePeriodesModal}>
            Fermer
          </button>
        </Modal.Footer>
      </Modal>

      {/* MODAL pour les détails du centre (phase 1) */}
      <Modal
        show={showCentreModal}
        onHide={handleCloseCentreModal}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
        </Modal.Header>
        <Modal.Body>
          {selectedCentre && (
            <div className="centre-modal-content">
              <div className="modal-header-section">
                <h3>{selectedCentre.nom}</h3>
                {/* <span className={`availability-badge large ${selectedCentre.disponible ? "available" : "unavailable"}`}>
                  {selectedCentre.disponible ? "Disponible" : "Indisponible"}
                </span> */}
              </div>

              <div className="modal-grid">
                <div className="modal-section">
                  <h4 className="m-8">
                    <i className="bi bi-info-circle"></i>
                    Informations générales
                  </h4>
                  <div className="info-grid">
                    <div className="info-item">
                      <span className="info-label">Ville:</span>
                      <span className="info-value">{selectedCentre.ville}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Région:</span>
                      <span className="info-value">{selectedCentre.region}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Type:</span>
                      <span className="info-value">{selectedCentre.typeLogement || "Non spécifié"}</span>
                    </div>
                  </div>
                </div>

                <div className="modal-section">
                  <h4>
                    <i className="bi bi-people"></i>
                    Capacités d'accueil
                  </h4>
                  <div className="capacites-grid">
                    <div className="capacite-card highlight">
                      <span className="capacite-valeur">7</span>
                      <span className="capacite-label">Périodes</span>
                    </div>
                    <div className="capacite-card highlight">
                      <span className="capacite-valeur">{selectedCentre.nombreAppartements || 0}</span>
                      <span className="capacite-label">Appartements</span>
                    </div>
                  </div>
                </div>

                <div className="modal-section mb-4">
                  <h4>
                    <i className="bi bi-grid"></i>
                    Équipements
                  </h4>
                  <div className="equipements-list">
                    {selectedCentre.serviceNettoyage && selectedCentre.montantNettoyage! > 0 ? (
                      <span className="equipement-tag">
                        <i className="bi bi-check-circle-fill text-success"></i>
                        Service de nettoyage intégré ({selectedCentre.montantNettoyage} Dhs)
                      </span>
                    ) : (
                      <p className="text-muted">Aucun équipement spécifié</p>
                    )}
                  </div>
                </div>
              </div>


            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button className="btn btn-secondary" onClick={handleCloseCentreModal}>
            Fermer
          </button>
        </Modal.Footer>
      </Modal>

      {/* MODAL pour les détails de la location (phase 1) */}
      <Modal
        show={showLocationModal}
        onHide={handleCloseLocationModal}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
        </Modal.Header>
        <Modal.Body>
          {selectedLocation && (
            <div className="centre-modal-content">
              <div className="modal-header-section">
                <h3>{selectedLocation.nom}</h3>
                {/* <span className={`availability-badge large ${selectedLocation.disponible ? "available" : "unavailable"}`}>
                  {selectedLocation.disponible ? "Disponible" : "Indisponible"}
                </span> */}
              </div>

              <div className="modal-grid">
                <div className="modal-section">
                  <h4>
                    <i className="bi bi-info-circle"></i>
                    Informations générales
                  </h4>
                  <div className="info-grid">
                    <div className="info-item">
                      <span className="info-label">Ville:</span>
                      <span className="info-value">{selectedLocation.ville}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Région:</span>
                      <span className="info-value">{selectedLocation.region}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Type:</span>
                      <span className="info-value">{selectedLocation.typeLogement || "Non spécifié"}</span>
                    </div>
                  </div>
                </div>

                <div className="modal-section">
                  <h4>
                    <i className="bi bi-people"></i>
                    Capacités d'accueil
                  </h4>
                  <div className="capacites-grid">
                    <div className="capacite-card highlight">
                      <span className="capacite-valeur">7</span>
                      <span className="capacite-label">Périodes</span>
                    </div>
                    <div className="capacite-card highlight">
                      <span className="capacite-valeur">{selectedLocation.nombreAppartements || 0}</span>
                      <span className="capacite-label">Appartements</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-grid">
                <div className="modal-section p-3 mb-4 mt-4">
                  <h4>
                    <i className="bi bi-grid"></i>
                    Équipements
                  </h4>
                  <div className="equipements-list">
                    {selectedLocation.serviceNettoyage && selectedLocation.montantNettoyage! > 0 ? (
                      <span className="equipement-tag">
                        <i className="bi bi-check-circle-fill text-success"></i>
                        Service de nettoyage intégré ({selectedLocation.montantNettoyage} Dhs)
                      </span>
                    ) : (
                      <p className="text-muted">Aucun équipement spécifié</p>
                    )}
                  </div>
                </div>
              </div>


            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button className="btn btn-secondary" onClick={handleCloseLocationModal}>
            Fermer
          </button>
        </Modal.Footer>
      </Modal>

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

export default EstivageDetails;