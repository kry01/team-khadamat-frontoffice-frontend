import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    BiArrowBack, BiCheck, BiInfoCircle, BiBuilding, BiReceipt,
    BiListCheck, BiCalendar, BiHome, BiCheckCircle,
    BiX, BiBed, BiCreditCard, BiUser, BiSearch,
    BiCalendarEvent, BiUserPlus, BiEnvelope, BiIdCard, BiPhone
} from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import CentreEstivageApi from '../api/CentreEstivageApi';
import '../css/DossierEstivageFlow.css';
import '../css/EstivageReservationFlow.css';
import { CentreEstivage } from '../model/CentreEstivage';
import { Appartement } from '../model/Appartement';
import AppartementApi from '../api/AppartementApi';
import { useAuth } from '../contexts/AuthContext';
import PaiementApi from '../api/PaymentApi';
import { DossierEstivageHorsEteApi } from '../api/DossierEstivageHorsEteApi';
import { DossierEstivageHorsEte } from '../model/DossierEstivageHorsEte';
import EstivagePrestationApi from '../api/EstivagePrestationApi';
import { EstivagePrestation } from '../model/EstivagePrestation';
import { ReservationHorsEteApi } from '../api/ReservationHorsEteApi';
import AdherentApi from '../api/AdherentApi';
import { Adherent } from '../model/Adherent';
import VacanceApi, { Vacance } from '../api/VacanceApi';

interface EstivageHorsEteReservationFlowProps {
    prestationId?: number;
    templateId?: string;
}

const EstivageHorsEteReservationFlow: React.FC<EstivageHorsEteReservationFlowProps> = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isAuthenticated, logout } = useAuth();
    const {
        templateId: locationTemplateId,
    } = location.state || {};

    const prestationId = location.state?.prestationId || 0;
    const templateId = locationTemplateId || '';
    const matricule = user?.matricule;

    // États du flow
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(true);
    const [centres, setCentres] = useState<CentreEstivage[]>([]);
    const [centreChoisi, setCentreChoisi] = useState<CentreEstivage | null>(null);
    const [appartements, setAppartements] = useState<Appartement[]>([]);

    // Données de réservation
    const [dateEntree, setDateEntree] = useState<string>('');
    const [dateDepart, setDateDepart] = useState<string>('');
    const [nbPersonnes, setNbPersonnes] = useState<number>(0);
    const [appartementsDisponibles, setAppartementsDisponibles] = useState<Appartement[]>([]);
    const [appartementChoisi, setAppartementChoisi] = useState<Appartement | null>(null);
    const [avecNettoyage, setAvecNettoyage] = useState(false);
    const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
    const [rechercheEffectuee, setRechercheEffectuee] = useState(false);
    const [vacances, setVacances] = useState<Vacance[]>([]);

    // États pour le dossier
    const [dossier, setDossier] = useState<DossierEstivageHorsEte | null>(null);
    const [prestation, setPrestation] = useState<EstivagePrestation>({});

    // États pour la réservation
    const [reservationEnCours, setReservationEnCours] = useState<any>(null);
    const [paiementEnCours, setPaiementEnCours] = useState(false);
    const [reservationCreee, setReservationCreee] = useState<any>(null);
    const [adherent, setAdherent] = useState<Adherent | null>(null);

    // États pour les alertes
    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: '',
        message: '',
        type: 'info' as 'info' | 'warning' | 'success' | 'error',
    });

    // États pour la confirmation finale
    const [showFinalConfirmation, setShowFinalConfirmation] = useState(false);
    const [saving, setSaving] = useState(false);

    // États pour les étapes accessibles
    const [step1Enabled, setStep1Enabled] = useState(true);
    const [step2Enabled, setStep2Enabled] = useState(false);
    const [step3Enabled, setStep3Enabled] = useState(false);
    const [step4Enabled, setStep4Enabled] = useState(false);
    const [step5Enabled, setStep5Enabled] = useState(false);

    // Définition des étapes
    const steps = [
        { id: 1, icon: <BiBuilding />, title: 'Centre' },
        { id: 2, icon: <BiCalendarEvent />, title: 'Séjour' },
        { id: 3, icon: <BiBed />, title: 'Appartement' },
        { id: 4, icon: <BiReceipt />, title: 'Services' },
        { id: 5, icon: <BiListCheck />, title: 'Récapitulatif' },
        { id: 6, icon: <BiCheckCircle />, title: 'Validation' }
    ];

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
    // Charger les centres disponibles
    useEffect(() => {
        chargerCentres();
        chargerAdherent();
        chargerVacances();

        if (prestationId && prestationId > 0) {
            chargerPrestation();
        }
    }, []);
    // console.log(adherent);

    // console.log('prestation:', prestation);
    // console.log('dateDebut:', prestation?.dateDebut, 'dateFin:', prestation?.dateFin);
    // console.log('dateEntree:', dateEntree, 'dateDepart:', dateDepart);

    // Bornes de dates calculées à partir de la prestation + fenêtre de réservation de 2 mois
    const dateBounds = React.useMemo(() => {
        const today = new Date();
        today.setHours(1, 0, 0, 0);

        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const dansDeuxMois = new Date(today);
        const maxMoisReservation = prestation?.maxMoisReservation ?? 1;
        dansDeuxMois.setDate(dansDeuxMois.getDate() + maxMoisReservation * 30); // Approximation en jours

        const dateDebutPrestation = prestation?.dateDebut ? new Date(prestation.dateDebut) : null;
        const dateFinPrestation = prestation?.dateFin ? new Date(prestation.dateFin) : null;

        // borne min : le plus tard entre demain et le début de la prestation
        const minEntree = dateDebutPrestation && dateDebutPrestation > tomorrow
            ? dateDebutPrestation
            : tomorrow;

        // borne max : le plus tôt entre aujourd'hui+2 mois et la fin de la prestation
        const maxEntree = dateFinPrestation && dateFinPrestation < dansDeuxMois
            ? dateFinPrestation
            : dansDeuxMois;

        const maxDepartDate = dateFinPrestation && dateFinPrestation < dansDeuxMois
            ? dateFinPrestation
            : dansDeuxMois;

        return {
            minEntree: minEntree.toISOString().split('T')[0],
            maxEntree: maxEntree.toISOString().split('T')[0],
            maxDepart: maxDepartDate.toISOString().split('T')[0],
        };
    }, [prestation]);

    const chargerCentres = async () => {
        setLoading(true);
        try {
            const response = await CentreEstivageApi.getCentresDisponibles();
            setCentres(response.data);

        } catch (error) {
            console.error("Erreur chargement centres", error);
            showAlertModal('Erreur', 'Impossible de charger les centres disponibles', 'error');
        } finally {
            setLoading(false);
        }
    };

    const chargerPrestation = async () => {
        try {
            const res = await EstivagePrestationApi.getEstivagePrestationById(prestationId || 0);
            setPrestation(res.data);
        } catch (error) {
            console.error('Erreur chargement prestation'
                // , error
            );
        }
    };
    const chargerAdherent = async () => {
        try {
            const adherentRes = await AdherentApi.getAdherentByNumPpr(matricule);
            setAdherent(adherentRes.data);
        } catch (error) {
            console.error('Erreur chargement adherent', error);
        }
    };

    useEffect(() => {
        if (prestation.pourcentDiminutionRet === undefined) {
            chargerPrestation();
        }
    }, [prestation.pourcentDiminutionRet]);

    useEffect(() => {
        if (adherent?.position?.type === undefined) {
            chargerAdherent();
        }
    }, [adherent?.position?.type]);

    const chargerVacances = async () => {
        try {
            const res = await VacanceApi.getVacances();
            setVacances(res.data);
        } catch (error) {
            console.error('Erreur chargement vacances', error);
        }
    };
    const chargerAppartements = async (centreId: number) => {
        try {
            const response = await AppartementApi.getByCentreEstivage(centreId);
            setAppartements(response.data.filter((appart: Appartement) => appart.disponible));
        } catch (error) {
            console.error("Erreur chargement appartements", error);
        }
    };

    // Calculer le nombre de nuits entre deux dates
    const calculerNbNuits = (dateEntreeStr: string, dateDepartStr: string): number => {
        const entree = new Date(dateEntreeStr);
        const depart = new Date(dateDepartStr);
        const diffTime = Math.abs(depart.getTime() - entree.getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    };

    // Vérifier la disponibilité des appartements
    const verifierDisponibilite = async (appartementId: number, dateEntree: string, dateDepart: string): Promise<boolean> => {
        try {
            // Appel API pour vérifier la disponibilité
            const response = await ReservationHorsEteApi.checkDisponibiliteParDates(appartementId, dateEntree, dateDepart);
            const data = await response.data;
            return data;
        } catch (error) {
            console.error("Erreur vérification disponibilité", error);
            return false;
        }
    };
    const estAdherentRetraite = (): boolean => {
        // À adapter selon le modèle Adherent réel, ex :
        return adherent?.position?.type?.toLocaleLowerCase() === 'ret';
    };

    const estEnPeriodeVacances = (date: Date): boolean => {
        return vacances.some(v => {
            const debut = new Date(v.dateDebut);
            const fin = new Date(v.dateFin);
            return date >= debut && date < fin;
        });
    };

    const calculerPrixNuit = (date: Date, prixBase: number): number => {
        const estRetraite = estAdherentRetraite();
        const pourcent = prestation?.pourcentDiminutionRet;
        // console.log(`Calcul prix nuit pour le ${date.toDateString()}: estRetraite=${estRetraite}, pourcent=${pourcent}`);
        if (!estRetraite || !pourcent) return prixBase;
        if (estEnPeriodeVacances(date)) return prixBase;

        const jour = date.getDay();
        const estWeekend = jour === 5 || jour === 6;
        const joursEligibles = !estWeekend;
        // console.log(`Date: ${date.toDateString()}, Est weekend: ${estWeekend}, Jours éligibles pour réduction: ${joursEligibles}`);
        // console.log(`Prix base: ${prixBase}, Pourcentage réduction: ${pourcent}%, Prix final: ${joursEligibles ? prixBase * (1 - pourcent / 100) : prixBase}`);
        return joursEligibles ? prixBase * (1 - pourcent / 100) : prixBase;
    };

    // Filtrer les appartements disponibles
    useEffect(() => {
        const filtrerAppartementsDisponibles = async () => {
            if (dateEntree && dateDepart && appartements.length > 0 && nbPersonnes > 0) {
                const disponibles: Appartement[] = [];

                const entree = new Date(dateEntree);
                const depart = new Date(dateDepart);

                if (depart <= entree) {
                    showAlertModal('Dates invalides', 'La Date de sortie doit être postérieure à la date d\'entrée.', 'warning');
                    return;
                }
                if (dateBounds.maxEntree && dateEntree > dateBounds.maxEntree) {
                    showAlertModal('Date invalide', `La réservation n'est possible que jusqu'au ${formatDate(dateBounds.maxEntree)}.`, 'warning');
                    return;
                }
                if (dateBounds.minEntree && dateEntree < dateBounds.minEntree) {
                    showAlertModal('Date invalide', `La réservation n'est possible qu'à partir du ${formatDate(dateBounds.minEntree)}.`, 'warning');
                    return;
                }
                const nbNuits = calculerNbNuits(dateEntree, dateDepart);
                if (nbNuits < 1) {
                    showAlertModal('Séjour trop court', 'Le séjour minimum est de 1 nuitée.', 'warning');
                    return;
                }

                for (const app of appartements) {
                    if (app.nbPlaces !== nbPersonnes) continue;

                    const estDisponible = await verifierDisponibilite(app.id!, dateEntree, dateDepart);
                    if (estDisponible) {
                        disponibles.push(app);
                    }
                }

                setAppartementsDisponibles(disponibles);
                setRechercheEffectuee(true);
            }
        };

        filtrerAppartementsDisponibles();
    }, [dateEntree, dateDepart, nbPersonnes, appartements]);

    // Activer/désactiver les étapes
    useEffect(() => {
        if (centreChoisi) {
            setStep2Enabled(true);
        }
    }, [centreChoisi]);

    useEffect(() => {
        if (dateEntree && dateDepart && nbPersonnes > 0) {
            const entree = new Date(dateEntree);
            const depart = new Date(dateDepart);
            if (depart > entree) {
                setStep3Enabled(true);
            }
        }
    }, [dateEntree, dateDepart, nbPersonnes]);

    useEffect(() => {
        if (appartementChoisi) {
            setStep4Enabled(true);
        }
    }, [appartementChoisi]);

    // Calcul du total
    const calculerTotal = (): number => {
        let total = 0;
        if (appartementChoisi && dateEntree && dateDepart) {
            total = calculerTotalAppartementNuits(appartementChoisi.prix2!, dateEntree, dateDepart);

            if (avecNettoyage && centreChoisi?.serviceNettoyage && centreChoisi.montantNettoyage) {
                total += centreChoisi.montantNettoyage;
            }
        }
        return total;
    };
    const formatMontant = (montant: number): string => {
        return montant.toLocaleString('fr-FR') + ' Dhs';
    };

    const formatDate = (dateStr: string): string => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const showAlertModal = (title: string, message: string, type: 'info' | 'warning' | 'success' | 'error') => {
        setAlertConfig({ title, message, type });
        setShowAlert(true);
    };
    // console.log('prestationId:', prestationId, 'templateId:', templateId, 'matricule:', matricule);
    // console.log('adherent:', adherent);

    // Navigation
    const nextStep = () => {
        if (currentStep < steps.length) {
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

    // // Créer le dossier et la réservation
    // const creerDossierEtReservation = async () => {
    //     if (!appartementChoisi || !dateEntree || !dateDepart) {
    //         showAlertModal('Erreur', 'Données de réservation incomplètes', 'error');
    //         return null;
    //     }

    //     setSaving(true);
    //     try {
    //         // 1. Créer le dossier
    //         const dossierData = {
    //             matricule: Number(matricule),
    //             adherentId: adherent?.id?.toString() || '',
    //             telephone: adherent?.gsm || '',
    //             email: adherent?.email || '',
    //             nom: adherent?.nom_adherent || '',
    //             prenom: adherent?.prenom_adherent || '',
    //             nomPrenom: adherent?.nom_prenom_adherent || '',
    //             estivagePrestation: {
    //                 id: prestation?.id
    //             },
    //             // Données de réservation
    //             centreId: centreChoisi?.id,
    //             appartementId: appartementChoisi.id,
    //             dateEntree: new Date(dateEntree),
    //             dateDepart: new Date(dateDepart),
    //             nbPersonnes: nbPersonnes,
    //             serviceNettoyage: avecNettoyage,
    //             montantTotal: calculerTotal()
    //         };

    //         const dossierResponse = await DossierEstivageHorsEteApi.createDossierEstivageHorsEte(dossierData);
    //         const nouveauDossier = dossierResponse.data;
    //         setDossier(nouveauDossier);

    //         // 2. Créer la réservation
    //         const reservationData = {
    //             dossierId: nouveauDossier.id,
    //             appartementId: appartementChoisi.id,
    //             dateEntree: new Date(dateEntree),
    //             dateDepart: new Date(dateDepart),
    //             nbPlaces: nbPersonnes,
    //             serviceNettoyage: avecNettoyage,
    //             montantServiceNettoyage: avecNettoyage ? centreChoisi?.montantNettoyage || 0 : 0,
    //             montantTotal: calculerTotal(),
    //             statut: 'EN_ATTENTE',
    //             dateReservation: new Date()
    //         };

    //         const reservationResponse = await ReservationHorsEteApi.createReservationHorsEte(reservationData);


    //         if (!reservationResponse.data) {
    //             throw new Error('Erreur création réservation');
    //         }

    //         const nouvelleReservation = await reservationResponse.data;
    //         setReservationEnCours(nouvelleReservation);
    //         setShowFinalConfirmation(false);

    //         return { dossier: nouveauDossier, reservation: nouvelleReservation };

    //     } catch (error: any) {
    //         console.error('Erreur création:', error);
    //         showAlertModal(
    //             'Erreur',
    //             error.response?.data?.message || error.message || 'Erreur lors de la création',
    //             'error'
    //         );
    //         setShowFinalConfirmation(false);
    //         return null;
    //     } finally {
    //         setSaving(false);
    //     }
    // };
    const creerDossierEtReservation = async () => {
        if (!appartementChoisi || !dateEntree || !dateDepart) {
            showAlertModal('Erreur', 'Données de réservation incomplètes', 'error');
            return null;
        }

        setSaving(true);
        try {
            const requestData = {
                matricule: Number(matricule),
                adherentId: adherent?.id?.toString() || '',
                telephone: adherent?.gsm || '',
                email: adherent?.email || '',
                nom: adherent?.nom_adherent || '',
                prenom: adherent?.prenom_adherent || '',
                nomPrenom: adherent?.nom_prenom_adherent || '',
                estivagePrestation: { id: prestation?.id },
                centreId: centreChoisi?.id,
                appartementId: appartementChoisi.id,
                dateEntree: new Date(dateEntree),
                dateDepart: new Date(dateDepart),
                nbPersonnes: nbPersonnes,
                serviceNettoyage: avecNettoyage,
                montantServiceNettoyage: avecNettoyage ? centreChoisi?.montantNettoyage || 0 : 0,
                montantTotal: calculerTotal()
            };

            const response = await DossierEstivageHorsEteApi.createDossierCompletAvecReservation(requestData);

            if (!response.data) {
                throw new Error('Erreur création dossier et réservation');
            }

            const { dossier: nouveauDossier, reservation: nouvelleReservation } = response.data;

            setDossier(nouveauDossier);
            setReservationEnCours(nouvelleReservation);
            setShowFinalConfirmation(false);

            return { dossier: nouveauDossier, reservation: nouvelleReservation };

        } catch (error: any) {
            console.error('Erreur création:', error);
            const backendMessage = typeof error.response?.data === 'string'
                ? error.response.data
                : error.response?.data?.message;

            showAlertModal(
                'Erreur',
                backendMessage || error.message || 'Erreur lors de la création',
                'error'
            );
            setShowFinalConfirmation(false);
            return null;
        } finally {
            setSaving(false);
        }
    };

    const handleSelectCentre = (centre: CentreEstivage) => {
    // Même centre recliqué : on ne touche à rien
    if (centreChoisi?.id === centre.id) return;

    // Réinitialiser tout ce qui dépend du centre
    setAppartementChoisi(null);
    setAppartementsDisponibles([]);
    setAppartements([]);
    setRechercheEffectuee(false);
    setNbPersonnes(0);
    setAvecNettoyage(false);
    setStep3Enabled(false);
    setStep4Enabled(false);

    setCentreChoisi(centre);
    chargerAppartements(centre.id!);
};

    // Valider et payer
    const validerEtPayer = async () => {
        const result = await creerDossierEtReservation();
        if (!result) return;

        const { dossier, reservation } = result;
        await initierPaiement(reservation, dossier);
    };

    const initierPaiement = async (reservation: any, dossier: DossierEstivageHorsEte) => {
        setPaiementEnCours(true);
        try {
            const paiementData = {
                montant: reservation.montantTotal?.toString() || '0',
                nomPrenom: dossier.nomPrenom || '',
                email: dossier.email || '',
                matricule: matricule?.toString() || '',
                numeroDossier: dossier.numeroDossier || '',
                reservationId: reservation.id!.toString(),
                typeReservation: 'HORS_ETE',
            };

            const response = await PaiementApi.initierPaiement(paiementData);
            const { gatewayUrl, params } = response.data;

            if (!gatewayUrl) {
                throw new Error('URL de passerelle manquante');
            }

            sessionStorage.setItem('pendingReservationId', reservation.id!.toString());
            sessionStorage.setItem('templateId', templateId || '');
            sessionStorage.setItem('matricule', matricule?.toString() || '');

            const form = document.createElement('form');
            form.method = 'POST';
            form.action = gatewayUrl;
            form.style.display = 'none';

            Object.entries(params).forEach(([key, value]) => {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = key;
                input.value = value as string;
                form.appendChild(input);
            });

            document.body.appendChild(form);
            form.submit();

        } catch (error: any) {
            console.error('Erreur initiation paiement:', error);
            const backendMessage = typeof error.response?.data === 'string'
                ? error.response.data
                : error.response?.data?.message;

            showAlertModal(
                'Erreur de paiement',
                backendMessage || 'Impossible d\'initier le paiement',
                'error'
            );
            setPaiementEnCours(false);
        }
    };
    const calculerTotalAppartementNuits = (prixBase: number, dateEntreeStr: string, dateDepartStr: string): number => {
        let total = 0;
        const entree = new Date(dateEntreeStr);
        const depart = new Date(dateDepartStr);
        let courant = new Date(entree);

        while (courant < depart) {
            total += calculerPrixNuit(courant, prixBase);
            courant.setDate(courant.getDate() + 1);
        }
        return total;
    };

    // ÉTAPE 1: Choix du centre
    const Step1ChoixCentre = () => {
        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiBuilding className="me-2" />
                        Choisissez votre centre d'estivage
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>

                        <button
                            className="btn btn-primary"
                            onClick={nextStep}
                            disabled={!centreChoisi}
                        >
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    {centres.length === 0 ? (
                        <div className="text-center py-5">
                            <BiX size={48} className="text-warning mb-3" />
                            <h5>Aucun centre disponible</h5>
                            <p className="text-muted">
                                Aucun centre d'estivage n'est disponible pour la période hors été.
                            </p>
                        </div>
                    ) : (
                        <div className="row">
                            {centres.map(centre => (
                                <div key={centre.id} className="col-md-6 col-lg-4 mb-3">
                                    <div
                                        className={`choice-app-item p-3 border rounded-3 h-100 cursor-pointer position-relative
                                            ${centreChoisi?.id === centre.id
                                                ? 'border-success bg-success bg-opacity-10'
                                                : 'border-light'}`}
                                        onClick={() => handleSelectCentre(centre)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        {centreChoisi?.id === centre.id && (
                                            <div className="position-absolute top-0 end-0 mt-2 me-2">
                                                <BiCheckCircle className="text-success" size={24} />
                                            </div>
                                        )}
                                        <div className="d-flex align-items-start mb-2">
                                            <BiBuilding size={24} className="me-2 text-primary flex-shrink-0" />
                                            <div>
                                                <h6 className="mb-0 fw-bold">{centre.nom}</h6>
                                                <small className="text-muted">{centre.ville}, {centre.region}</small>
                                            </div>
                                        </div>
                                        <div className="mt-2">
                                            {/* <span className="badge bg-info me-1">{centre.typeLogement}</span> */}
                                            {centre.serviceNettoyage && (
                                                <span className="badge bg-success">Nettoyage disponible</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // ÉTAPE 2: Dates et nombre de personnes
    const Step2DatesPlaces = () => {
        // APRÈS
        const minDepartDate = dateEntree ? new Date(dateEntree) : new Date();
        minDepartDate.setDate(minDepartDate.getDate() + 1);
        const minDepart = minDepartDate.toISOString().split('T')[0];

        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiCalendarEvent className="me-2" />
                        Dates et nombre de personnes
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Précédent
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={nextStep}
                            disabled={!dateEntree || !dateDepart || !nbPersonnes || nbPersonnes === 0}
                        >
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    <div className="alert alert-success mb-4">
                        <div className="d-flex align-items-center">
                            <BiBuilding className="me-2" size={20} />
                            <strong>Centre choisi :</strong>
                            <span className="ms-2">{centreChoisi?.nom} - {centreChoisi?.ville}</span>
                        </div>
                    </div>

                    <div className="row g-4">
                        <div className="col-md-4">
                            <label className="form-label fw-semibold">
                                <BiCalendar className="me-2" />
                                Date d'entrée
                            </label>
                            <input
                                type="date"
                                className="form-control"
                                value={dateEntree}
                                min={dateBounds.minEntree}
                                max={dateBounds.maxEntree}
                                onChange={(e) => {
                                    setDateEntree(e.target.value);
                                    if (dateDepart && new Date(dateDepart) <= new Date(e.target.value)) {
                                        setDateDepart('');
                                    }
                                }}
                            />
                        </div>

                        <div className="col-md-4">
                            <label className="form-label fw-semibold">
                                <BiCalendar className="me-2" />
                                Date de sortie
                            </label>
                            <input
                                type="date"
                                className="form-control"
                                value={dateDepart}
                                min={minDepart}
                                max={dateBounds.maxDepart}
                                onChange={(e) => setDateDepart(e.target.value)}
                                disabled={!dateEntree}
                            />
                            {dateEntree && dateDepart && (
                                <small className="text-muted">
                                    {calculerNbNuits(dateEntree, dateDepart)} nuitée{calculerNbNuits(dateEntree, dateDepart) > 1 ? 's' : ''}
                                </small>
                            )}
                        </div>

                        <div className="col-md-4">
                            <label className="form-label fw-semibold">
                                <BiUser className="me-2" />
                                Nombre de personnes
                            </label>
                            <select
                                className="form-select"
                                value={nbPersonnes || ''}
                                onChange={(e) => setNbPersonnes(Number(e.target.value))}
                            >
                                <option value="">Sélectionnez</option>
                                {[...new Set(appartements.map(app => app.nbPlaces))]
                                    .sort((a, b) => a! - b!)
                                    .map(n => (
                                        <option key={n} value={n}>
                                            {n} personne{n! > 1 ? 's' : ''}
                                        </option>
                                    ))}
                            </select>
                            {appartements.length === 0 && (
                                <small className="text-muted">Aucun appartement disponible dans ce centre</small>
                            )}
                        </div>
                    </div>

                    {dateEntree && dateDepart && nbPersonnes > 0 && (
                        <div className="mt-4 p-3 bg-light rounded-3">
                            <BiInfoCircle className="me-2 text-primary" />
                            <span className="fw-semibold">
                                Recherche d'appartements disponibles pour {nbPersonnes} personne{nbPersonnes > 1 ? 's' : ''}
                                {' '}du {formatDate(dateEntree)} au {formatDate(dateDepart)}
                            </span>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // ÉTAPE 3: Choix de l'appartement
    const Step3ChoixAppartement = () => {
        const nbNuits = dateEntree && dateDepart ? calculerNbNuits(dateEntree, dateDepart) : 0;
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

            const centreCode = centreChoisi?.code;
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
            const centreCode = centreChoisi?.code;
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
            const estRetraite = estAdherentRetraite();
            const pourcent = prestation?.pourcentDiminutionRet;
            const aReduction = estRetraite && !!pourcent;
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
                        <div className="modal-content"
                            style={{
                                maxHeight: '95vh',      // limite la hauteur totale du modal
                                display: 'flex',
                                flexDirection: 'column'
                            }}>
                            <div className="modal-header" style={{ backgroundColor: '#009bb4', color: 'white', flexShrink: 0 }}>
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

                            <div className="modal-body"
                                style={{
                                    overflowY: 'auto',   // ✅ scroll uniquement ici si contenu trop long
                                    flex: '1 1 auto'
                                }}>
                                {/* Carousel d'images avec hauteur fixe */}
                                <div className="position-relative mb-4">
                                    {loadingImages ? (
                                        <div
                                            className="text-center py-5 d-flex flex-column justify-content-center align-items-center"
                                            style={{ minHeight: '260px' }}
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
                                                    height: '260px',        // hauteur fixe au lieu de minHeight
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
                                        {/* <div className="border rounded p-3 h-100">
                                            <h6 className="fw-bold mb-3" style={{ color: '#009bb4', borderBottom: '2px solid #009bb4', paddingBottom: '8px' }}>
                                                <i className="bi bi-cash-stack me-2"></i>
                                                Tarifs
                                            </h6>
                                            <table className="table table-sm table-borderless mb-0">
                                                <tbody>
                                                    <tr>
                                                        <td className="text-muted ps-0">Prix par nuitée* :</td>
                                                        <td className="fw-bold text-success">{formatMontant(selectedAppartementForModal.prix2!)}</td>

                                                    </tr>
                                                    <tr>
                                                        <td></td>
                                                        <td className="text-muted d-block">
                                                            {aReduction && ` * réduction retraité de ${pourcent}% (dimanche-jeudi)`}
                                                        </td>
                                                    </tr>
                                                    <tr>
                                                        <td className="text-muted ps-0">Total pour {nbNuits} nuitées :</td>
                                                        <td className="fw-bold text-success">{formatMontant(calculerTotalAppartementNuits(selectedAppartementForModal.prix2!, dateEntree, dateDepart))}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div> */}
                                        <div className="border rounded p-3 h-100">
                                            <h6 className="fw-bold mb-3" style={{ color: '#009bb4', borderBottom: '2px solid #009bb4', paddingBottom: '8px' }}>
                                                <i className="bi bi-cash-stack me-2"></i>
                                                Tarifs
                                            </h6>
                                            {renderDetailTarif(selectedAppartementForModal.prix2!)}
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

                            <div className="modal-footer" style={{ flexShrink: 0 }}>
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
        const renderDetailTarif = (prixBase: number) => {
            const estRetraite = estAdherentRetraite();
            const pourcent = prestation?.pourcentDiminutionRet;
            const aReductionPossible = estRetraite && !!pourcent;

            const entree = new Date(dateEntree);
            const depart = new Date(dateDepart);
            let courant = new Date(entree);
            let nbNuitsVacances = 0;
            let nbNuitsWeekend = 0;
            let nbNuitsReduit = 0;
            let total = 0;

            while (courant < depart) {
                const jour = courant.getDay();
                const enVacances = estEnPeriodeVacances(courant);
                const estWeekend = jour === 5 || jour === 6;

                if (enVacances) {
                    nbNuitsVacances++;
                } else if (estWeekend) {
                    nbNuitsWeekend++;
                } else {
                    nbNuitsReduit++;
                }

                total += calculerPrixNuit(courant, prixBase);
                courant.setDate(courant.getDate() + 1);
            }

            const nbNuitsTotal = nbNuitsVacances + nbNuitsWeekend + nbNuitsReduit;

            // Pas de réduction possible, ou aucune nuitée à tarif réduit : une seule ligne
            if (!aReductionPossible || nbNuitsReduit === 0) {
                return (
                    <div className="tarif-detail w-100">
                        <div className="d-flex justify-content-between align-items-center">
                            <span className="text-muted">
                                {formatMontant(prixBase)} / nuitée
                            </span>
                            <span className="fw-bold text-success"> Total : {formatMontant(total)}</span>
                        </div>
                        {aReductionPossible && nbNuitsVacances > 0 && nbNuitsReduit === 0 && (
                            <small className="text-muted d-block mt-1">
                                Tarif plein appliqué (période de vacances scolaires)
                            </small>
                        )}
                    </div>
                );
            }

            // Détail par type de nuitée
            const prixReduit = prixBase * (1 - pourcent! / 100);

            return (
                <div className="tarif-detail w-100">
                    {nbNuitsVacances > 0 && (
                        <div className="d-flex justify-content-between small">
                            <span className="text-muted">
                                Tarif complet : {nbNuitsVacances} nuitée{nbNuitsVacances > 1 ? 's' : ''} à {formatMontant(prixBase)} (Vacances scolaires)
                            </span>
                            <span className="fw-semibold">{formatMontant(prixBase * nbNuitsVacances)}</span>
                        </div>
                    )}
                    {nbNuitsWeekend > 0 && (
                        <div className="d-flex justify-content-between small">
                            <span className="text-muted">
                                Tarif complet : {nbNuitsWeekend} nuitée{nbNuitsWeekend > 1 ? 's' : ''} à {formatMontant(prixBase)} (Week-end)
                            </span>
                            <span className="fw-semibold">{formatMontant(prixBase * nbNuitsWeekend)}</span>
                        </div>
                    )}
                    <div className="d-flex justify-content-between small">
                        <span className="text-muted">
                            Demi-tarif : {nbNuitsReduit} nuitée{nbNuitsReduit > 1 ? 's' : ''} à {formatMontant(prixReduit)} (Jours ordinaires)
                        </span>
                        <span className="fw-semibold">{formatMontant(prixReduit * nbNuitsReduit)}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-1 pt-1 border-top">
                        <span className="fw-bold">Total</span>
                        <span className="fw-bold text-success">{formatMontant(total)}</span>
                    </div>

                </div>
            );
        };
        return (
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
                            onClick={nextStep}
                            disabled={!appartementChoisi}
                        >
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    <div className="alert alert-info mb-4">
                        <div className="d-flex flex-wrap gap-3">
                            <span><BiBuilding className="me-1" /> <strong>{centreChoisi?.nom}</strong></span>
                            <span><BiCalendar className="me-1" /> {formatDate(dateEntree)} → {formatDate(dateDepart)}</span>
                            <span><BiUser className="me-1" /> {nbPersonnes} personne{nbPersonnes > 1 ? 's' : ''}</span>
                            <span className="badge bg-primary">{nbNuits} nuitée{nbNuits > 1 ? 's' : ''}</span>
                        </div>
                    </div>

                    {!rechercheEffectuee ? (
                        <div className="text-center py-5">
                            <BiSearch size={48} className="text-primary mb-3" />
                            <h5>Recherche en cours...</h5>
                            <p className="text-muted">Veuillez patienter pendant la recherche des appartements disponibles.</p>
                        </div>
                    ) : appartementsDisponibles.length === 0 ? (
                        <div className="text-center py-5">
                            <BiX size={48} className="text-warning mb-3" />
                            <h5>Aucun appartement disponible</h5>
                            <p className="text-muted">
                                Aucun appartement ne correspond à vos critères pour ces dates.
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
                                        {/* <div className="d-flex justify-content-center align-items-center">

                                            <span className="text-muted small me-4">
                                                {(() => {
                                                    const estRetraite = estAdherentRetraite();
                                                    const pourcent = prestation?.pourcentDiminutionRet;
                                                    const aReduction = estRetraite && !!pourcent;
                                                    const prixNuitBase = appart.prix2!;
                                                    const totalAppart = calculerTotalAppartementNuits(prixNuitBase, dateEntree, dateDepart);

                                                    return (
                                                        <div className="mt-2">
                                                            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                                                <span>
                                                                    {aReduction ? (
                                                                        <>
                                                                            <span className="text-muted text-decoration-line-through me-2">
                                                                                {formatMontant(prixNuitBase)}
                                                                            </span>
                                                                            <span className="fw-bold text-success">
                                                                                {formatMontant(prixNuitBase * (1 - pourcent! / 100))} / nuitée*
                                                                            </span>
                                                                        </>
                                                                    ) : (
                                                                        <span className="fw-bold text-success">
                                                                            {formatMontant(prixNuitBase)} / nuitée
                                                                        </span>
                                                                    )}
                                                                </span>
                                                                <span className="fw-bold text-success">
                                                                    Total : {formatMontant(totalAppart)}
                                                                </span>
                                                            </div>
                                                            <small className="text-muted d-block">
                                                                {nbNuits} nuitée{nbNuits > 1 ? 's' : ''}
                                                                {aReduction && ` — * réduction retraité de ${pourcent}% (dim-jeu)`}
                                                            </small>
                                                        </div>
                                                    );
                                                })()}
                                            </span>
                                        </div> */}
                                        <div className="mt-2">
                                            {renderDetailTarif(appart.prix2!)}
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
                <AppartementDetailsModal />

            </div>

        );
    };

    // ÉTAPE 4: Services additionnels
    const Step4Services = () => {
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
                        <button className="btn btn-primary" onClick={nextStep}>
                            Continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    <div className="alert alert-info mb-4">
                        <div className="d-flex flex-wrap gap-3">
                            <span><BiBuilding className="me-1" /> <strong>{centreChoisi?.nom}</strong></span>
                            <span><BiBed className="me-1" /> {appartementChoisi?.numeroAppartement}</span>
                            <span><BiUser className="me-1" /> {nbPersonnes} personnes</span>
                            <span><BiCalendar className="me-1" /> {formatDate(dateEntree)} → {formatDate(dateDepart)}</span>
                        </div>
                    </div>

                    {centreChoisi?.serviceNettoyage && centreChoisi.montantNettoyage ? (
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
                                                {formatMontant(centreChoisi.montantNettoyage)}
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
        );
    };

    // ÉTAPE 5: Récapitulatif
    const Step5Recapitulatif = () => {
        const total = calculerTotal();
        const nbNuits = dateEntree && dateDepart ? calculerNbNuits(dateEntree, dateDepart) : 0;

        const estRetraite = estAdherentRetraite();
        const pourcent = prestation?.pourcentDiminutionRet;
        const aReductionPossible = estRetraite && !!pourcent;

        // Calcul du détail par type de nuitée (uniquement utile si retraité)
        const detailNuitees = (() => {
            if (!appartementChoisi || !dateEntree || !dateDepart) return null;

            const prixBase = appartementChoisi.prix2!;
            const entree = new Date(dateEntree);
            const depart = new Date(dateDepart);
            let courant = new Date(entree);
            let nbNuitsVacances = 0;
            let nbNuitsWeekend = 0;
            let nbNuitsReduit = 0;

            while (courant < depart) {
                const jour = courant.getDay();
                const enVacances = estEnPeriodeVacances(courant);
                const estWeekend = jour === 5 || jour === 6;

                if (enVacances) nbNuitsVacances++;
                else if (estWeekend) nbNuitsWeekend++;
                else nbNuitsReduit++;

                courant.setDate(courant.getDate() + 1);
            }

            const prixReduit = prixBase * (1 - (pourcent || 0) / 100);

            const lignes = [];
            if (nbNuitsVacances > 0) {
                lignes.push({ label: 'Vacances scolaires', nb: nbNuitsVacances, prix: prixBase });
            }
            if (nbNuitsWeekend > 0) {
                lignes.push({ label: 'Week-ends', nb: nbNuitsWeekend, prix: prixBase });
            }
            if (nbNuitsReduit > 0) {
                lignes.push({ label: 'Jours ordinaires (Demi-tarif)', nb: nbNuitsReduit, prix: prixReduit });
            }
            return { lignes, nbNuitsReduit };
        })();

        const afficherTableauDetail = aReductionPossible && !!detailNuitees && detailNuitees.nbNuitsReduit > 0;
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
                            <div className="recap-card p-3 border rounded-3 h-100 w-100">
                                <h6 className="fw-semibold mb-3">
                                    <BiBuilding className="me-2" />
                                    Centre
                                </h6>
                                <p className="fw-bold mb-1">{centreChoisi?.nom}</p>
                                <p className="text-muted small mb-0">{centreChoisi?.ville}, {centreChoisi?.region}</p>
                            </div>
                        </div>

                        <div className="col-md-6 d-flex">
                            <div className="recap-card p-3 border rounded-3 h-100 w-100">
                                <h6 className="fw-semibold mb-3">
                                    <BiCalendar className="me-2" />
                                    Dates du séjour
                                </h6>
                                <p className="fw-bold mb-1">Date d'entrée : {formatDate(dateEntree)}</p>
                                <p className="fw-bold mb-1">Date de sortie : {formatDate(dateDepart)}</p>
                                <p className="text-muted small mb-0">{nbNuits} nuitée{nbNuits > 1 ? 's' : ''}</p>
                            </div>
                        </div>

                        <div className="col-md-6 d-flex">
                            <div className="recap-card p-3 border rounded-3 h-100 w-100">
                                <h6 className="fw-semibold mb-3">
                                    <BiBed className="me-2" />
                                    Appartement
                                </h6>
                                <p className="fw-bold mb-1">{appartementChoisi?.numeroAppartement}</p>
                                <p className="text-muted small mb-0">{appartementChoisi?.nbPlaces} personnes</p>
                                {!afficherTableauDetail && (
                                    <p className="text-muted small mb-0">
                                        {formatMontant(appartementChoisi?.prix2!)} / nuitée
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="col-md-6 d-flex">
                            <div className="recap-card p-3 border rounded-3 h-100 w-100">
                                <h6 className="fw-semibold mb-3">
                                    <BiReceipt className="me-2" />
                                    Services additionnels
                                </h6>
                                <div className="d-flex justify-content-between">
                                    <span className="text-muted">Nettoyage</span>
                                    <span className="fw-semibold">
                                        {avecNettoyage ? formatMontant(centreChoisi?.montantNettoyage || 0) : 'Non sélectionné'}
                                    </span>
                                </div>
                            </div>
                        </div>
                        {/* Tableau détaillé du séjour — uniquement pour un adhérent retraité avec réduction applicable */}
                        {afficherTableauDetail && (
                            <div className="col-12">
                                <div className="recap-card p-3 border rounded-3">
                                    <h6 className="fw-semibold mb-3">
                                        <BiListCheck className="me-2" />
                                        Détail du séjour (demi-tarif)
                                    </h6>
                                    <div className="table-responsive">
                                        <table className="table mb-0">
                                            <thead>
                                                <tr>
                                                    <th>Type de nuitée</th>
                                                    <th className="text-end">Prix / nuitée</th>
                                                    <th className="text-center">Nombre de nuitées</th>
                                                    <th className="text-end">Sous-total</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {detailNuitees!.lignes.map((ligne, idx) => (
                                                    <tr key={idx}>
                                                        <td className="text-muted">{ligne.label}</td>
                                                        <td className="text-end">{formatMontant(ligne.prix)}</td>
                                                        <td className="text-center">{ligne.nb}</td>
                                                        <td className="text-end fw-semibold">{formatMontant(ligne.prix * ligne.nb)}</td>
                                                    </tr>
                                                ))}
                                                {avecNettoyage && (
                                                    <tr>
                                                        <td colSpan={3} className="text-muted">Service de nettoyage</td>
                                                        <td className="text-end">{formatMontant(centreChoisi?.montantNettoyage!)}</td>
                                                    </tr>
                                                )}
                                                <tr>
                                                    <td colSpan={3} className="fw-bold" style={{ fontSize: '1.5rem' }}>Total

                                                    </td>
                                                    <td className="text-end fw-bold text-success" style={{ fontSize: '1.5rem' }}>{formatMontant(total)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                    {/* <small className="text-muted d-block mt-2">
                                        * Réduction retraité de {pourcent}% appliquée du dimanche au jeudi, hors vacances scolaires
                                    </small> */}
                                </div>
                            </div>
                        )}

                        {!afficherTableauDetail && (<div className="col-12">
                            <div className="recap-card p-4 border rounded-3 bg-light">
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <h5 className="mb-0">Total à payer</h5>
                                        <p className="text-muted small mb-0">
                                            {nbNuits} nuitée{nbNuits > 1 ? 's' : ''} à {formatMontant(appartementChoisi?.prix2!)} / nuitée
                                            {avecNettoyage && ` + ${formatMontant(centreChoisi?.montantNettoyage!)} (service de nettoyage)`}
                                        </p>
                                        {avecNettoyage && afficherTableauDetail && (
                                            <p className="text-muted small mb-0">
                                                Inclut le service de nettoyage : {formatMontant(centreChoisi?.montantNettoyage!)}
                                            </p>
                                        )}
                                    </div>
                                    <h3 className="text-success fw-bold mb-0">{formatMontant(total)}</h3>
                                </div>
                            </div>
                        </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    // ÉTAPE 6: Validation finale
    const Step6Validation = () => {
        const total = calculerTotal();
        const nbNuits = calculerNbNuits(dateEntree, dateDepart);

        return (
            <div className="card border-0 shadow-sm">
                {showFinalConfirmation && (
                    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
                        <div className="modal-dialog modal-dialog-centered modal-lg">
                            <div className="modal-content">
                                <div className="modal-header text-white" style={{ backgroundColor: "#009bb4" }}>
                                    <h5 className="modal-title">
                                        <BiInfoCircle className="me-2" />
                                        Validation finale
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close btn-close-white"
                                        onClick={() => setShowFinalConfirmation(false)}
                                    ></button>
                                </div>
                                <div className="modal-body">
                                    <div className="alert bg-light border-light mb-4">
                                        <h6 className="alert-heading">Création de la réservation</h6>
                                        <p className="mb-0">
                                            Une fois validée, votre réservation sera créée et vous serez ensuite redirigé(e) vers la page de paiement.
                                        </p>
                                    </div>

                                    <h6 className="fw-bold mb-3">Récapitulatif :</h6>
                                    <ul className="list-unstyled">
                                        <li className="mb-2"><BiCheck className="text-success me-2" />{centreChoisi?.nom}</li>
                                        <li className="mb-2"><BiCheck className="text-success me-2" />Du {formatDate(dateEntree)} au {formatDate(dateDepart)}  <strong>({nbNuits} nuitée{nbNuits > 1 ? 's' : ''})</strong></li>
                                        <li className="mb-2"><BiCheck className="text-success me-2" />{appartementChoisi?.numeroAppartement} - {appartementChoisi?.nbPlaces} personnes</li>
                                        {avecNettoyage && <li className="mb-2"><BiCheck className="text-success me-2" />Service de nettoyage</li>}
                                    </ul>

                                    <div className="bg-light p-3 rounded">
                                        <div className="d-flex justify-content-between">
                                            <span className="fw-bold">Total à payer :</span>
                                            <span className="fw-bold text-success fs-5">{formatMontant(total)}</span>
                                        </div>

                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        className="btn btn-outline-secondary"
                                        onClick={() => setShowFinalConfirmation(false)}
                                        disabled={saving}
                                    >
                                        Annuler
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={validerEtPayer}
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
                            onClick={() => {
                                if (!conditionsAcceptees) {
                                    showAlertModal(
                                        'Conditions non acceptées',
                                        'Veuillez accepter e règlement intérieur relatif au centre d’estivage FOS-MEF pour continuer.',
                                        'warning'
                                    );
                                    return;
                                }
                                setShowFinalConfirmation(true);
                            }}
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Enregistrement...
                                </>
                            ) : (
                                <>
                                    {/* <BiCreditCard className="me-2" /> */}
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

    // // ÉTAPE 7: Confirmation
    // const Step7Confirmation = () => (
    //     <div className="card border-0 shadow-sm">
    //         <div className="card-body text-center py-5">
    //             <div className="mb-4">
    //                 <BiCheckCircle size={80} className="text-success" />
    //             </div>
    //             <h2 className="text-success mb-3">Réservation confirmée et payée !</h2>
    //             <p className="text-muted mb-2">
    //                 Votre réservation a été enregistrée avec succès.
    //             </p>
    //             {dossier && (
    //                 <p className="text-muted mb-4">
    //                     Numéro de dossier : <strong>{dossier.numeroDossier}</strong>
    //                 </p>
    //             )}
    //             <button
    //                 className="btn btn-primary btn-lg mt-3"
    //                 onClick={() => navigate('/estivage-hors-ete', { state: { templateId } })}
    //             >
    //                 <BiHome className="me-2" />
    //                 Retour à l'accueil
    //             </button>
    //         </div>
    //     </div>
    // );

    // // Vérifier le statut du paiement au retour
    // useEffect(() => {
    //     const urlParams = new URLSearchParams(window.location.search);
    //     const paymentStatus = urlParams.get('payment_status');
    //     const reservationId = urlParams.get('reservation_id');

    //     if (paymentStatus && reservationId) {
    //         verifierEtMettreAJourReservation(parseInt(reservationId), paymentStatus);
    //     }
    // }, []);

    // const verifierEtMettreAJourReservation = async (reservationId: number, status: string) => {
    //     try {
    //         if (status === 'success') {
    //             await fetch(`/api/reservations-hors-ete/${reservationId}/payee`, {
    //                 method: 'PUT'
    //             });
    //             const response = await fetch(`/api/reservations-hors-ete/${reservationId}`);
    //             const data = await response.json();
    //             setReservationCreee(data);
    //             setCurrentStep(7);

    //             showAlertModal(
    //                 'Paiement réussi',
    //                 'Votre réservation a été confirmée et payée avec succès.',
    //                 'success'
    //             );
    //         } else {
    //             showAlertModal(
    //                 'Paiement échoué',
    //                 'Le paiement n\'a pas abouti. Vous pouvez réessayer depuis votre espace.',
    //                 'warning'
    //             );
    //             navigate('/estivage-hors-ete', { state: { templateId } });
    //         }
    //     } catch (error) {
    //         console.error('Erreur vérification paiement:', error);
    //         showAlertModal('Erreur', 'Impossible de vérifier le statut du paiement', 'error');
    //     }
    // };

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

    return (
        <div className="dossier-estivage-flow">
            <div className="container py-4">
                {currentStep !== 7 && (
                    <div className="step-indicator mb-4">
                        <div className="steps-container d-flex justify-content-between">
                            {steps.map((step, index) => {
                                const isActive = currentStep >= step.id;
                                let isAccessible = true;

                                if (step.id === 2) isAccessible = step2Enabled;
                                else if (step.id === 3) isAccessible = step3Enabled;
                                else if (step.id === 4) isAccessible = step4Enabled;
                                else if (step.id === 5) isAccessible = step4Enabled;
                                else if (step.id === 6) isAccessible = step4Enabled;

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
                    {currentStep === 1 && <Step1ChoixCentre />}
                    {currentStep === 2 && <Step2DatesPlaces />}
                    {currentStep === 3 && <Step3ChoixAppartement />}
                    {currentStep === 4 && <Step4Services />}
                    {currentStep === 5 && <Step5Recapitulatif />}
                    {currentStep === 6 && <Step6Validation />}
                    {/* {currentStep === 7 && <Step7Confirmation />} */}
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

export default EstivageHorsEteReservationFlow;
