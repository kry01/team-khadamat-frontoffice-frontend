import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    BiArrowBack,
    BiCalculator,
    BiListCheck,
    BiFile,
    BiRefresh,
    BiInfoCircle,
    BiCheckCircle,
    BiBed,
    BiCalendar,
    BiCreditCard,
    BiSolidXCircle
} from 'react-icons/bi';
import AdherentApi from '../api/AdherentApi';
import AlertModal from '../components/AlertModal';
import { Appartement } from '../model/Appartement';
import AppartementApi from '../api/AppartementApi';
import { useAuth } from '../contexts/AuthContext';
import { Button, Modal } from 'react-bootstrap';
import EstivagePrestationApi from '../api/EstivagePrestationApi';
import { EstivagePrestation } from '../model/EstivagePrestation';
import { DossierEstivageHorsEte } from '../model/DossierEstivageHorsEte';
import { ReservationHorsEteApi } from '../api/ReservationHorsEteApi';
import { DossierEstivageHorsEteApi } from '../api/DossierEstivageHorsEteApi';
import VacanceApi, { Vacance } from '../api/VacanceApi'; // AJOUT
import CentreEstivageApi from '../api/CentreEstivageApi';


interface AdherentDetails {
    id: number;
    matricule: number;
    nom_prenom_adherent: string;
    cin: string;
    date_naissance: string;
    date_entree: string;
    gsm: string;
    telephone: string;
    email: string;
    rib: string;
    adresse: string;
    grade: string;
    echelle: number;
    echelon: number;
    direction: string;
    service: string;
    lieu_travail: string;
    region: string;
    ville: string;
    genre: string;
    situation_famille: string;
}

interface ReservationDetails {
    id: number;
    dossierId: number;
    appartementId: number;
    periodeId: number;
    nbPlaces: number;
    serviceNettoyage: boolean;
    montantServiceNettoyage: number;
    montantTotal: number;
    statut: string;
    dateReservation: string;
    appartement?: Appartement;
    dateEntree?: string;
    dateDepart?: string;
}

const DossierEstivageHorsEteView: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout, isAuthenticated } = useAuth();

    const { dossierId } = location.state as { dossierId: number };
    const { templateId } = location.state as { templateId?: number } || {};
    const { prestationId } = location.state as { prestationId?: number } || {};

    // États
    const [dossier, setDossier] = useState<DossierEstivageHorsEte | null>(null);
    const [adherent, setAdherent] = useState<AdherentDetails | null>(null);
    const [reservation, setReservation] = useState<ReservationDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingChoices, setLoadingChoices] = useState(false);
    const [timeoutReached, setTimeoutReached] = useState(false);
    const [isRetraite, setIsRetraite] = useState(false);

    const [prestation, setPrestation] = useState<EstivagePrestation>({});
    const [vacances, setVacances] = useState<Vacance[]>([]); // AJOUT
    const [centre, setCentre] = useState<any>(null); // AJOUT : état pour le centre d'estivage
    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: '',
        message: '',
        type: 'info' as 'info' | 'warning' | 'success' | 'error',
    });

    // Timeout de sécurité
    useEffect(() => {
        const timer = setTimeout(() => {
            if (loading) {
                setTimeoutReached(true);
                setLoading(false);
                console.warn('Timeout: chargement trop long');
            }
        }, 15000);

        return () => clearTimeout(timer);
    }, [loading]);

    // Vérifier l'authentification
    useEffect(() => {
        if (!isAuthenticated && !loading) {
            logout();
        }
    }, [isAuthenticated, loading, logout]);

    // Charger l'adhérent
    const loadAdherent = useCallback(async (adherentId: number) => {
        try {
            const adherentResponse = await AdherentApi.getAdherentById(adherentId);
            setAdherent(adherentResponse.data);
        } catch (error) {
            console.warn('Adhérent non chargé'
                // , error
            );
        }
    }, []);

    // Charger le centre d'estivage
    const loadCentre = useCallback(async (centreId: number) => {
        try {
            const centreResponse = await CentreEstivageApi.getCentreEstivageById(centreId);
            setCentre(centreResponse.data);
        } catch (error) {
            console.warn('Centre non chargé'
                // , error
            );
        }
    }, []);


    // Charger la réservation payée
    const loadReservation = useCallback(async () => {
        if (!dossierId) return;

        try {
            const reservationsResponse = await ReservationHorsEteApi.getReservationsByDossier(dossierId);
            const reservations = reservationsResponse.data || [];
            const reservationPayee = reservations.find((r: any) => r.statut === 'PAYEE');
            const reservationEnCours = reservations.find((r: any) => r.statut === 'EN_COURS');

            if (reservationPayee) {
                const appartementResponse = await AppartementApi.getAppartementById(reservationPayee.appartementId);

                setReservation({
                    ...reservationPayee,
                    appartement: appartementResponse.data,
                });
            } else if (reservationEnCours) {
                const appartementResponse = await AppartementApi.getAppartementById(reservationEnCours.appartementId);

                setReservation({
                    ...reservationEnCours,
                    appartement: appartementResponse.data,
                });
            } else {
                setReservation(null);
            }
        } catch (error) {
            console.error('Erreur chargement réservation'
                // , error
            );
            setReservation(null);
        } finally {
        }
    }, [dossierId]);

    // Charger le dossier principal
    const loadDossier = useCallback(async () => {
        if (!dossierId) return;

        try {
            setLoading(true);
            setTimeoutReached(false);

            const response = await DossierEstivageHorsEteApi.getDossierEstivageHorsEteById(dossierId);

            if (!response.data) {
                throw new Error('Dossier non trouvé');
            }

            setDossier(response.data);

            if (response.data.adherentId) {
                await loadAdherent(response.data.adherentId);
            }
            if (response.data.centreId) {
                await loadCentre(response.data.centreId);
            }

            await loadReservation();

        } catch (error) {
            console.error('Erreur chargement dossier'
                // , error
            );
            showAlertModal('Erreur', 'Impossible de charger le dossier', 'error');
        } finally {
            setLoading(false);
        }
    }, [dossierId, loadAdherent, loadReservation]);

    useEffect(() => {
        if (dossierId) {
            loadDossier();
        } else {
            setLoading(false);
        }
    }, [dossierId, loadDossier]);

    // Vérifier si l'adhérent est retraité (basé sur le snapshot du dossier au moment de la réservation)
    useEffect(() => {
        const checkRetraite = async () => {
            setIsRetraite(dossier?.actifRetraite?.toLowerCase() === "ret");
        }

        if (dossier) {
            checkRetraite();
        }
    }, [dossier]);

    const handleRefresh = useCallback(async () => {
        await loadDossier();
        showAlertModal('Info', 'Données rafraîchies', 'success');
    }, [loadDossier]);

    const showAlertModal = useCallback((title: string, message: string, type: 'info' | 'warning' | 'success' | 'error') => {
        setAlertConfig({ title, message, type });
        setShowAlert(true);
    }, []);

    const formatDate = useCallback((dateString: string) => {
        if (!dateString) return 'Non spécifié';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        } catch {
            return 'Date invalide';
        }
    }, []);

    const formatMontant = (montant: number): string => {
        return montant.toLocaleString('fr-FR') + ' Dhs';
    };
    // Récupérer l'année en cours
    const currentYear = new Date().getFullYear();

    // Charger la prestation (via prestationId transmis, ou à défaut celle rattachée au dossier) — MODIFIÉ
    useEffect(() => {
        const effectiveId = prestationId || (dossier as any)?.estivagePrestation?.id || (dossier as any)?.estivagePrestationId;
        if (effectiveId) {
            chargerPrestation(effectiveId);
        }
    }, [prestationId, dossier]);

    const chargerPrestation = async (id: number) => { // MODIFIÉ (accepte l'id en paramètre)
        try {
            const res = await EstivagePrestationApi.getEstivagePrestationById(id);
            setPrestation(res.data);
        } catch (error) {
            console.error('Erreur chargement prestation'
                // , error
            );
        }
    };

    // AJOUT : chargement des périodes de vacances scolaires
    useEffect(() => {
        chargerVacances();
    }, []);

    const chargerVacances = async () => {
        try {
            const res = await VacanceApi.getVacances();
            setVacances(res.data);
        } catch (error) {
            console.error('Erreur chargement vacances', error);
        }
    };

    // AJOUT : même règle que dans le flow de réservation — le dernier jour d'une période
    // de vacances (dateFin) est exclu de la catégorie "vacances" (comparaison stricte <)
    const estEnPeriodeVacances = (date: Date): boolean => {
        return vacances.some(v => {
            const debut = new Date(v.dateDebut);
            const fin = new Date(v.dateFin);
            return date >= debut && date < fin;
        });
    };

    // AJOUT : reconstitue le détail par catégorie de nuitée pour la réservation affichée.
    // Le total affiché plus bas reste toujours reservation.montantTotal (montant réellement payé) ;
    // ce détail est uniquement informatif et peut théoriquement diverger si le calendrier des
    // vacances a été modifié après la réservation.
    const calculerDetailTarifReservation = () => {
        if (!reservation?.dateEntree || !reservation?.dateDepart || !reservation.appartement?.prix2) {
            return null;
        }

        const prixBase = reservation.appartement.prix2;
        const pourcent = prestation?.pourcentDiminutionRet;
        const aReductionPossible = isRetraite && !!pourcent;

        const entree = new Date(reservation.dateEntree);
        const depart = new Date(reservation.dateDepart);
        let courant = new Date(entree);

        let nbNuitsVacances = 0;
        let nbNuitsWeekend = 0;
        let nbNuitsReduit = 0;

        while (courant < depart) {
            const jour = courant.getDay();
            const estWeekend = jour === 5 || jour === 6;
            const enVacances = estEnPeriodeVacances(courant);

            if (enVacances) {
                nbNuitsVacances++;
            } else if (estWeekend) {
                nbNuitsWeekend++;
            } else {
                nbNuitsReduit++;
            }

            courant.setDate(courant.getDate() + 1);
        }

        const prixReduit = aReductionPossible ? prixBase * (1 - (pourcent as number) / 100) : prixBase;

        const lignes: { label: string; nb: number; prix: number }[] = [];
        if (nbNuitsVacances > 0) {
            lignes.push({ label: 'Vacances scolaires', nb: nbNuitsVacances, prix: prixBase });
        }
        if (nbNuitsWeekend > 0) {
            lignes.push({ label: 'Week-ends', nb: nbNuitsWeekend, prix: prixBase });
        }
        if (nbNuitsReduit > 0) {
            lignes.push({
                label: aReductionPossible ? 'Jours ordinaires (Demi-tarif)' : 'Jours ordinaires',
                nb: nbNuitsReduit,
                prix: aReductionPossible ? prixReduit : prixBase,
            });
        }

        return { lignes, aReductionPossible, prixBase };
    };

    const getStatusText = (dernierStatut: string) => {
        switch (dernierStatut) {
            case "SELECTIONNE": return "Sélectionné";
            case "PAYE": return "Payé - Réservation confirmée";
            case "NON_PAYE": return "Non payé - Réservation rejetée";
            case "VISE": return "Traitement en cours";
            case "VIRE": return "Viré";
            case "ENVOYE": return "En attente de confirmation de paiement par la banque";
            case "VALIDE": return "Validé";
            case "REJETE_AVANT_SELECTION": return "Rejeté";
            case "REJET_AVEC_BENEFICE": return "Rejeté";
            case "REJET_SANS_BENEFICE": return "Rejeté";
            case "REJETE_ADHERENT": return "Rejeté";
            case "REJETE": return "Rejeté";
            case "REJETE_APRES_SELECTION": return "Rejeté";
            case "TERMINE": return "Terminé";
            case "DOCS_ENVOYES": return "Documents envoyés";
            case "RESCAN": return "Documents rescannés";
            case "CHOIX_ENREGISTRES": return "Choix enregistrés";
            case "REJET_POUR_RESCAN": return "Rejeté pour rescan";
            default: return dernierStatut || "Inconnu";
        }
    };

    const getStatusBadgeClass = (status: string) => {
        switch (status) {
            case 'SELECTIONNE':
            case 'PAYE':
            case 'VISE':
            case 'VIRE':
            case "DOCS_ENVOYES":
            case "RESCAN":
                return 'bg-success';
            case 'BROUILLON':
            case 'ENVOYE':

                return 'bg-warning';
            case 'REJETE_APRES_SELECTION':
                return 'bg-danger';
            case 'REJET_AVEC_BENEFICE':
                return 'bg-danger';
            case 'REJET_POUR_RESCAN':
                return 'bg-danger';
            case 'REJET_SANS_BENEFICE':
                return 'bg-danger';
            case 'REJETE_AVANT_SELECTION':
                return 'bg-danger';
            case 'REJETE':
                return 'bg-danger';
            case 'NON_PAYE':
                return 'bg-danger';
            case 'ANNULÉ':
                return 'bg-secondary';
            default:
                return 'bg-secondary';
        }
    };

    // AFFICHAGE DU CHARGEMENT
    if (loading && !timeoutReached) {
        return (
            <div className="container py-5">
                <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Chargement...</span>
                    </div>
                    <p className="mt-3">Chargement du dossier...</p>
                </div>
            </div>
        );
    }

    if (!dossier && timeoutReached) {
        return (
            <div className="container py-5">
                <div className="text-center py-5">
                    <h3>Dossier non trouvé ou erreur de chargement</h3>
                    <p className="text-muted">Le chargement a pris trop de temps ou le dossier n'existe pas.</p>
                    <button
                        className="btn btn-primary me-2"
                        onClick={handleRefresh}
                    >
                        <BiRefresh className="me-2" />
                        Réessayer
                    </button>
                    <button
                        className="btn back-button"
                        onClick={() => navigate('/estivage-hors-ete', { state: { templateId, matricule: user?.matricule } })}
                    >
                        <BiArrowBack className="me-2" />
                        Retour
                    </button>
                </div>
            </div>
        );
    }

    if (!dossier) {
        return (
            <div className="container py-5">
                <div className="text-center py-5">
                    <h3>Dossier non trouvé</h3>
                    <p className="text-muted">Le dossier que vous cherchez n'existe pas.</p>
                    <button
                        className="btn back-button"
                        onClick={() => navigate('/estivage-hors-ete', { state: { templateId, matricule: user?.matricule } })}
                    >
                        <BiArrowBack className="me-2" />
                        Retour à la liste
                    </button>
                </div>
            </div>
        );
    }

    const detailTarif = reservation ? calculerDetailTarifReservation() : null; // AJOUT
    const calculerNbNuits = (dateEntreeStr: string, dateDepartStr: string): number => {
        const entree = new Date(dateEntreeStr);
        const depart = new Date(dateDepartStr);
        const diffTime = Math.abs(depart.getTime() - entree.getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    };
    const nbNuits = reservation?.dateEntree && reservation?.dateDepart ? calculerNbNuits(reservation.dateEntree, reservation.dateDepart) : 0;

    return (
        <div className="details-dossier-container">
            <style>{`
                .details-dossier-container {
                    padding: 0.5rem;
                    min-height: 100vh;
                }

                @media (min-width: 768px) {
                    .details-dossier-container {
                        padding: 1rem;
                    }
                }

                .content-container {
                    padding: 1rem;
                    overflow: visible !important;
                }

                .info-item {
                    margin-bottom: 1rem;
                    padding: 0.75rem;
                    background-color: #f8f9fa;
                    border-radius: 8px;
                    border: 1px solid #e9ecef;
                    overflow: visible;
                    word-break: break-word;
                }

                @media (min-width: 768px) {
                    .info-item {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                    }
                }

                .info-label {
                    font-size: 0.875rem;
                    color: #6c757d;
                    font-weight: 500;
                    margin-bottom: 0.25rem;
                    display: flex;
                    justify-self: center;
                }

                @media (min-width: 768px) {
                    .info-label {
                        margin-bottom: 0;
                        display: flex;
                        justify-self: center;
                    }
                }

                .info-value {
                    font-size: 1rem;
                    font-weight: 500;
                    color: #212529;
                    text-align: center;
                    overflow-wrap: break-word;
                    word-wrap: break-word;
                    max-width: 100%;
                    display: flex;
                    justify-self: center;
                }

                .dossier-number {
                    font-size: 1.25rem;
                    font-weight: 600;
                    color: #009bb4;
                }

                .info-section {
                    margin-bottom: 1.5rem;
                    padding: 1rem;
                    background-color: white;
                    border-radius: 8px;
                    border: 1px solid #dee2e6;
                }

                .section-title {
                    font-size: 1.1rem;
                    font-weight: 600;
                    color: #495057;
                    margin-bottom: 1rem;
                    padding-bottom: 0.5rem;
                    border-bottom: 2px solid #e9ecef;
                }

                .status-badge {
                    font-size: 0.75rem;
                    padding: 0.375rem 0.75rem;
                }

                @media (min-width: 768px) {
                    .status-badge {
                        font-size: 0.875rem;
                    }
                }

                .score-value {
                    font-size: 1.1rem;
                    color: #009bb4;
                    font-weight: 600;
                }

                .reservation-card {
                    background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
                    border-radius: 12px;
                    padding: 1.5rem;
                    margin-bottom: 1rem;
                }

                .reservation-detail {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 0.75rem 0;
                    border-bottom: 1px solid #dee2e6;
                }

                .reservation-detail:last-child {
                    border-bottom: none;
                }

                .reservation-label {
                    font-size: 0.9rem;
                    color: #6c757d;
                    font-weight: 500;
                }

                .reservation-value {
                    font-size: 1rem;
                    font-weight: 600;
                    color: #212529;
                }

                .total-amount {
                    font-size: 1.25rem;
                    color: #28a745;
                    font-weight: 700;
                }

                .choice-card {
                    border: 1px solid #dee2e6;
                    border-radius: 8px;
                    padding: 1rem;
                    margin-bottom: 0.75rem;
                    background-color: white;
                }

                .choice-row {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 0.5rem;
                }

                .choice-label {
                    font-size: 0.8rem;
                    color: #6c757d;
                    min-width: 120px;
                }

                .choice-value {
                    font-size: 0.9rem;
                    font-weight: 500;
                    text-align: right;
                    flex: 1;
                }
                .reservation-detail-descriptif {
                    flex-direction: column;
                    align-items: flex-start;
                }

                .reservation-value-descriptif {
                    margin-top: 6px;
                    text-align: left;
                    width: 100%;
                    word-break: break-word;
                }
                    
                @media (max-width: 600px) {
                    .details-title {
                        margin-top: 70px;
                    }
                }
            `}</style>

            <div className="card shadow-sm border-0">
                <div className="card-header details-title bg-white border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2 py-3">
                    <h4 className="mb-0 fw-bold">Détails du dossier d'estivage</h4>
                    <div className="d-flex gap-2">
                        <button
                            className="btn back-button btn-sm"
                            onClick={() => navigate('/estivage-hors-ete', { state: { templateId, matricule: user?.matricule } })}
                        >
                            <BiArrowBack /> <span className="d-none d-sm-inline">Retour</span>
                        </button>
                    </div>
                </div>

                <div className="card-body p-0">
                    <div className="content-container">
                        {/* Section 1: Informations générales */}
                        <div className="info-section">
                            <div className="section-title"> <BiInfoCircle className="me-2" /> Informations du dossier</div>
                            <div className="row g-3">
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Numéro de dossier</div>
                                        <div className="info-value dossier-number">
                                            {dossier.numeroDossier}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="info-item">
                                        <div className="info-label">Statut</div>
                                        <div className="info-value" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span className={`badge ${getStatusBadgeClass(dossier?.dernierStatut!)} status-badge d-inline-block mr-2`}>
                                                {getStatusText(dossier?.dernierStatut!)}
                                            </span>
                                            {(dossier.dernierStatut === 'REJETE' || dossier.dernierStatut === 'REJETE_AVANT_SELECTION' || dossier.dernierStatut === 'REJETE_APRES_SELECTION' || dossier.dernierStatut === 'REJET_POUR_RESCAN') && dossier?.motif && (
                                                <div className="text-muted d-inline-block" style={{ fontSize: '0.8rem' }}>
                                                    Motif de rejet : {dossier?.motif}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Année</div>
                                        <div className="info-value">{dossier.annee}</div>
                                    </div>
                                </div>

                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Date de création</div>
                                        <div className="info-value">{new Date(dossier?.dateCreation!).toLocaleDateString('fr-FR')}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="info-section">
                        <div className="section-title"> <BiListCheck className="me-2" /> Informations du centre d'estivage</div>

                        <div className="row g-3">
                            <div className="col-12 col-md-6">
                                <div className="info-item">
                                    <div className="info-label">Nom du centre</div>
                                    <div className="info-value">{centre?.nom || 'Non spécifié'}</div>
                                </div>
                            </div>
                            <div className="col-12 col-md-6">
                                <div className="info-item">
                                    <div className="info-label">Adresse du centre</div>
                                    <div className="info-value">{centre?.ville + ', ' + centre?.region || 'Non spécifié'}</div>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Section Réservation Payée */}
                    {reservation && (
                        <div className="info-section">
                            <div className="section-title">
                                <BiCreditCard className="me-2" />
                                Réservation et Paiement
                            </div>

                            <div className="reservation-card">
                                <div className="row g-4">
                                    {/* Colonne gauche - Appartement */}
                                    <div className="col-md-6">
                                        <h6 className="fw-bold mb-3">
                                            <BiBed className="me-2" />
                                            Appartement
                                        </h6>
                                        <div className="reservation-detail">
                                            <span className="reservation-label">Numéro</span>
                                            <span className="reservation-value">
                                                {reservation.appartement?.numeroAppartement || 'Non spécifié'}
                                            </span>
                                        </div>

                                        <div className="reservation-detail">
                                            <span className="reservation-label">Nombre de personnes</span>
                                            <span className="reservation-value">
                                                {reservation.nbPlaces} personne{reservation.nbPlaces > 1 ? 's' : ''}
                                            </span>
                                        </div>

                                        {/* MODIFIÉ : détail du tarif par catégorie de nuitée au lieu d'un simple prix2 */}
                                        {detailTarif && detailTarif.aReductionPossible ? (
                                            <div className="reservation-detail reservation-detail-descriptif">
                                                <span className="reservation-label">Détail tarif (retraité)</span>
                                                <div className="reservation-value-descriptif">
                                                    {detailTarif.lignes.map((ligne, idx) => (
                                                        <div key={idx} className="d-flex justify-content-between small mb-1">
                                                            <span className="text-muted">
                                                                {ligne.label} : {ligne.nb} nuitée{ligne.nb > 1 ? 's' : ''} à {formatMontant(ligne.prix)}
                                                            </span>
                                                            <span className="fw-semibold ms-2">
                                                                {formatMontant(ligne.prix * ligne.nb)}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Prix par nuitée</span>
                                                <span className="reservation-value">
                                                    {formatMontant(reservation.appartement?.prix2 || 0)}
                                                </span>
                                            </div>
                                        )}

                                    </div>

                                    {/* Colonne droite - Période */}
                                    <div className="col-md-6">
                                        <h6 className="fw-bold mb-3">
                                            <BiCalendar className="me-2" />
                                            Période d'estivage
                                        </h6>
                                        <div className="reservation-detail">
                                            <span className="reservation-label">Date d'entrée</span>
                                            <span className="reservation-value">
                                                {formatDate(reservation?.dateEntree as any)}
                                            </span>
                                        </div>
                                        <div className="reservation-detail">
                                            <span className="reservation-label">Date de départ</span>
                                            <span className="reservation-value">
                                                {formatDate(reservation?.dateDepart as any)}
                                            </span>
                                        </div >
                                        <div className="reservation-detail">
                                            <span className="reservation-label">Nombre de nuitées</span>
                                            <span className="reservation-value">
                                                {nbNuits} nuitée{nbNuits > 1 ? 's' : ''}
                                            </span>
                                        </div>

                                        {reservation.serviceNettoyage ? (
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Service nettoyage</span>
                                                <span className="reservation-value text-success">
                                                    <BiCheckCircle className="me-1" />
                                                    Inclus ({formatMontant(reservation.montantServiceNettoyage)})
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Service nettoyage</span>
                                                <span className="reservation-value text-danger">
                                                    <BiSolidXCircle className="me-1" />
                                                    Non inclus
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Total — toujours le montant réellement payé, jamais recalculé */}
                                <div className="mt-4 pt-3 border-top">
                                    <div className="d-flex justify-content-between align-items-center">
                                        <span className="fw-bold fs-5">Total</span>
                                        <span className="total-amount fs-4">{formatMontant(reservation.montantTotal)}</span>
                                    </div>
                                    {/* <div className="text-muted small mt-2">
                                        <BiCheckCircle className="text-success me-1" />
                                        Réservation confirmée le {formatDate(reservation.dateReservation)}
                                    </div> */}
                                </div>
                            </div>
                        </div>
                    )}


                </div>
            </div>

            {/* Modal d'alerte */}
            <AlertModal
                isOpen={showAlert}
                onClose={() => setShowAlert(false)}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                confirmText="Fermer"
            />
        </div >
    );
};

export default DossierEstivageHorsEteView;
