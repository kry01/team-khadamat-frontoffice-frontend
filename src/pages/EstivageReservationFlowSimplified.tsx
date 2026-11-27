import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  BiArrowBack, BiCheck, BiInfoCircle, BiBuilding, BiReceipt,
  BiListCheck, BiCalendar, BiHome, BiCheckCircle,
  BiX, BiBed, BiCreditCard, BiUser, BiCalendarWeek
} from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import CentreEstivageApi from '../api/CentreEstivageApi';
import PeriodeApi from '../api/PeriodeApi';
import ReservationApi from '../api/ReservationApi';
import PaiementApi from '../api/PaymentApi';
import DossierEstivageEteApi from '../api/DossierEstivageApi';
import '../css/EstivageReservationFlow.css';
import { CentreEstivage } from '../model/CentreEstivage';
import { DossierEstivageEte } from '../model/DossierEstivageEte';
import { ReservationDTO } from '../model/ReservationDTO';

const EstivageReservationFlowSimplified = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    centreAffecteId,
    appartementChoisi: appartementPreChoisi,
    periodeChoisie: periodePreChoisie,
    nbPersonnes: nbPersonnesPreChoisies,
    matricule,
    templateId,
    dossierId
  } = location.state || {};

  const [loading, setLoading] = useState(true);
  const [centre, setCentre] = useState<CentreEstivage | null>(null);
  const [periodeChoisie, setPeriodeChoisie] = useState(periodePreChoisie?.id || null);
  const [appartementChoisi, setAppartementChoisi] = useState(appartementPreChoisi || null);
  const [nbPersonnes, setNbPersonnes] = useState(nbPersonnesPreChoisies || 0);
  const [avecNettoyage, setAvecNettoyage] = useState(false);
  const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
  const [currentStep, setCurrentStep] = useState(3); // Commencer à l'étape 3
  const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
  const [periode, setPeriode] = useState(periodePreChoisie || null);

  // État pour vérifier les réservations existantes
  const [reservationsExistantes, setReservationsExistantes] = useState([]);
  const [aDejaReservation, setADejaReservation] = useState(false);
  const [reservationBloquante, setReservationBloquante] = useState<ReservationDTO | null>(null);

  // États pour les alertes
  type AlertType = 'info' | 'warning' | 'error' | 'success' | 'question';
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    title: string;
    message: string;
    type: AlertType;
  }>({
    title: '',
    message: '',
    type: 'info'
  });

  const [saving, setSaving] = useState(false);
  const [showFinalConfirmation, setShowFinalConfirmation] = useState(false);
  const [reservationCreee, setReservationCreee] = useState(null);

  // Définition des étapes pour l'indicateur
  const steps = [
    { id: 1, icon: <BiCalendar />, title: 'Séjour', subtitle: '' },
    { id: 2, icon: <BiBed />, title: 'Appartement', subtitle: '' },
    { id: 3, icon: <BiReceipt />, title: 'Nettoyage', subtitle: '' },
    { id: 4, icon: <BiListCheck />, title: 'Récapitulatif', subtitle: '' },
    { id: 5, icon: <BiCheckCircle />, title: 'Validation', subtitle: '' }
  ];

  // États pour les étapes accessibles
  const [step1Enabled, setStep1Enabled] = useState(true);
  const [step2Enabled, setStep2Enabled] = useState(true);
  const [step3Enabled, setStep3Enabled] = useState(true);
  const [step4Enabled, setStep4Enabled] = useState(false);
  const [step5Enabled, setStep5Enabled] = useState(false);

  useEffect(() => {
    chargerDonnees();
    verifierReservationsExistantes();
  }, [centreAffecteId, dossierId]);

  // Vérifier si l'adhérent a déjà une réservation
  const verifierReservationsExistantes = async () => {
    if (!dossierId) return;

    try {
      // Récupérer toutes les réservations du dossier
      const response = await ReservationApi.getReservationsByDossier(dossierId);
      const reservations = response.data;
      setReservationsExistantes(reservations);

      // Vérifier s'il y a une réservation EN_COURS ou PAYEE
      const reservationBloquanteExistante = reservations.find(
        (r: any) => r.statut === 'EN_COURS' || r.statut === 'PAYEE'
      );

      if (reservationBloquanteExistante) {
        setADejaReservation(true);
        setReservationBloquante(reservationBloquanteExistante);

        // Afficher une alerte immédiate
        showAlertModal(
          'Réservation existante',
          `Vous avez déjà une réservation ${reservationBloquanteExistante.statut === 'EN_COURS' ? 'en cours' : 'payée'}. Vous ne pouvez pas effectuer une nouvelle réservation.`,
          'warning'
        );
        setTimeout(() => {
          navigate('/estivage', { state: { templateId, matricule } });
        }, 3000);
        return;
      }
    } catch (error) {
      console.error("Erreur vérification réservations:", error);
    }
  };

  const chargerDonnees = async () => {
    setLoading(true);
    try {
      // Charger le centre
      if (centreAffecteId) {
        const centreRes = await CentreEstivageApi.getCentreEstivageById(centreAffecteId);
        setCentre(centreRes.data);
      }

      // Charger le dossier
      if (dossierId) {
        const dossierRes = await DossierEstivageEteApi.getDossierEstivageEteById(dossierId);
        setDossier(dossierRes.data);
      }

      // Si période pré-choisie mais pas complète, charger les détails
      if (periodePreChoisie?.id && !periodePreChoisie?.libelle) {
        const periodeRes = await PeriodeApi.getPeriodeById(periodePreChoisie.id);
        setPeriode(periodeRes.data);
      }
    } catch (error) {
      console.error("Erreur chargement données:", error);
      showAlertModal('Erreur', 'Impossible de charger les données', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showAlertModal = (title: string, message: string, type: any) => {
    setAlertConfig({ title, message, type });
    setShowAlert(true);
  };

  const calculerTotal = () => {
    let total = 0;
    if (appartementChoisi) {
      total += appartementChoisi.prixHauteSaison * 7;
      if (avecNettoyage && centre?.serviceNettoyage && centre.montantNettoyage) {
        total += centre.montantNettoyage;
      }
    }
    return total;
  };

  const formatMontant = (montant: any) => {
    return montant.toLocaleString('fr-FR') + ' Dhs';
  };

  const formatDate = (dateStr: any) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const prevStep = () => {
    if (currentStep > 3) {
      setCurrentStep(prev => prev - 1);
    } else {
      navigate(-1);
    }
  };

  const nextStep = () => {
    if (currentStep < 5) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const validateStep3 = () => {
    setStep4Enabled(true);
    nextStep();
  };

  // Activer l'étape 5 quand l'étape 4 est validée
  useEffect(() => {
    if (currentStep === 4) {
      setStep5Enabled(true);
    }
  }, [currentStep]);

  const handleStepClick = (stepId: any) => {
    const etapesAccessibles = [
      step1Enabled,
      step2Enabled,
      step3Enabled,
      step4Enabled,
      step5Enabled
    ];

    // Pour les étapes 1 et 2, on peut y accéder mais on redirige vers la création normale
    if (stepId === 1 || stepId === 2) {
      showAlertModal(
        'Information',
        'Pour modifier le séjour ou l\'appartement, veuillez retourner à la page des disponibilités.',
        'info'
      );
      return;
    }

    if (stepId <= currentStep || (stepId > 1 && etapesAccessibles[stepId - 2])) {
      setCurrentStep(stepId);
    } else {
      showAlertModal('Étape non accessible', 'Veuillez compléter les étapes précédentes', 'warning');
    }
  };

  const openFinalConfirmation = () => {
    // Vérifier à nouveau avant la confirmation
    if (aDejaReservation) {
      showAlertModal(
        'Réservation existante',
        'Vous avez déjà une réservation en cours. Vous ne pouvez pas en créer une nouvelle.',
        'warning'
      );
      setTimeout(() => {
        navigate('/estivage', { state: { templateId, matricule } });
      }, 3000);

      return;
    }

    if (!conditionsAcceptees) {
      showAlertModal(
        'Case non cochée',
        'Veuillez accepter les conditions générales pour continuer.',
        'warning'
      );
      return;
    }
    setShowFinalConfirmation(true);
  };

  const validerReservation = async () => {
    // Vérification finale avant création
    if (aDejaReservation) {
      showAlertModal(
        'Réservation existante',
        'Vous avez déjà une réservation en cours. Impossible de créer une nouvelle réservation.',
        'error'
      );
      setTimeout(() => {
        navigate('/estivage', { state: { templateId, matricule } });
      }, 3000);

      return;
    }

    if (!dossierId) {
      showAlertModal('Erreur', 'Aucun dossier associé', 'error');
      return;
    }

    if (!appartementChoisi || !periodeChoisie) {
      showAlertModal('Erreur', 'Données de réservation incomplètes', 'error');
      return;
    }

    setSaving(true);
    try {
      const reservationData = {
        dossierId: dossierId,
        appartementId: appartementChoisi.id,
        periodeId: periodeChoisie,
        nbPlaces: nbPersonnes,
        serviceNettoyage: avecNettoyage,
        montantServiceNettoyage: avecNettoyage ? centre?.montantNettoyage || 0 : 0,
        montantTotal: calculerTotal(),
        statut: 'EN_COURS',
        dateReservation: new Date(),
      };

      const response = await ReservationApi.createReservation(reservationData);
      const nouvelleReservation = response.data;

      setShowFinalConfirmation(false);
      await initierPaiement(nouvelleReservation);
    } catch (error: any) {
      console.error('Erreur création réservation:', error);
      showAlertModal('Erreur', error.response?.data?.message || 'Erreur lors de la création', 'error');
      setShowFinalConfirmation(false);
    } finally {
      setSaving(false);
    }
  };

  const initierPaiement = async (reservation: any) => {
    try {
      const paiementData = {
        montant: reservation.montantTotal?.toString(),
        nomPrenom: dossier?.nomPrenom || '',
        email: dossier?.email || '',
        matricule: matricule?.toString() || '',
        numeroDossier: dossier?.numeroDossier || '',
        reservationId: reservation.id.toString()
      };

      const response = await PaiementApi.initierPaiement(paiementData);
      const { gatewayUrl, params } = response.data;

      if (!gatewayUrl) {
        throw new Error('URL de passerelle manquante');
      }

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = gatewayUrl;
      form.style.display = 'none';

      Object.entries(params || {}).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = String(value);
        form.appendChild(input);
      });

      document.body.appendChild(form);
      sessionStorage.setItem('pendingReservationId', reservation.id.toString());
      sessionStorage.setItem('templateId', templateId || '');
      sessionStorage.setItem('matricule', matricule?.toString() || '');

      form.submit();
    } catch (error: any) {
      console.error('Erreur initiation paiement:', error);
      showAlertModal('Erreur de paiement', error.message || 'Impossible d\'initier le paiement', 'error');
    }
  };

  // Composant indicateur d'étapes
  const StepIndicator = () => (
    <div className="step-indicator mb-4">
      <div className="steps-container">
        {steps.map((step, index) => {
          const isAccessible =
            (step.id === 1 && step1Enabled) ||
            (step.id === 2 && step2Enabled) ||
            (step.id === 3 && step3Enabled) ||
            (step.id === 4 && step4Enabled) ||
            (step.id === 5 && step5Enabled);

          const isActive = currentStep >= step.id;

          return (
            <React.Fragment key={step.id}>
              <div
                className={`step-item ${isActive ? 'active' : ''} ${isAccessible ? '' : 'disabled'}`}
                onClick={() => isAccessible && handleStepClick(step.id)}
              >
                <div className="step-icon">
                  {currentStep > step.id ? <BiCheck /> : step.icon}
                </div>
                <div className="step-content">
                  <div className="step-title">{step.title}</div>
                </div>
              </div>
              {index < steps.length - 1 && <div className="step-connector"></div>}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );

  // ÉTAPE 3: Services additionnels (simplifiée)
  const Step3Services = () => (
    <div className="card">
      <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
        <h5 className="mb-0 d-flex align-items-center">
          <BiReceipt className="me-2" />
          Services additionnels
        </h5>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary" onClick={prevStep}>
            <BiArrowBack className="me-2" />
            Retour
          </button>
          <button className="btn btn-primary" onClick={validateStep3}>
            Continuer
            <i className="bi bi-arrow-right ms-2"></i>
          </button>
        </div>
      </div>

      <div className="card-body">
        {/* Récapitulatif de la sélection */}
        <div className="alert alert-success mb-4">
          <div className="d-flex align-items-center">
            <BiBuilding className="me-2" size={20} />
            <strong>Réservation pour :</strong>
            <span className="ms-2">{centre?.nom} - {centre?.ville}</span>
          </div>
        </div>

        <div className="alert alert-info mb-4">
          <BiInfoCircle className="me-2" />
          <strong> Appartement choisi :</strong>  {appartementChoisi?.numeroAppartement} -   <p className="fw-bold mb-0">  {formatDate(periode?.dateEntree!)} - {formatDate(periode?.dateDepart!)}</p>
          ({periode?.libelle} ) - <strong>Nombre de personnes :</strong> {nbPersonnes} personnes

        </div>

        {centre?.serviceNettoyage && centre?.montantNettoyage ? (
          <div className="service-card p-4 border rounded-3 bg-white">
            <div className="d-flex gap-3">
              <div className="checkbox-wrapper">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="serviceNettoyage"
                  checked={avecNettoyage}
                  onChange={(e) => setAvecNettoyage(e.target.checked)}
                  style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                />
              </div>
              <div className="flex-grow-1">
                <div className="d-flex justify-content-between align-items-start mb-3">
                  <div>
                    <h6 className="mb-1 fw-bold">Service de nettoyage</h6>
                  </div>
                  <div className="text-end">
                    <span className="fw-bold text-success fs-5">
                      {formatMontant(centre.montantNettoyage)}
                    </span>
                  </div>
                </div>
                <div className="service-details space-y-2">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <i className="bi bi-droplet text-primary" style={{ fontSize: '1.1rem' }}></i>
                    <p className="text-muted mb-0 small">
                      Changement de draps et nettoyage des chambres
                      <span className="text-secondary fst-italic"> (hors vaisselle)</span>
                    </p>
                  </div>
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <i className="bi bi-calendar-check text-primary" style={{ fontSize: '1.1rem' }}></i>
                    <p className="text-muted mb-0 small">
                      Ce service est accessible une fois durant le séjour
                    </p>
                  </div>
                </div>
                {avecNettoyage && (
                  <div className="mt-2">
                    <span className="badge bg-success">
                      <i className="bi bi-check-circle me-1"></i>
                      Service de nettoyage sélectionné
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="alert alert-info">
            <BiInfoCircle className="me-2" />
            Aucun service additionnel disponible pour ce centre.
          </div>
        )}
      </div>
    </div>
  );

  // ÉTAPE 4: Récapitulatif
  const Step4Recapitulatif = () => {
    const total = calculerTotal();
    const prixBase = appartementChoisi?.prixHauteSaison * 7;

    return (
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center border-bottom">
          <h5 className="mb-0 fw-semibold">
            <BiListCheck className="me-2" />
            Récapitulatif de votre réservation
          </h5>
          <div className="d-flex gap-2">
            <button className="btn btn-outline-secondary" onClick={prevStep}>
              <BiArrowBack className="me-2" />
              Précédent
            </button>
            <button className="btn btn-primary" onClick={nextStep}>
              Continuer vers la validation
              <i className="bi bi-arrow-right ms-2"></i>
            </button>
          </div>
        </div>

        <div className="card-body p-4">
          <div className="row g-4">
            <div className="col-md-6">
              <div className="recap-card p-3 border rounded h-100">
                <h6 className="fw-semibold mb-3">
                  <BiBed className="me-2" />
                  {appartementChoisi?.numeroAppartement}
                </h6>
                <div className="d-flex justify-content-between mb-2">
                  <span className="text-muted">Prix par nuitée:</span>
                  <span className="fw-semibold">{formatMontant(appartementChoisi?.prixHauteSaison)}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Prix pour 7 nuitées:</span>
                  <span className="fw-semibold text-success">{formatMontant(prixBase)}</span>
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="recap-card recap-total p-3 rounded h-100">
                <div className="d-flex justify-content-between align-items-center flex-column h-100">
                  <div className="text-center w-100">
                    <h5 className="mb-2 fw-bold">Total à payer</h5>
                    <h3 className="text-success fw-bold mb-2">{formatMontant(total)}</h3>
                  </div>
                  {/* <p className="text-muted small mt-2 mb-0 text-start">
                    <i className="bi bi-credit-card me-1"></i>
                    Paiement par carte bancaire
                  </p> */}
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="recap-card p-3 border rounded h-100">
                <h6 className="fw-semibold mb-3">
                  <BiBuilding className="me-2" />
                  {centre?.typeLogement === "Centre estivage"
                    ? "Centre d'estivage"
                    : centre?.typeLogement === "Location"
                      ? "Location"
                      : ""}
                </h6>
                <p className="fw-bold mb-1">{centre?.nom}</p>
                <p className="text-muted small mb-0">{centre?.ville}, {centre?.region}</p>
              </div>
            </div>

            <div className="col-md-6">
              <div className="recap-card p-3 border rounded h-100">
                <h6 className="fw-semibold mb-3">
                  <BiCalendar className="me-2" />
                  Période choisie
                </h6>
                <p className="fw-bold mb-1">Date d'entrée : {formatDate(periode?.dateEntree)}</p>
                <p className="fw-bold mb-1">Date de départ : {formatDate(periode?.dateDepart)}</p>
              </div>
            </div>

            <div className="col-md-6">
              <div className="recap-card p-3 border rounded h-100">
                <h6 className="fw-semibold mb-3">
                  <BiUser className="me-2" />
                  Nombre de personnes
                </h6>
                <p className="fw-bold mb-0">
                  {nbPersonnes} personne{nbPersonnes > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="col-md-6">
              <div className="recap-card p-3 border rounded h-100">
                <h6 className="fw-semibold mb-3">
                  <BiReceipt className="me-2" />
                  Services additionnels
                </h6>
                <div className="d-flex justify-content-between align-items-center">
                  <span className="text-muted">Service de nettoyage</span>
                  <span className={`fw-semibold ${avecNettoyage && centre?.montantNettoyage ? 'text-success' : 'text-muted'}`}>
                    {avecNettoyage && centre?.montantNettoyage
                      ? formatMontant(centre.montantNettoyage)
                      : 'Non sélectionné'}
                  </span>
                </div>
                {/* {avecNettoyage && (
                  <div className="mt-2">
                    <span className="badge bg-success">
                      <i className="bi bi-check-circle me-1"></i>
                      Inclus
                    </span>
                  </div>
                )} */}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ÉTAPE 5: Validation finale
  const Step5Validation = () => (
    <div className="card border-0 shadow-sm">
      {showFinalConfirmation && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content">
              <div className="modal-header text-white" style={{ backgroundColor: "#009bb4" }}>
                <h5 className="modal-title">
                  <BiInfoCircle className="me-2" />
                  Confirmation finale
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowFinalConfirmation(false)}
                ></button>
              </div>
              <div className="modal-body">
                <div className="alert alert-light border">
                  <h6 className="alert-heading text-secondary">
                    <BiInfoCircle className="me-2" />
                    Action irréversible
                  </h6>
                  <p className="mb-0 text-muted small">
                    Une fois validée, votre réservation sera immédiatement enregistrée et payée.
                  </p>
                </div>
                <h6 className="fw-bold mb-3">Récapitulatif :</h6>
                <ul className="list-unstyled">
                  <li className="mb-2"><BiCheck className="text-success me-2" />{centre?.nom}</li>
                  <li className="mb-2"><BiCheck className="text-success me-2" />{periode?.libelle}</li>
                  <li className="mb-2"><BiCheck className="text-success me-2" /> {appartementChoisi?.numeroAppartement} - {appartementChoisi?.nbPlaces} personnes</li>
                  {avecNettoyage && <li className="mb-2"><BiCheck className="text-success me-2" />Service de nettoyage</li>}
                </ul>
                <div className="bg-light p-3 rounded">
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-bold">Total à payer :</span>
                    <span className="fw-bold text-success fs-4">{formatMontant(calculerTotal())}</span>
                  </div>
                  {/* <p className="text-muted small mt-2 mb-0">
                    <BiCreditCard className="me-1" />
                    Le montant sera payé par carte bancaire
                  </p> */}
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-outline-secondary" onClick={() => setShowFinalConfirmation(false)}>
                  Annuler
                </button>
                <button className="btn btn-primary" onClick={validerReservation} disabled={saving || aDejaReservation}>
                  {saving ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Création en cours...
                    </>
                  ) : (
                    'Confirmer et passer au paiement'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center border-bottom">
        <h5 className="mb-0 fw-semibold">
          <BiCheckCircle className="me-2" />
          Validation finale
        </h5>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary" onClick={prevStep}>
            <BiArrowBack className="me-2" />
            Précédent
          </button>
          <button
            className="btn btn-primary"
            onClick={openFinalConfirmation}
            disabled={saving || aDejaReservation}
          >
            <BiCreditCard className="me-2" />
            {aDejaReservation ? 'Réservation existante' : 'Confirmer et passer au paiement'}
          </button>
        </div>
      </div>

      <div className="card-body p-4">
        {/* Message d'alerte si réservation existante */}
        {aDejaReservation && (
          <div className="alert alert-warning mb-4">
            <BiInfoCircle className="me-2" size={20} />
            <strong>Attention :</strong> Vous avez déjà une réservation {reservationBloquante?.statut === 'EN_COURS' ? 'en cours' : 'payée'}.
            <br />
            <small>Vous ne pouvez pas effectuer une nouvelle réservation {reservationBloquante?.statut === 'EN_COURS' ? "tant que celle-ci n'est pas finalisée ou annulée." : '.'} </small>
            {reservationBloquante && (
              <div className="mt-2">
                <button
                  className="btn btn-sm btn-outline-warning"
                  onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                >
                  Fermer
                </button>
              </div>
            )}
          </div>
        )}

        <div className="bg-light bg-opacity-50 rounded-4 p-4 mb-4">
          <div className="form-check">
            <input
              className="form-check-input"
              type="checkbox"
              id="validationCheck"
              checked={conditionsAcceptees}
              onChange={(e) => setConditionsAcceptees(e.target.checked)}
              disabled={aDejaReservation}
              style={{ width: '20px', height: '20px', cursor: aDejaReservation ? 'not-allowed' : 'pointer' }}
            />
            <label className={`form-check-label ms-2 ${aDejaReservation ? 'text-muted' : ''}`} htmlFor="validationCheck">
              <strong>Je déclare sur l'honneur avoir lu et accepté le règlement intérieur relatif au centre d'estivage. J'autorise également la Fondation à précompter les dégâts inférieurs à 1000 Dhs de ma prime, ainsi que de précompter de ma prime les montants supérieurs à 1000 Dhs en cas de dégâts majeurs constatés et approuvés par moi-même et par la société de gestion déléguée sur place moyennant un PV de constatation dûment signé par les deux parties et approuvé par la Fondation.</strong>
              <div className="d-flex justify-content-start align-items-center mt-2">
                <img src="/images/logo_cmi.png" alt="Logo CMI" style={{ width: "70px", height: "auto" }} />
                <img src="/images/secure_code_logo.png" alt="MasterCard" style={{ width: "70px", height: "auto" }} />
                <img src="/images/tn_verified_by_visa.png" alt="Visa" style={{ width: "70px", height: "auto" }} />
              </div>
              J'ai lu et compris <a href="/cgv.html" target="_blank" rel="noopener noreferrer">le contrat de vente</a>
            </label>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="dossier-estivage-flow">
        <div className="container py-5 text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
          </div>
          <p className="mt-3">Chargement des données...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dossier-estivage-flow">
      <div className="container py-4">
        {/* Indicateur d'étapes */}
        <StepIndicator />

        <div className="form-section">
          {currentStep === 3 && <Step3Services />}
          {currentStep === 4 && <Step4Recapitulatif />}
          {currentStep === 5 && <Step5Validation />}
        </div>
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

export default EstivageReservationFlowSimplified;