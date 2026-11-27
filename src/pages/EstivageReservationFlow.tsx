import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    BiArrowBack, BiCheck, BiInfoCircle, BiBuilding, BiReceipt,
    BiListCheck, BiCalendar, BiHome, BiCheckCircle,
    BiX, BiBed, BiCreditCard, BiUser, BiCalendarWeek
} from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import CentreEstivageApi from '../api/CentreEstivageApi';
import '../css/DossierEstivageFlow.css';
import '../css/EstivageReservationFlow.css';
import { CentreEstivage } from '../model/CentreEstivage';
import { Appartement } from '../model/Appartement';
import { Periode } from '../model/Periode';
import { ReservationDTO } from '../model/ReservationDTO';
import PeriodeApi from '../api/PeriodeApi';
import AppartementApi from '../api/AppartementApi';
import ReservationApi from '../api/ReservationApi';
import { useAuth } from '../contexts/AuthContext';
import DossierEstivageEteApi from '../api/DossierEstivageApi';
import { DossierEstivageEte } from '../model/DossierEstivageEte';
import PaiementApi from '../api/PaymentApi';

const EstivageReservationFlow: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isAuthenticated, logout } = useAuth();
    const {
        dossierId,
        centreAffecteId,

        templateId
    } = location.state || {};

    const { matricule: locationMatricule } = location.state as { matricule?: number } || {};

    // Utiliser le matricule du contexte d'authentification ou du state
    const matricule = user?.matricule || locationMatricule;

    // États du flow
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(true);
    const [centre, setCentre] = useState<CentreEstivage | null>(null);
    const [appartements, setAppartements] = useState<Appartement[]>([]);
    const [periodes, setPeriodes] = useState<Periode[]>([]);
    const [reservationsExistantes, setReservationsExistantes] = useState<ReservationDTO[]>([]);
    const [reservationEnCours, setReservationEnCours] = useState<ReservationDTO | null>(null);
    const [paiementEnCours, setPaiementEnCours] = useState(false);
    // Données de réservation
    const [periodeChoisie, setPeriodeChoisie] = useState<number | null>(null);
    const [nbPersonnes, setNbPersonnes] = useState<number>(0);
    const [appartementsDisponibles, setAppartementsDisponibles] = useState<Appartement[]>([]);
    const [appartementChoisi, setAppartementChoisi] = useState<Appartement | null>(null);
    const [avecNettoyage, setAvecNettoyage] = useState(false);
    const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
    const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
    const [reservationBloquante, setReservationBloquante] = useState<ReservationDTO | null>(null);
    const [aDejaReservation, setADejaReservation] = useState(false);

    // États pour les alertes
    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: '',
        message: '',
        type: 'info' as 'info' | 'warning' | 'success' | 'error',
    });
    // const [reservationsPayees, setReservationsPayees] = useState<ReservationDTO[]>([]);
    // const [loadingAppartements, setLoadingAppartements] = useState(false);

    // États pour la confirmation finale
    const [showFinalConfirmation, setShowFinalConfirmation] = useState(false);
    const [saving, setSaving] = useState(false);
    const [reservationCreee, setReservationCreee] = useState<ReservationDTO | null>(null);
    useEffect(() => {
        if (!isAuthenticated && !loading) {
            logout();
        }
    }, [isAuthenticated, loading, logout]);

    // États pour les étapes accessibles
    const [step1Enabled, setStep1Enabled] = useState(true);
    const [step2Enabled, setStep2Enabled] = useState(false);
    const [step3Enabled, setStep3Enabled] = useState(false);
    const [step4Enabled, setStep4Enabled] = useState(false);
    const [step5Enabled, setStep5Enabled] = useState(false);

    // État pour indiquer si l'étape 1 est validée
    const [step1Validated, setStep1Validated] = useState(false);
    const [step2Validated, setStep2Validated] = useState(false);
    const [step3Validated, setStep3Validated] = useState(false);

    // Définition des étapes
    const steps = [
        { id: 1, icon: <BiCalendar />, title: 'Séjour', subtitle: '' },
        { id: 2, icon: <BiBed />, title: 'Appartement', subtitle: '' },
        { id: 3, icon: <BiReceipt />, title: 'Services', subtitle: '' },
        { id: 4, icon: <BiListCheck />, title: 'Récapitulatif', subtitle: '' },
        { id: 5, icon: <BiCheckCircle />, title: 'Validation', subtitle: '' }
    ];

    useEffect(() => {
        if (centreAffecteId) {
            chargerAppartements(centreAffecteId);
        }
    }, [centreAffecteId]);

    // const chargerReservationsPayees = async (centreId: number) => {
    //     try {
    //         // Récupérer toutes les réservations PAYEES pour ce centre
    //         const response = await ReservationApi.getReservationsPayeesByCentre(centreId);
    //         setReservationsPayees(response.data);
    //     } catch (error) {
    //         console.error("Erreur chargement réservations payées"
    //             // , error
    //         );
    //     }
    // };

    const chargerAppartements = async (centreId: number) => {
        // setLoadingAppartements(true);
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
            // setLoadingAppartements(false);
        }
    };

    // Charger les données initiales
    useEffect(() => {
        chargerDonnees();
    }, [centreAffecteId, dossierId]);

    const chargerDonnees = async () => {
        setLoading(true);
        try {
            // Charger le centre affecté
            if (centreAffecteId) {
                const centreRes = await CentreEstivageApi.getCentreEstivageById(centreAffecteId);
                setCentre(centreRes.data);
            }

            // Charger les réservations existantes pour ce dossier (si en édition)
            if (dossierId) {
                const reservationsRes = await ReservationApi.getReservationsByDossier(dossierId);
                setReservationsExistantes(reservationsRes.data);
            }

        } catch (error) {
            console.error("Erreur chargement données"
                // , error
            );
            showAlertModal('Erreur', 'Impossible de charger les données', 'error');
        } finally {
            setLoading(false);
        }
    };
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
            console.error("Erreur vérification réservations"
                // , error
            );
        }
    };


    useEffect(() => {
        if (dossierId) {
            chargerDossier();
        }
    }, [dossierId]);

    const chargerDossier = async () => {
        try {
            const response = await DossierEstivageEteApi.getDossierEstivageEteById(dossierId);
            setDossier(response.data);
        } catch (error) {
            console.error("Erreur chargement dossier"
                // , error
            );
        }
    };

    // Vérifier la disponibilité en temps réel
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

    const chargerPeriodes = async (typeLogement: string) => {
        try {
            const periodesRes = await PeriodeApi.getPeriodesEteByTypeLogement(
                new Date().getFullYear(),
                typeLogement
            );
            setPeriodes(periodesRes.data);
        } catch (error) {
            console.error("Erreur lors du chargement des périodes"
                // , error);
            );
        }
    };

    useEffect(() => {
        if (centre) {
            chargerPeriodes(centre.typeLogement!);
        }
    }, [centre]);

    // Mettre à jour les appartements disponibles - FILTRER PAR NOMBRE DE PLACES EXACT
    useEffect(() => {
        const filtrerAppartementsDisponibles = async () => {
            if (periodeChoisie && appartements.length > 0 && nbPersonnes) {
                const disponibles: Appartement[] = [];

                for (const app of appartements) {
                    // Filtrer exactement le nombre de places choisi
                    if (app?.nbPlaces !== nbPersonnes) continue;

                    // Vérifier la disponibilité via API
                    const estDisponible = await verifierDisponibilite(app?.id!, periodeChoisie);

                    if (estDisponible) {
                        disponibles.push(app);
                    }
                }

                setAppartementsDisponibles(disponibles);
            }
        };

        filtrerAppartementsDisponibles();
    }, [periodeChoisie, nbPersonnes, appartements]);

    // Activer/désactiver les étapes avec validation
    useEffect(() => {
        if (periodeChoisie && nbPersonnes) {
            setStep1Validated(true);
            setStep2Enabled(true);
        } else {
            setStep1Validated(false);
            setStep2Enabled(false);
        }
    }, [periodeChoisie, nbPersonnes]);

    useEffect(() => {
        if (appartementChoisi) {
            setStep2Validated(true);
            setStep3Enabled(true);
        } else {
            setStep2Validated(false);
            setStep3Enabled(false);
        }
    }, [appartementChoisi]);

    useEffect(() => {
        setStep4Enabled(step3Validated);
    }, [step3Validated]);

    useEffect(() => {
        setStep5Enabled(step4Enabled);
    }, [step4Enabled]);

    // Validation de l'étape 3 (services)
    const validateStep3 = () => {
        setStep3Validated(true);
        nextStep();
    };

    // Calcul du total
    const calculerTotal = (): number => {
        let total = 0;
        if (appartementChoisi) {
            // Prix pour 7 jours
            total += appartementChoisi?.prixHauteSaison! * 7;
            if (avecNettoyage && centre?.serviceNettoyage && centre.montantNettoyage) {
                total += centre.montantNettoyage;
            }
        }
        return total;
    };

    const formatMontant = (montant: number): string => {
        return montant.toLocaleString('fr-FR') + ' Dhs';
    };

    const formatDate = (dateStr: Date): string => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    };
    const passerALaValidation = () => {
        if (!appartementChoisi) {
            showAlertModal('Appartement non sélectionné', 'Veuillez choisir un appartement pour continuer.', 'warning');
        }
        else nextStep();
    };

    // Navigation
    const nextStep = () => {
        if (currentStep < 5) {
            setCurrentStep(prev => prev + 1);
        }
    };

    const prevStep = () => {
        if (currentStep > 1) {
            setCurrentStep(prev => prev - 1);
        } else {
            navigate(-1);
        }
    };

    const handleStepClick = (stepId: number) => {
        const etapesAccessibles = [
            step1Enabled,
            step2Enabled,
            step3Enabled,
            step4Enabled,
            step5Enabled
        ];

        if (stepId <= currentStep || (stepId > 1 && etapesAccessibles[stepId - 2])) {
            setCurrentStep(stepId);
        } else {
            showAlertModal('Étape non accessible', 'Veuillez compléter les étapes précédentes', 'warning');
        }
    };

    const showAlertModal = (title: string, message: string, type: 'info' | 'warning' | 'success' | 'error') => {
        setAlertConfig({ title, message, type });
        setShowAlert(true);
    };

    const openFinalConfirmation = () => {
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
            // Créer la réservation avec statut EN_COURS
            const reservationData: ReservationDTO = {
                dossierId: dossierId,
                appartementId: appartementChoisi.id!,
                periodeId: periodeChoisie,
                nbPlaces: nbPersonnes,
                serviceNettoyage: avecNettoyage,
                montantServiceNettoyage: avecNettoyage ? centre?.montantNettoyage || 0 : 0,
                montantTotal: calculerTotal(),
                statut: 'EN_COURS', // FORCER EN_COURS
                dateReservation: new Date(),
            };


            const response = await ReservationApi.createReservation(reservationData);
            const nouvelleReservation = response.data;


            // // Vérifier que le statut est bien EN_COURS
            // if (nouvelleReservation.statut !== 'EN_COURS') {
            //     console.warn('⚠️ Attention: Le backend a forcé le statut à', nouvelleReservation.statut);
            // }

            setReservationEnCours(nouvelleReservation);
            setShowFinalConfirmation(false);

            // Lancer le paiement seulement si la réservation est en cours
            await initierPaiement(nouvelleReservation);

        } catch (error: any) {
            console.error('Erreur création réservation:', error);
            showAlertModal(
                'Erreur',
                error.response?.data?.message || 'Erreur lors de la création de la réservation',
                'error'
            );
            setShowFinalConfirmation(false);
        } finally {
            setSaving(false);
        }
    };
    const initierPaiement = async (reservation: ReservationDTO) => {
        setPaiementEnCours(true);
        try {
            const paiementData = {
                montant: reservation?.montantTotal?.toString(),
                nomPrenom: dossier?.nomPrenom || '',
                email: dossier?.email || '',
                matricule: matricule?.toString() || '',
                numeroDossier: dossier?.numeroDossier || '',
                reservationId: reservation.id!.toString()
            };

            // console.log('📤 Envoi données paiement:', paiementData);

            // Utiliser fetch au lieu d'axios pour être cohérent avec le code qui marche
            const response = await PaiementApi.initierPaiement(paiementData);

            const data = response.data;

            // console.log('🟢 Réponse du backend:', data);

            const { gatewayUrl, params } = data;

            if (!gatewayUrl) {
                throw new Error('URL de passerelle manquante dans la réponse');
            }

            // console.log('🔀 Redirection vers:', gatewayUrl);
            // console.log('📦 Paramètres CMI:', params);
            sessionStorage.setItem('pendingReservationId', reservation.id!.toString());
            sessionStorage.setItem('templateId', templateId || '');
            sessionStorage.setItem('matricule', matricule?.toString() || '');
            // Créer et soumettre le formulaire vers la passerelle CMI
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = gatewayUrl;
            form.style.display = 'none';

            // Ajouter tous les paramètres CMI
            Object.entries(params).forEach(([key, value]) => {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = key;
                input.value = value as string;
                form.appendChild(input);
            });

            document.body.appendChild(form);

            // Sauvegarder l'ID de réservation avant redirection
            sessionStorage.setItem('pendingReservationId', reservation.id!.toString());

            // console.log('🚀 Soumission du formulaire de paiement...');
            // ✅ CORRECTION: Soumettre et nettoyer après
            try {
                form.submit();
            } finally {
                // Ne pas retirer le formulaire tout de suite (la redirection est immédiate)
                // mais garder la référence au cas où
            }

        } catch (error: any) {
            console.error(' Erreur initiation paiement:', error);

            showAlertModal(
                'Erreur de paiement',
                error.response?.data?.message || error.message || 'Impossible d\'initier le paiement. Veuillez réessayer.',
                'error'
            );
            setPaiementEnCours(false);
        }
    };
    // Ajoutez un useEffect pour vérifier le statut du paiement au retour
    useEffect(() => {
        // Vérifier si on revient d'un paiement
        const urlParams = new URLSearchParams(window.location.search);
        const paymentStatus = urlParams.get('payment_status');
        const reservationId = urlParams.get('reservation_id');

        if (paymentStatus && reservationId) {
            verifierEtMettreAJourReservation(parseInt(reservationId), paymentStatus);
        }
    }, []);

    const verifierEtMettreAJourReservation = async (reservationId: number, status: string) => {
        try {
            if (status === 'success') {
                
                // Récupérer la réservation mise à jour
                const response = await ReservationApi.getReservationById(reservationId);
                setReservationCreee(response.data);
                setCurrentStep(6); // Aller à la page de confirmation

                showAlertModal(
                    'Paiement réussi',
                    'Votre réservation a été confirmée et payée avec succès.',
                    'success'
                );
            } else {
                // Paiement échoué : la réservation reste EN_COURS ou devient NON_PAYEE
                showAlertModal(
                    'Paiement échoué',
                    'Le paiement n\'a pas abouti. Vous pouvez réessayer depuis votre espace.',
                    'warning'
                );
                // Rediriger vers la page des réservations
                navigate('/estivage', { state: { templateId, matricule } });
            }
        } catch (error) {
            console.error('Erreur vérification paiement:', error);
            showAlertModal('Erreur', 'Impossible de vérifier le statut du paiement', 'error');
        }
    };

    if (loading) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-5">
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Chargement...</span>
                        </div>
                        <p className="mt-3">Chargement des données...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!centre) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-5">
                    <div className="alert alert-warning text-center">
                        <BiInfoCircle size={40} className="mb-3" />
                        <h5>Aucun centre affecté</h5>
                        <p>Vous n'avez pas de centre qui vous a été affecté pour cette période.</p>
                        <button className="btn btn-primary mt-3" onClick={() => navigate(-1)}>
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ÉTAPE 1: Choix période et nombre de personnes - AVEC SPAN DU CENTRE
    const Step1PeriodePersonnes = () => {
        const periodeSelectionnee = periodes.find(p => p.id === periodeChoisie);

        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiCalendar className="me-2" />
                        Période et Nombre de personnes
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={nextStep}
                            disabled={!periodeChoisie || !nbPersonnes}
                        >
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    {/* SPAN indiquant le centre/location attribué */}
                    <div className="alert alert-success mb-4">
                        {centre.typeLogement === "Centre estivage" ? (
                            <div className="d-flex align-items-center">
                                <BiBuilding className="me-2" size={20} />
                                <strong>Centre attribué :</strong>
                                <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                            </div>
                        ) : (
                            <div className="d-flex align-items-center">
                                <BiBuilding className="me-2" size={20} />
                                <strong>Location attribuée :</strong>
                                <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                            </div>
                        )}
                    </div>

                    <div className="row g-4">
                        <div className="col-md-6">
                            <label className="form-label fw-semibold">
                                <BiCalendarWeek className="me-2" />
                                Période souhaitée
                            </label>
                            <select
                                className="form-select"
                                value={periodeChoisie || ''}
                                onChange={(e) => setPeriodeChoisie(Number(e.target.value))}
                            >
                                <option value="">Sélectionnez une période</option>
                                {periodes.map(periode => (
                                    <option key={periode.id} value={periode.id}>
                                        {periode.libelle} ({formatDate(periode?.dateEntree!)} - {formatDate(periode?.dateDepart!)})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="col-md-6">
                            <label className="form-label fw-semibold">
                                <BiUser className="me-2" />
                                Nombre de personnes
                            </label>
                            <select
                                className="form-select"
                                value={nbPersonnes}
                                onChange={(e) => setNbPersonnes(Number(e.target.value))}
                            >
                                <option value="">Sélectionnez</option>
                                {/* Afficher toutes les capacités disponibles */}
                                {[...new Set(appartements.map(app => app.nbPlaces))]
                                    .sort((a, b) => a! - b!)
                                    .map(n => (
                                        <option key={n} value={n}>
                                            {n} personne{n! > 1 ? 's' : ''}
                                        </option>
                                    ))}
                            </select>
                            {appartements.length === 0 && (
                                <small className="text-muted">Aucun appartement disponible</small>
                            )}
                        </div>
                    </div>

                    {/* {periodeChoisie && periodeSelectionnee && (
                        <div className="col-12 mt-4">
                            <div className="alert alert-info">
                                <BiInfoCircle className="me-2" />
                                <strong>Période sélectionnée :</strong> {periodeSelectionnee.libelle}<br />
                                <small className="text-muted">
                                    Du {formatDate(periodeSelectionnee.dateEntree!)} au {formatDate(periodeSelectionnee.dateDepart!)}
                                </small>
                            </div>
                        </div>
                    )} */}
                </div>
            </div>
        );
    };

    // ÉTAPE 2: Choix de l'appartement - AVEC CENTRE ET PÉRIODE AFFICHÉS
    const Step2ChoixAppartement = () => {
        const periode = periodes.find(p => p.id === periodeChoisie);
        const [selectedAppartementForModal, setSelectedAppartementForModal] = useState<Appartement | null>(null);
        const [currentImageIndex, setCurrentImageIndex] = useState(0);
        const [images, setImages] = useState<string[]>([]);
        const [loadingImages, setLoadingImages] = useState(false);
        const [imageLoaded, setImageLoaded] = useState(false);

        // Cache pour éviter de recharger les mêmes images
        const imageCache = new Map<string, string[]>();

        // NOUVELLE VERSION OPTIMISÉE AVEC MANIFEST.JSON
        const loadAppartementImages = async (appartement: Appartement) => {
            setLoadingImages(true);
            setImages([]);
            setCurrentImageIndex(0);

            const centreCode = centre?.code;
            const appartNumero = appartement.code;
            const cacheKey = `${centreCode}_${appartNumero}`;

            // Vérifier le cache
            if (imageCache.has(cacheKey)) {
                // console.log(`📦 Images en cache pour ${appartNumero}`);
                setImages(imageCache.get(cacheKey)!);
                setLoadingImages(false);
                return;
            }

            try {
                const manifestUrl = `/images/centres/${centreCode}/${appartNumero}/manifest.json`;
                // console.log(`📥 Chargement du manifeste pour ${appartNumero}:`, manifestUrl);

                const response = await fetch(manifestUrl);

                if (response.ok) {
                    const manifest = await response.json();
                    // console.log(`✅ Manifeste trouvé: ${manifest.total} image(s) pour ${appartNumero}`);

                    // Construire les URLs complètes des images
                    const imageUrls = manifest.images.map((img: string) =>
                        `/images/centres/${centreCode}/${appartNumero}/${img}`
                    );

                    // Mettre en cache
                    imageCache.set(cacheKey, imageUrls);
                    setImages(imageUrls);
                } else {
                    // Fallback: méthode originale si pas de manifeste
                    // console.log(`⚠️ Pas de manifeste pour ${appartNumero}, fallback...`);
                    await loadImagesFallback(appartement);
                }
            } catch (error) {
                console.error(` Erreur chargement manifeste pour ${appartNumero}:`, error);
                // Fallback
                await loadImagesFallback(appartement);
            }

            setLoadingImages(false);
        };

        // Fallback: méthode originale (si jamais le manifeste n'existe pas)
        const loadImagesFallback = async (appartement: Appartement) => {
            const centreCode = centre?.code;
            const appartNumero = appartement.code;
            const validImages: string[] = [];

            // Tester les images une par une mais s'arrêter à la première manquante
            for (let i = 1; i <= 10; i++) {
                const url = `/images/centres/${centreCode}/${appartNumero}/${i}.jpg`;
                const exists = await imageExists(url);

                if (exists) {
                    validImages.push(url);
                } else if (validImages.length > 0) {
                    // Si on a déjà des images et qu'on trouve une manquante, arrêter
                    break;
                }
            }

            if (validImages.length === 0) {
                setImages(['/images/housedefault.png']);
            } else {
                setImages(validImages);
            }
        };

        // Fonction utilitaire pour vérifier si une image existe
        const imageExists = (url: string): Promise<boolean> => {
            return new Promise((resolve) => {
                const timeout = setTimeout(() => resolve(false), 2000);
                const img = new Image();
                img.onload = () => {
                    clearTimeout(timeout);
                    resolve(true);
                };
                img.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                };
                img.src = url;
            });
        };

        // Précharger l'image suivante pour une navigation plus fluide
        const preloadImage = (src: string) => {
            if (src && src !== '/images/housedefault.png') {
                const img = new Image();
                img.src = src;
            }
        };

        // Navigation avec préchargement
        const nextImage = () => {
            if (images.length === 0) return;
            const nextIndex = (currentImageIndex + 1) % images.length;
            setCurrentImageIndex(nextIndex);
            setImageLoaded(false);
            // Précharger l'image suivante
            const nextNextIndex = (nextIndex + 1) % images.length;
            if (images[nextNextIndex]) {
                preloadImage(images[nextNextIndex]);
            }
        };

        const prevImage = () => {
            if (images.length === 0) return;
            const prevIndex = (currentImageIndex - 1 + images.length) % images.length;
            setCurrentImageIndex(prevIndex);
            setImageLoaded(false);
            // Précharger l'image précédente
            const prevPrevIndex = (prevIndex - 1 + images.length) % images.length;
            if (images[prevPrevIndex]) {
                preloadImage(images[prevPrevIndex]);
            }
        };

        // Précharger la première image quand le modal s'ouvre
        useEffect(() => {
            if (images.length > 0 && images[0]) {
                preloadImage(images[0]);
                if (images[1]) {
                    preloadImage(images[1]);
                }
            }
        }, [images]);

        // OUVERTURE DU MODAL - UNIQUEMENT pour voir les détails
        const openAppartementModal = (appartement: Appartement, e: React.MouseEvent) => {
            e.stopPropagation();
            setSelectedAppartementForModal(appartement);
            loadAppartementImages(appartement);
        };

        // SÉLECTION DE L'APPARTEMENT - depuis le modal seulement
        const handleSelectFromModal = () => {
            if (selectedAppartementForModal) {
                setAppartementChoisi(selectedAppartementForModal);
                setSelectedAppartementForModal(null);
            }
        };

        // Composant Modal de détails
        const AppartementDetailsModal = () => {
            if (!selectedAppartementForModal) return null;

            return (
                <div
                    className="modal show d-block"
                    style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1050 }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setSelectedAppartementForModal(null);
                        }
                    }}
                >
                    <div className="modal-dialog modal-lg modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header" style={{ backgroundColor: '#009bb4', color: 'white' }}>
                                <h5 className="modal-title">
                                    <BiBed className="me-2" />
                                    Détails - {selectedAppartementForModal.numeroAppartement}
                                </h5>
                                <button
                                    type="button"
                                    className="btn-close btn-close-white"
                                    onClick={() => setSelectedAppartementForModal(null)}
                                />
                            </div>

                            <div className="modal-body">
                                {/* Carousel d'images avec hauteur fixe */}
                                <div className="position-relative mb-4">
                                    {loadingImages ? (
                                        <div
                                            className="text-center py-5 d-flex flex-column justify-content-center align-items-center"
                                            style={{ minHeight: '300px' }}
                                        >
                                            <div className="spinner-border text-primary" role="status">
                                                <span className="visually-hidden">Chargement...</span>
                                            </div>
                                            <p className="mt-2">Chargement des images...</p>
                                        </div>
                                    ) : (
                                        <>
                                            <div
                                                className=""
                                                style={{
                                                    position: 'relative',
                                                    height: '300px',        // hauteur fixe au lieu de minHeight
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    backgroundColor: '#f8f9fa',
                                                    borderRadius: '8px',
                                                    overflow: 'hidden'      // ✅ coupe tout ce qui dépasse
                                                }}
                                            >
                                                {!imageLoaded && (
                                                    <div
                                                        className="position-absolute d-flex justify-content-center align-items-center"
                                                        style={{
                                                            top: 0, left: 0, right: 0, bottom: 0,
                                                            backgroundColor: '#f8f9fa',
                                                            zIndex: 1
                                                        }}
                                                    >
                                                        <div className="spinner-border text-primary" role="status">
                                                            <span className="visually-hidden">Chargement...</span>
                                                        </div>
                                                    </div>
                                                )}
                                                <div className="image-container"
                                                    style={{
                                                        width: '100%',
                                                        height: '100%',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center'
                                                    }}>
                                                    <img
                                                        src={images[currentImageIndex]}
                                                        alt={`${selectedAppartementForModal.numeroAppartement}`}
                                                        className="modal-image"
                                                        onLoad={() => setImageLoaded(true)}
                                                        onError={(e) => {
                                                            e.currentTarget.src = '/images/housedefault.png';
                                                            setImageLoaded(true);
                                                        }}
                                                        style={{
                                                            maxWidth: '100%',       // ✅ ne dépasse pas la largeur du conteneur
                                                            maxHeight: '100%',      // ✅ ne dépasse pas la hauteur du conteneur
                                                            width: 'auto',
                                                            height: 'auto',
                                                            objectFit: 'contain',   // ✅ garde les proportions sans déformer
                                                            borderRadius: '8px'
                                                        }}
                                                    />
                                                </div>

                                                {images.length > 1 && (
                                                    <>
                                                        <button
                                                            className="carousel-control-prev"
                                                            onClick={prevImage}
                                                            style={{
                                                                position: 'absolute',
                                                                left: '10px',
                                                                top: '50%',
                                                                transform: 'translateY(-50%)',
                                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                                border: 'none',
                                                                borderRadius: '50%',
                                                                width: '40px',
                                                                height: '40px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                color: 'white',
                                                                cursor: 'pointer',
                                                                zIndex: 2,
                                                                transition: 'background-color 0.2s'
                                                            }}
                                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.8)'}
                                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.5)'}
                                                        >
                                                            <i className="bi bi-chevron-left" style={{ fontSize: '24px' }}></i>
                                                        </button>
                                                        <button
                                                            className="carousel-control-next"
                                                            onClick={nextImage}
                                                            style={{
                                                                position: 'absolute',
                                                                right: '10px',
                                                                top: '50%',
                                                                transform: 'translateY(-50%)',
                                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                                border: 'none',
                                                                borderRadius: '50%',
                                                                width: '40px',
                                                                height: '40px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                color: 'white',
                                                                cursor: 'pointer',
                                                                zIndex: 2,
                                                                transition: 'background-color 0.2s'
                                                            }}
                                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.8)'}
                                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.5)'}
                                                        >
                                                            <i className="bi bi-chevron-right" style={{ fontSize: '24px' }}></i>
                                                        </button>
                                                    </>
                                                )}
                                            </div>

                                            {/* Indicateurs de pagination */}
                                            {images.length > 1 && (
                                                <div className="text-center mt-3">
                                                    <div className="mt-2">
                                                        {images.map((_, idx) => (
                                                            <span
                                                                key={idx}
                                                                onClick={() => {
                                                                    setCurrentImageIndex(idx);
                                                                    setImageLoaded(false);
                                                                }}
                                                                style={{
                                                                    display: 'inline-block',
                                                                    width: '8px',
                                                                    height: '8px',
                                                                    borderRadius: '50%',
                                                                    backgroundColor: currentImageIndex === idx ? '#009bb4' : '#ccc',
                                                                    margin: '0 4px',
                                                                    cursor: 'pointer',
                                                                    transition: 'background-color 0.2s'
                                                                }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Informations détaillées en DEUX COLONNES */}
                                <div className="row g-3 mb-4">
                                    {/* Colonne 1 */}
                                    <div className="col-md-6">
                                        <div className="border rounded p-3 h-100">
                                            <h6 className="fw-bold mb-3" style={{ color: '#009bb4', borderBottom: '2px solid #009bb4', paddingBottom: '8px' }}>
                                                <i className="bi bi-info-circle me-2"></i>
                                                Caractéristiques
                                            </h6>
                                            <table className="table table-sm table-borderless mb-0">
                                                <tbody>
                                                    <tr>
                                                        <td className="text-muted ps-0">Numéro :</td>
                                                        <td className="fw-bold">{selectedAppartementForModal.numeroAppartement}</td>
                                                    </tr>
                                                    <tr>
                                                        <td className="text-muted ps-0">Capacité :</td>
                                                        <td className="fw-bold">{selectedAppartementForModal.nbPlaces} personnes</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Colonne 2 */}
                                    <div className="col-md-6">
                                        <div className="border rounded p-3 h-100">
                                            <h6 className="fw-bold mb-3" style={{ color: '#009bb4', borderBottom: '2px solid #009bb4', paddingBottom: '8px' }}>
                                                <i className="bi bi-cash-stack me-2"></i>
                                                Tarifs
                                            </h6>
                                            <table className="table table-sm table-borderless mb-0">
                                                <tbody>
                                                    <tr>
                                                        <td className="text-muted ps-0">Prix par nuitée :</td>
                                                        <td className="fw-bold text-success">{formatMontant(selectedAppartementForModal.prixHauteSaison!)}</td>
                                                    </tr>
                                                    <tr>
                                                        <td className="text-muted ps-0">Total pour 7 nuitées :</td>
                                                        <td className="fw-bold text-success">{formatMontant(selectedAppartementForModal.prixHauteSaison! * 7)}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>

                                {/* Descriptif */}
                                {selectedAppartementForModal.description && (
                                    <div className="mt-3 border rounded p-3">
                                        <h6 className="fw-bold mb-3" style={{ color: '#009bb4', borderBottom: '2px solid #009bb4', paddingBottom: '8px' }}>
                                            <i className="bi bi-file-text me-2"></i>
                                            Descriptif
                                        </h6>
                                        <div
                                            className="p-3 "
                                            style={{ backgroundColor: '#fff', lineHeight: '1.6' }}
                                            dangerouslySetInnerHTML={{ __html: selectedAppartementForModal.description }}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="modal-footer">
                                <button
                                    className="btn btn-outline-secondary"
                                    onClick={() => setSelectedAppartementForModal(null)}
                                >
                                    Fermer
                                </button>
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSelectFromModal}
                                >
                                    <BiCheckCircle className="me-2" />
                                    Réserver cet appartement
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            );
        };

        return (
            <>
                <div className="card">
                    <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                        <h5 className="mb-0 d-flex align-items-center">
                            <BiBed className="me-2" />
                            Choisissez votre appartement
                        </h5>
                        <div className="d-flex gap-2">
                            <button className="btn btn-outline-secondary" onClick={prevStep}>
                                <BiArrowBack className="me-2" />
                                Précédent
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={passerALaValidation}
                            // disabled={!appartementChoisi}
                            >
                                Continuer
                                <i className="bi bi-arrow-right ms-2"></i>
                            </button>
                        </div>
                    </div>

                    <div className="card-body">
                        {/* Informations récapitulatives */}
                        <div className="alert alert-success mb-4">
                            {centre.typeLogement === "Centre estivage" ? (
                                <div className="d-flex align-items-center">
                                    <BiBuilding className="me-2" size={20} />
                                    <strong>Centre attribué :</strong>
                                    <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                                </div>
                            ) : (
                                <div className="d-flex align-items-center">
                                    <BiBuilding className="me-2" size={20} />
                                    <strong>Location attribuée :</strong>
                                    <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                                </div>
                            )}
                        </div>

                        <div className="alert alert-info mb-4">
                            <BiInfoCircle className="me-2" />
                            <strong>Nombre de personnes :</strong> {nbPersonnes} personnes -
                            <strong className="ms-1">  {formatDate(periode?.dateEntree!)} -  {formatDate(periode?.dateDepart!)}</strong>
                            ({periode?.libelle})
                        </div>

                        {appartementsDisponibles.length === 0 ? (
                            <div className="text-center py-5">
                                <BiX size={48} className="text-warning mb-3" />
                                <h5>Aucun appartement disponible</h5>
                                <p className="text-muted">
                                    Aucun appartement ne correspond à vos critères pour cette période.
                                </p>
                                <button className="btn btn-primary mt-3" onClick={prevStep}>
                                    Modifier vos critères
                                </button>
                            </div>
                        ) : (
                            <div className="row">
                                {appartementsDisponibles.map(appart => (
                                    <div key={appart.id} className="col-md-6 mb-3">
                                        <div
                                            className={`choice-app-item p-3 border rounded position-relative
                                                            ${appartementChoisi?.id === appart.id
                                                    ? 'border-success bg-success bg-opacity-10'
                                                    : ''}`}
                                            style={{
                                                // Appliquer le gris UNIQUEMENT si un appartement est choisi ET que ce n'est pas celui-ci
                                                opacity: appartementChoisi && appartementChoisi.id !== appart.id ? 0.5 : 1,
                                                filter: appartementChoisi && appartementChoisi.id !== appart.id ? 'grayscale(0.3)' : 'none',
                                                transition: 'all 0.3s ease',
                                                cursor: appartementChoisi && appartementChoisi.id !== appart.id ? 'not-allowed' : 'pointer'
                                            }}
                                        // onClick={() => setAppartementChoisi(appart)} // ← Sélection directe par clic sur la carte
                                        >
                                            {appartementChoisi?.id === appart.id && (
                                                <div className="position-absolute top-0 end-0 mt-2 me-2">
                                                    <BiCheckCircle className="text-success" size={24} />
                                                </div>
                                            )}
                                            <div className="d-flex justify-content-center align-items-center mb-2">
                                                <h6 className="mb-0 fw-bold me-4">{appart.numeroAppartement} : {appart.nbPlaces} personnes</h6>

                                            </div>
                                            <div className="d-flex justify-content-between align-items-center">
                                                <span className="fw-bold text-success me-4">
                                                    {formatMontant(appart?.prixHauteSaison!)} / nuitée
                                                </span>
                                                <span className="text-muted small me-4">
                                                    Total: {formatMontant(appart?.prixHauteSaison! * 7)} (7 nuitées)
                                                </span>
                                            </div>

                                            {/* Bouton Voir détails - UNIQUEMENT pour ouvrir le modal */}
                                            <div className="mt-2 d-flex justify-content-center align-items-center">
                                                <button
                                                    className="btn btn-sm btn-primary"
                                                    onClick={(e) => openAppartementModal(appart, e)}
                                                >
                                                    {/* <i className="bi bi-eye me-1"></i> */}
                                                    {appartementChoisi?.id === appart.id ? 'Voir détails' : 'Choisir cet appartement'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Modal de détails - UNIQUEMENT pour visualisation */}
                <AppartementDetailsModal />
            </>
        );
    };

    // ÉTAPE 3: Services additionnels
    const Step3Services = () => {
        const periode = periodes.find(p => p.id === periodeChoisie);
        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiReceipt className="me-2" />
                        Services additionnels
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Précédent
                        </button>
                        <button className="btn btn-primary" onClick={validateStep3}>
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    {/* SPAN indiquant le centre/location attribué */}
                    <div className="alert alert-success mb-4">
                        {centre.typeLogement === "Centre estivage" ? (
                            <div className="d-flex align-items-center">
                                <BiBuilding className="me-2" size={20} />
                                <strong>Centre attribué :</strong>
                                <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                            </div>
                        ) : (
                            <div className="d-flex align-items-center">
                                <BiBuilding className="me-2" size={20} />
                                <strong>Location attribuée :</strong>
                                <span className="ms-2">{centre.nom} - {centre.ville}, {centre.region}</span>
                            </div>
                        )}
                    </div>
                    <div className="alert alert-info mb-4">
                        <BiInfoCircle className="me-2" />
                        <strong> Appartement choisi :</strong>  {appartementChoisi?.numeroAppartement} -   <p className="fw-bold mb-0">  {formatDate(periode?.dateEntree!)} - {formatDate(periode?.dateDepart!)}</p>
                        ({periode?.libelle} ) - <strong>Nombre de personnes :</strong> {nbPersonnes} personnes

                    </div>

                    {centre.serviceNettoyage && centre.montantNettoyage ? (
                        <div className="service-card p-4 border rounded-3 bg-white">
                            <div className="d-flex gap-3">
                                <div className="checkbox-wrapper">
                                    <input
                                        type="checkbox"
                                        className="form-checknput"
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
                                                Ce service comprend uniquement le changement de draps et nettoyage des chambres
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
        )
    };

    // ÉTAPE 4: Récapitulatif - AMÉLIORÉ EN 2 COLONNES
    const Step4Recapitulatif = () => {
        const periode = periodes.find(p => p.id === periodeChoisie);
        const total = calculerTotal();
        const prixBase = appartementChoisi?.prixHauteSaison! * 7;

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
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body p-4">
                    <div className="row g-4">
                        <div className="col-md-6 d-flex">
                            <div className="recap-card flex-fill">
                                <h6 className="fw-semibold mb-3">
                                    <BiBed className="me-2" />
                                    {appartementChoisi?.numeroAppartement}
                                </h6>

                                <div className="mt-auto">
                                    <div className="d-flex justify-content-between">
                                        <span className="text-muted small">Prix par nuitée:</span>
                                        <span className="fw-semibold">
                                            {formatMontant(appartementChoisi?.prixHauteSaison!)}
                                        </span>
                                    </div>

                                    <div className="d-flex justify-content-between mt-1">
                                        <span className="text-muted small">Prix pour 7 nuitées:</span>
                                        <span className="fw-semibold text-success">
                                            {formatMontant(prixBase)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 d-flex">
                            <div className="recap-card recap-total flex-fill">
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
                        <div className="col-md-6 d-flex">
                            <div className="recap-card flex-fill">
                                <h6 className="fw-semibold mb-3">
                                    <BiBuilding className="me-2" />
                                    {centre.typeLogement === "Centre estivage"
                                        ? "Centre d'estivage"
                                        : centre.typeLogement === "Location"
                                            ? "Location"
                                            : ""}
                                </h6>
                                <p className="fw-bold mb-2">{centre.nom}</p>
                                <p className="text-muted small mb-0">
                                    {centre.ville}, {centre.region}
                                </p>
                            </div>
                        </div>

                        <div className="col-md-6 d-flex">
                            <div className="recap-card flex-fill">
                                <h6 className="fw-semibold mb-3">
                                    <BiCalendar className="me-2" />
                                    Période choisie
                                </h6>
                                <p className="fw-bold mb-1">
                                    Date d'arrivée : {formatDate(periode?.dateEntree!)}
                                </p>
                                <p className="fw-bold mb-1">
                                    Date de départ : {formatDate(periode?.dateDepart!)}
                                </p>
                            </div>
                        </div>

                        {/* ===== Ligne 2 ===== */}
                        <div className="col-md-6 d-flex">
                            <div className="recap-card flex-fill">
                                <h6 className="fw-semibold mb-3">
                                    <BiUser className="me-2" />
                                    Nombre de personnes
                                </h6>
                                <p className="fw-bold mb-0">
                                    {nbPersonnes} personne{nbPersonnes > 1 ? 's' : ''}
                                </p>
                            </div>
                        </div>

                        <div className="col-md-6 d-flex">
                            <div className="recap-card flex-fill">
                                <h6 className="fw-semibold mb-3">
                                    <BiReceipt className="me-2" />
                                    Services additionnels
                                </h6>

                                <div className="d-flex justify-content-between">
                                    <span className="text-muted small">Service de nettoyage</span>
                                    <span className="fw-semibold text-success">
                                        {avecNettoyage && centre.montantNettoyage
                                            ? formatMontant(centre.montantNettoyage)
                                            : 'Non sélectionné'}
                                    </span>
                                </div>
                            </div>
                        </div>





                    </div>
                </div>
            </div>
        );
    };
    // ÉTAPE 5: Validation finale (inchangée, gardée comme avant)
    const Step5Validation = () => {
        const periode = periodes.find(p => p.id === periodeChoisie);

        return (
            <div className="card border-0 shadow-sm">
                {showFinalConfirmation && (
                    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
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
                                    <div className="alert bg-light border-light mb-4">
                                        <h6 className="alert-heading">Action irréversible</h6>

                                        <p className="mb-0">
                                            Une fois validée, votre réservation sera immédiatement enregistrée et payée.
                                        </p>
                                    </div>

                                    <h6 className="fw-bold mb-3">Récapitulatif :</h6>
                                    <ul className="list-unstyled">
                                        <li className="mb-2"><BiCheck className="text-success me-2" />{centre.nom}</li>
                                        <li className="mb-2"><BiCheck className="text-success me-2" />{periode?.libelle}</li>
                                        <li className="mb-2"><BiCheck className="text-success me-2" /> {appartementChoisi?.numeroAppartement} - {appartementChoisi?.nbPlaces} personnes</li>
                                        {avecNettoyage && <li className="mb-2"><BiCheck className="text-success me-2" />Service de nettoyage</li>}
                                    </ul>

                                    <div className="bg-light p-3 rounded">
                                        <div className="d-flex justify-content-between">
                                            <span className="fw-bold">Total à payer :</span>
                                            <span className="fw-bold text-success fs-5">{formatMontant(calculerTotal())}</span>
                                        </div>
                                        {/* <p className="text-muted small mt-2 mb-0">
                                            <BiCreditCard className="me-1" />
                                            Le montant sera payé par carte bancaire
                                        </p> */}
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        className="btn btn-outline-secondary"
                                        onClick={() => setShowFinalConfirmation(false)}
                                    >
                                        Annuler
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={validerReservation}
                                        disabled={saving}
                                    >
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
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Enregistrement...
                                </>
                            ) : (
                                <>
                                    <BiCreditCard className="me-2" />
                                    Confirmer et passer au paiement
                                </>
                            )}
                        </button>
                    </div>
                </div>

                <div className="card-body p-4">
                    <div className="bg-light bg-opacity-50 rounded-4 p-4 mb-4">
                        <div className="form-check">
                            <input
                                className="form-check-input"
                                type="checkbox"
                                id="validationCheck"
                                checked={conditionsAcceptees}
                                onChange={(e) => setConditionsAcceptees(e.target.checked)}
                                style={{ width: '20px', height: '20px' }}
                            />
                            <label className="form-check-label ms-2" htmlFor="validationCheck">
                                <strong>Je déclare sur l’honneur avoir lu et accepté le règlement intérieur relatif au centre d’estivage FOS-MEF. J’autorise également la Fondation à précompter les dégâts inferieurs à 1000 dhs de ma prime, ainsi que de précompter de ma prime les montants supérieurs à 1000 dhs en cas de dégâts majeurs constatés et approuvés par moi-même et par la société de gestion déléguée sur place moyennant un PV de constatation dûment signé par les deux parties et approuvé par la Fondation.</strong>
                                <div className="d-flex justify-content-start align-items-center mt-2">
                                    <img src="/images/logo_cmi.png" alt="Logo CMI" className="" style={{ width: "70px", objectFit: "contain" }} />
                                    <img src="/images/secure_code_logo.png" alt="MasterCard" className="" style={{ width: "70px", objectFit: "contain" }} />
                                    <img src="/images/tn_verified_by_visa.png" alt="Visa" className="" style={{ width: "70px", objectFit: "contain" }} />
                                </div>
                                J'ai lu et compris <a href="/cgv.html" target="_blank" rel="noopener noreferrer">
                                    le contrat de vente
                                </a>
                            </label>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // ÉTAPE 6: Confirmation de réservation (inchangée)
    const Step6Confirmation = () => (
        <div className="card border-0 shadow-sm">
            <div className="card-body text-center py-5">
                <div className="mb-4">
                    <BiCheckCircle size={80} className="text-success" />
                </div>
                <h2 className="text-success mb-3">Réservation confirmée et payée !</h2>

                <button
                    className="btn btn-primary btn-lg mt-3"
                    onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                >
                    <BiHome className="me-2" />
                    Retour à l'accueil
                </button>
            </div>
        </div>
    );

    return (
        <div className="dossier-estivage-flow">
            <div className="container py-4">
                {currentStep !== 6 && (
                    <div className="step-indicator">
                        <div className="steps-container">
                            {steps.map((step, index) => {
                                const isAccessible =
                                    (step.id === 1 && step1Enabled) ||
                                    (step.id === 2 && step2Enabled) ||
                                    (step.id === 3 && step3Enabled) ||
                                    (step.id === 4 && step4Enabled) ||
                                    (step.id === 5 && step5Enabled);

                                return (
                                    <React.Fragment key={step.id}>
                                        <div
                                            className={`step-item ${currentStep >= step.id ? 'active' : ''} ${isAccessible ? '' : 'disabled'}`}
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
                )}

                <div className="form-section">
                    {currentStep === 1 && <Step1PeriodePersonnes />}
                    {currentStep === 2 && <Step2ChoixAppartement />}
                    {currentStep === 3 && <Step3Services />}
                    {currentStep === 4 && <Step4Recapitulatif />}
                    {currentStep === 5 && <Step5Validation />}
                    {currentStep === 6 && <Step6Confirmation />}
                </div>
            </div>

            <AlertModal
                isOpen={showAlert}
                onClose={() => setShowAlert(false)}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type as any}
                confirmText="Fermer"
            />
        </div>
    );
};

export default EstivageReservationFlow;
