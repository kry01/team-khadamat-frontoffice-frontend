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
import DossierEstivageApi from '../api/DossierEstivageApi';
import AdherentApi from '../api/AdherentApi';
import ChoixEstivageApi from '../api/ChoixEstivageApi';
import ReservationApi from '../api/ReservationApi';
import AlertModal from '../components/AlertModal';
import { DossierEstivageEte } from '../model/DossierEstivageEte';
import { ReservationDTO } from '../model/ReservationDTO';
import { Appartement } from '../model/Appartement';
import { Periode } from '../model/Periode';
import AppartementApi from '../api/AppartementApi';
import PeriodeApi from '../api/PeriodeApi';
import { useAuth } from '../contexts/AuthContext';
import { Button, Modal } from 'react-bootstrap';
import EstivagePrestationApi from '../api/EstivagePrestationApi';
import { EstivagePrestation } from '../model/EstivagePrestation';

interface ChoixDetails {
    id: number;
    numeroPriorite: number;
    version?: number;
    dateCreation?: string;
    statut?: string;
    centre?: {
        id: number;
        nom: string;
        ville: string;
        region: string;
        capaciteMax?: number;
        adresse?: string;
        typeLogement?: string;
    };
    facture?: {
        id: number;
        code: string;
        montant: number;
        date: string;
        typeFacture: string;
        statut?: string;
    };
    dossier?: {
        id: number;
        numeroDossier: string;
    };
}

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
    periode?: Periode;
}

const DossierEstivageView: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout, isAuthenticated } = useAuth();

    const { dossierId } = location.state as { dossierId: number };
    const { templateId } = location.state as { templateId?: number } || {};
    const { prestationId } = location.state as { prestationId?: number } || {};

    // États
    const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
    const [adherent, setAdherent] = useState<AdherentDetails | null>(null);
    const [choixList, setChoixList] = useState<ChoixDetails[]>([]);
    const [reservation, setReservation] = useState<ReservationDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingChoices, setLoadingChoices] = useState(false);
    const [timeoutReached, setTimeoutReached] = useState(false);
    const [isRetraite, setIsRetraite] = useState(false);
    const [isDcd, setIsDcd] = useState(false);
    const [showFormulaModal, setShowFormulaModal] = useState(false);

    const [prestation, setPrestation] = useState<EstivagePrestation>({});

    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: '',
        message: '',
        type: 'info' as 'info' | 'warning' | 'success' | 'error',
    });

    const [facturesScan, setFacturesScan] = useState<any[] | null>(null);

    const loadFacturesScan = useCallback(async () => {
        if (!dossierId || !dossier?.scanFacturesDocument) return;
        const response = DossierEstivageApi.getFacturesScan(dossierId);
        const facturesRecues = (await response).data || [];

        const facturesFiltrees = dossier?.dernierStatut === 'RESCAN' || dossier?.dernierStatut === 'VALIDE' || dossier.dernierStatut === "VISE" || dossier.dernierStatut === "VIRE"
            ? facturesRecues.filter((f: any) => f.valide === true)
            : facturesRecues;

        setFacturesScan(facturesFiltrees);
    }, [dossierId, dossier?.scanFacturesDocument]);

    useEffect(() => {
        if (dossierId && dossier?.scanFacturesDocument) {
            loadFacturesScan();
        }
    }, [dossierId, dossier?.scanFacturesDocument, loadFacturesScan]);

    const voirDocumentScan = async () => {
        try {
            const response = await DossierEstivageApi.telechargerScanDocument(dossier?.id!);
            const contentType = response.headers['content-type'] || 'application/octet-stream';
            const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: contentType }));
            window.open(blobUrl, '_blank');
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
        } catch (error) {
            console.error('Erreur téléchargement document', error);
            showAlertModal('Erreur', 'Impossible d\'ouvrir le document.', 'error');
        }
    };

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

    // Charger les choix
    const loadChoix = useCallback(async () => {
        if (!dossierId) return;

        try {
            setLoadingChoices(true);
            const response = await ChoixEstivageApi.getChoixByDossierId(dossierId);
            setChoixList(response.data || []);
        } catch (error) {
            console.error('Erreur chargement choix'
                // , error
            );
            setChoixList([]);
        } finally {
            setLoadingChoices(false);
        }
    }, [dossierId]);

    // Charger la réservation payée
    const loadReservation = useCallback(async () => {
        if (!dossierId) return;

        try {
            // Récupérer toutes les réservations du dossier
            const reservationsResponse = await ReservationApi.getReservationsByDossier(dossierId);
            const reservations = reservationsResponse.data || [];

            // Trouver la réservation avec statut PAYEE
            const reservationPayee = reservations.find((r: ReservationDTO) => r.statut === 'PAYEE');

            if (reservationPayee) {
                // Charger les détails de l'appartement
                const appartementResponse = await AppartementApi.getAppartementById(reservationPayee.appartementId);
                // Charger les détails de la période
                const periodeResponse = await PeriodeApi.getPeriodeById(reservationPayee.periodeId);

                setReservation({
                    ...reservationPayee,
                    appartement: appartementResponse.data,
                    periode: periodeResponse.data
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

            const response = await DossierEstivageApi.getDossierEstivageEteById(dossierId);

            if (!response.data) {
                throw new Error('Dossier non trouvé');
            }

            setDossier(response.data);

            if (response.data.adherentId) {
                await loadAdherent(response.data.adherentId);
            }

            await loadChoix();
            await loadReservation();

        } catch (error) {
            console.error('Erreur chargement dossier'
                // , error
            );
            showAlertModal('Erreur', 'Impossible de charger le dossier', 'error');
        } finally {
            setLoading(false);
        }
    }, [dossierId, loadAdherent, loadChoix, loadReservation]);

    useEffect(() => {
        if (dossierId) {
            loadDossier();
        } else {
            setLoading(false);
        }
    }, [dossierId, loadDossier]);

    // Vérifier si l'adhérent est retraité
    useEffect(() => {
        const checkRetraite = async () => {
            setIsRetraite(dossier?.actifRetraite?.toLowerCase() === "ret");
        }
        const checkDCD = async () => {
            setIsDcd(dossier?.actifRetraite?.toLowerCase() === "dcd");
        }

        if (dossier) {
            checkRetraite();
            checkDCD();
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


    // Fonction pour calculer IA(i) selon l'ancienneté (NOUVELLE FORMULE)
    const getIAValue = (anciennete: any) => {
        if (!anciennete) return 0;
        if (anciennete < 4) {
            return anciennete / 4;
        } else if (anciennete >= 4 && anciennete < 10) {
            return (1.5 * anciennete) - 5;
        } else {
            return anciennete;
        }
    };

    // Fonction pour calculer IB(i) pour les actifs
    const getIBValue = (derniereAnneeBenefice: any) => {
        if (!derniereAnneeBenefice) return 250;
        if (derniereAnneeBenefice < currentYear - 7) return 200;
        if (derniereAnneeBenefice < currentYear - 6) return 150;
        if (derniereAnneeBenefice < currentYear - 5) return 125;
        if (derniereAnneeBenefice < currentYear - 4) return 100;
        if (derniereAnneeBenefice < currentYear - 3) return 75;
        return 0;
    };

    // Fonction pour calculer IB(i) pour les retraités/décédés
    const getIBValueForRetraite = (derniereAnneeBenefice: any) => {
        if (!derniereAnneeBenefice) return 250;
        if (derniereAnneeBenefice < currentYear - 7) return 200;
        if (derniereAnneeBenefice < currentYear - 6) return 150;
        if (derniereAnneeBenefice < currentYear - 5) return 125;
        if (derniereAnneeBenefice < currentYear - 4) return 100;
        if (derniereAnneeBenefice < currentYear - 3) return 75;
        if (derniereAnneeBenefice < currentYear - 2) return 50;
        if (derniereAnneeBenefice < currentYear - 1) return 25;
        if (derniereAnneeBenefice < currentYear) return 0;
        return 0;
    };

    // Charger la prestation
    useEffect(() => {
        if (prestationId) {
            chargerPrestation();
        }
    }, [prestationId]);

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
    const estDcd = dossier?.actifRetraite === "dcd";
    const getAge = (): number => {
        if (estDcd) {
            return prestation.ageAyd!;
        }
        const age = (new Date(prestation.dateRef!).getTime() - new Date(dossier?.dateNaissance!).getTime()) /
            (1000 * 60 * 60 * 24 * 365.25);
        return age;
    };
    const getStatusText = (dernierStatut: string) => {
        switch (dernierStatut) {
            case "SELECTIONNE": return "Sélectionné";
            case "PAYE": return "Payé";
            case "VISE": return "Traitement en cours";
            case "VIRE": return "Viré";
            case "ENVOYE": return "Envoyé";
            case "VALIDE": return "Traitement en cours";
            case "REJETE_AVANT_SELECTION": return "Rejeté";
            case "REJET_DEFINITIF": return "Rejeté définitivement";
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
            case 'ENVOYE':
            case 'SELECTIONNE':
            case 'PAYE':
            case 'VISE':
            case 'VIRE':
            case "DOCS_ENVOYES":
            case "RESCAN":
            case "VALIDE":
                return 'bg-success';
            case 'BROUILLON':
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
            case 'REJET_DEFINITIF':
                return 'bg-danger';
            case 'REJETE':
                return 'bg-danger';
            case 'ANNULÉ':
                return 'bg-secondary';
            default:
                return 'bg-secondary';
        }
    };

    const sortedChoices = [...choixList].sort((a, b) => a.numeroPriorite - b.numeroPriorite);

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
                        onClick={() => navigate('/estivage', { state: { templateId, matricule: user?.matricule } })}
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
                        onClick={() => navigate('/estivage', { state: { templateId, matricule: user?.matricule } })}
                    >
                        <BiArrowBack className="me-2" />
                        Retour à la liste
                    </button>
                </div>
            </div>
        );
    }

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
                            onClick={() => navigate('/estivage', { state: { templateId, matricule: user?.matricule } })}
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
                                            {(dossier.dernierStatut === 'REJETE' || dossier.dernierStatut === 'REJETE_AVANT_SELECTION' || dossier.dernierStatut === 'REJETE_APRES_SELECTION' || dossier.dernierStatut === 'REJET_POUR_RESCAN' || dossier.dernierStatut === 'REJET_DEFINITIF') && dossier?.motif && (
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
                                        <div className="info-label">Score</div>
                                        <div className="info-value score-value">
                                            {dossier.score?.toFixed(2) || '0.00'}
                                            <button
                                                className="formula-info-btn"
                                                onClick={() => setShowFormulaModal(true)}
                                                aria-label="Voir le détail de la formule"
                                                type="button"
                                            >
                                                <BiInfoCircle className="formula-icon" />
                                            </button>
                                        </div>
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
                        {/* Modal pour la formule de calcul détaillée */}
                        <Modal
                            show={showFormulaModal}
                            onHide={() => setShowFormulaModal(false)}
                            size="lg"
                            centered
                            scrollable
                        >
                            <Modal.Header closeButton className="bg-light">
                                <Modal.Title>
                                    Formule détaillée de calcul du score
                                </Modal.Title>
                            </Modal.Header>
                            <Modal.Body>
                                {!isRetraite && !isDcd ? (
                                    // Première formule: pour les actifs (non retraité et non décédé)
                                    <div>
                                        <h5 className="text-primary mb-3"> Formule pour les adhérents actifs</h5>

                                        <div className="alert alert-info">
                                            <strong className="fs-5">S(i) = ([(3 × IA(i)) / (1 + 3 × D(i))] + IB(i)) × (1 + 5% × C(i))</strong>
                                        </div>

                                        <h6 className="mt-4 mb-3"> Légende des variables:</h6>
                                        <table className="table table-sm table-bordered">
                                            <thead className="table-light">
                                                <tr>
                                                    <th>Variable</th>
                                                    <th>Signification</th>
                                                    <th>Valeur pour cet adhérent</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr>
                                                    <td className="fw-bold">A(i)</td>
                                                    <td>Ancienneté dans l'administration</td>
                                                    <td>{dossier.anciennete?.toFixed(2)} ans</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">IA(i)</td>
                                                    <td>Indicateur d'ancienneté pondéré</td>
                                                    <td className="text-primary">{getIAValue(dossier.anciennete)?.toFixed(2)}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">B(i)</td>
                                                    <td>Dernière année de bénéfice</td>
                                                    <td>{dossier.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">IB(i)</td>
                                                    <td>Indicateur de bénéfice</td>
                                                    <td className="text-primary">{getIBValue(dossier.anneeDernierBenefice)}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">D(i)</td>
                                                    <td>Nombre de bénéfices déjà obtenus</td>
                                                    <td>{dossier.nbBenefice || 0}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">C(i)</td>
                                                    <td>Nombre d'enfants à charge</td>
                                                    <td>{dossier.nbEnfants || 0}</td>
                                                </tr>
                                            </tbody>
                                        </table>

                                        <h6 className="mt-4 mb-3"> Calcul de IA(i) (indicateur d'ancienneté):</h6>
                                        <div className="bg-light p-3 rounded mb-3">
                                            <p className="mb-2"><strong>Règles de calcul:</strong></p>
                                            <ul className="mb-0">
                                                <li>Si A(i) &lt; 4 ans: <strong>IA(i) = A(i) / 4</strong></li>
                                                <li>Si 4 ≤ A(i) &lt; 10 ans: <strong>IA(i) = (1,5 × A(i)) - 5</strong></li>
                                                <li>Si A(i) ≥ 10 ans: <strong>IA(i) = A(i)</strong></li>
                                            </ul>
                                            <hr />
                                            <p className="mb-0 mt-2">
                                                <strong>Application numérique:</strong><br />
                                                A(i) = {dossier.anciennete?.toFixed(2)} ans →
                                                {dossier.anciennete && dossier.anciennete < 4 && ` IA(i) = ${dossier.anciennete?.toFixed(2)} / 4 = ${getIAValue(dossier.anciennete)?.toFixed(2)}`}
                                                {dossier.anciennete && dossier.anciennete >= 4 && dossier.anciennete < 10 && ` IA(i) = (1,5 × ${dossier.anciennete?.toFixed(2)}) - 5 = ${(1.5 * dossier.anciennete) - 5} = ${getIAValue(dossier.anciennete)?.toFixed(2)}`}
                                                {dossier.anciennete && dossier.anciennete >= 10 && ` IA(i) = ${dossier.anciennete?.toFixed(2)}`}
                                            </p>
                                        </div>

                                        <h6 className="mt-4 mb-3"> Calcul de IB(i) (indicateur de bénéfice):</h6>
                                        <div className="bg-light p-3 rounded mb-3">
                                            <p className="mb-2"><strong>Règles de calcul:</strong></p>
                                            <table className="table table-sm table-bordered">
                                                <thead className="table-light">
                                                    <tr>
                                                        <th>Situation</th>
                                                        <th>Condition</th>
                                                        <th>IB(i)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr><td>Jamais bénéficié</td><td>B(i) = 0 ou non servie</td><td className="fw-bold">250</td></tr>
                                                    <tr><td>Très ancien bénéfice</td><td>B(i) &lt; {currentYear - 7}</td><td className="fw-bold">200</td></tr>
                                                    <tr><td>Ancien bénéfice</td><td>B(i) &lt; {currentYear - 6}</td><td className="fw-bold">150</td></tr>
                                                    <tr><td>Bénéfice ancien</td><td>B(i) &lt; {currentYear - 5}</td><td className="fw-bold">125</td></tr>
                                                    <tr><td>Bénéfice récent</td><td>B(i) &lt; {currentYear - 4}</td><td className="fw-bold">100</td></tr>
                                                    <tr><td>Bénéfice très récent</td><td>B(i) &lt; {currentYear - 3}</td><td className="fw-bold">75</td></tr>
                                                    <tr><td>Bénéfice récent</td><td>B(i) ≥ {currentYear - 3}</td><td className="fw-bold">0</td></tr>
                                                </tbody>
                                            </table>
                                            <hr />
                                            <p className="mb-0 mt-2">
                                                <strong>Application numérique:</strong><br />
                                                B(i) = {dossier.anneeDernierBenefice || 'Jamais bénéficié'} →
                                                {!dossier.anneeDernierBenefice && ` IB(i) = 250`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice < currentYear - 7 && ` IB(i) = 200`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice < currentYear - 6 && dossier.anneeDernierBenefice >= currentYear - 7 && ` IB(i) = 150`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice < currentYear - 5 && dossier.anneeDernierBenefice >= currentYear - 6 && ` IB(i) = 125`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice < currentYear - 4 && dossier.anneeDernierBenefice >= currentYear - 5 && ` IB(i) = 100`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice < currentYear - 3 && dossier.anneeDernierBenefice >= currentYear - 4 && ` IB(i) = 75`}
                                                {dossier.anneeDernierBenefice && dossier.anneeDernierBenefice >= currentYear - 3 && ` IB(i) = 0`}
                                            </p>
                                        </div>

                                        <h6 className="mt-4 mb-3"> Calcul détaillé du score:</h6>
                                        <div className="bg-light p-3 rounded">
                                            <p><strong>Étape 1: Calcul du ratio d'ancienneté</strong></p>
                                            <p className="font-monospace ms-3">
                                                (3 × IA) / (1 + 3 × D) = (3 × {getIAValue(dossier.anciennete)?.toFixed(2)}) / (1 + 3 × {dossier.nbBenefice || 0})<br />
                                                = {3 * getIAValue(dossier.anciennete)} / {1 + 3 * (dossier.nbBenefice || 0)}<br />
                                                = {((3 * getIAValue(dossier.anciennete)) / (1 + 3 * (dossier.nbBenefice || 0))).toFixed(2)}
                                            </p>

                                            <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                                            <p className="font-monospace ms-3">
                                                Ratio + IB = {((3 * getIAValue(dossier.anciennete)) / (1 + 3 * (dossier.nbBenefice || 0))).toFixed(2)} + {getIBValue(dossier.anneeDernierBenefice)}<br />
                                                = {(((3 * getIAValue(dossier.anciennete)) / (1 + 3 * (dossier.nbBenefice || 0))) + getIBValue(dossier.anneeDernierBenefice)).toFixed(2)}
                                            </p>

                                            <p><strong>Étape 3: Application du bonus familial (5% par enfant)</strong></p>
                                            <p className="font-monospace ms-3">
                                                Résultat × (1 + 5% × C) = {(((3 * getIAValue(dossier.anciennete)) / (1 + 3 * (dossier.nbBenefice || 0))) + getIBValue(dossier.anneeDernierBenefice)).toFixed(2)} × (1 + 0.05 × {dossier.nbEnfants || 0})<br />
                                                = {(((3 * getIAValue(dossier.anciennete)) / (1 + 3 * (dossier.nbBenefice || 0))) + getIBValue(dossier.anneeDernierBenefice)).toFixed(2)} × {(1 + 0.05 * (dossier.nbEnfants || 0)).toFixed(2)}<br />
                                                = <strong className="text-primary fs-6">{dossier.score?.toFixed(2)} points</strong>
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    // Deuxième formule: pour les retraités ou décédés
                                    <div>
                                        <h5 className="text-primary mb-3">
                                            Formule pour les {isRetraite ? 'retraités' : isDcd ? 'ayants droit' : ''}
                                        </h5>

                                        <div className="alert alert-info">
                                            <strong className="fs-5">S(i) = (3 × Âge(i)) / (1 + 3 × D(i)) + IB(i)</strong>
                                        </div>

                                        <h6 className="mt-4 mb-3"> Légende des variables:</h6>
                                        <table className="table table-sm table-bordered">
                                            <thead className="table-light">
                                                <tr>
                                                    <th>Variable</th>
                                                    <th>Signification</th>
                                                    <th>Valeur pour cet adhérent</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr>
                                                    <td className="fw-bold">Âge(i)</td>
                                                    <td>Âge de l'adhérent</td>
                                                    <td>{getAge().toFixed(2)} ans</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">B(i)</td>
                                                    <td>Dernière année de bénéfice</td>
                                                    <td>{dossier.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">IB(i)</td>
                                                    <td>Indicateur de bénéfice</td>
                                                    <td className="text-primary">{getIBValueForRetraite(dossier.anneeDernierBenefice)}</td>
                                                </tr>
                                                <tr>
                                                    <td className="fw-bold">D(i)</td>
                                                    <td>Nombre de bénéfices déjà obtenus</td>
                                                    <td>{dossier.nbBenefice || 0}</td>
                                                </tr>
                                            </tbody>
                                        </table>

                                        <h6 className="mt-4 mb-3">Calcul détaillé du score:</h6>
                                        <div className="bg-light p-3 rounded">
                                            <p><strong>Étape 1: Calcul du ratio d'âge</strong></p>
                                            <p className="font-monospace ms-3">
                                                (3 × Âge) / (1 + 3 × D) = (3 × {getAge().toFixed(2)}) / (1 + 3 × {dossier.nbBenefice || 0})<br />
                                                = {3 * getAge()} / {1 + 3 * (dossier.nbBenefice || 0)}<br />
                                                = {((3 * getAge()) / (1 + 3 * (dossier.nbBenefice || 0))).toFixed(2)}
                                            </p>

                                            <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                                            <p className="font-monospace ms-3">
                                                Ratio + IB = {((3 * getAge()) / (1 + 3 * (dossier.nbBenefice || 0))).toFixed(2)} + {getIBValueForRetraite(dossier.anneeDernierBenefice)}<br />
                                                = {(((3 * getAge()) / (1 + 3 * (dossier.nbBenefice || 0))) + getIBValueForRetraite(dossier.anneeDernierBenefice)).toFixed(2)}<br />
                                                = <strong className="text-primary fs-6">{dossier.score?.toFixed(2)} points</strong>
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </Modal.Body>
                            <Modal.Footer>
                                <Button variant="secondary" onClick={() => setShowFormulaModal(false)}>
                                    Fermer
                                </Button>
                            </Modal.Footer>
                        </Modal>
                        {/* Section 2: Informations personnelles */}
                        {/* <div className="info-section">
                            <div className="section-title">
                                <BiUser className="me-2" />
                                Informations personnelles
                            </div>
                            <div className="row g-3">
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Nom complet</div>
                                        <div className="info-value">{adherent?.nom_prenom_adherent || 'Non disponible'}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Téléphone</div>
                                        <div className="info-value">{dossier.telephone || 'Non disponible'}</div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-4">
                                    <div className="info-item">
                                        <div className="info-label">Email</div>
                                        <div className="info-value">{dossier.email || 'Non disponible'}</div>
                                    </div>
                                </div>
                                <div className="col-12">
                                    <div className="info-item">
                                        <div className="info-label">Adresse</div>
                                        <div className="info-value">{dossier.adresse || 'Non disponible'}</div>
                                    </div>
                                </div>
                            </div>
                        </div> */}

                        {/* Section 3: Données de calcul */}
                        <div className="info-section">
                            <div className="section-title">
                                <BiCalculator className="me-2" />
                                Éléments de calcul
                            </div>
                            {(isRetraite || isDcd) && (
                                <div className="row g-3">
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Âge</div>
                                            <div className="info-value">{dossier.age?.toFixed(0)} ans</div>
                                        </div>
                                    </div>
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Nombre de bénéfices</div>
                                            <div className="info-value">{dossier.nbBenefice}</div>
                                        </div>
                                    </div>
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Dernière année de bénéfice</div>
                                            <div className="info-value">{dossier.anneeDernierBenefice || 'Jamais'}</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {!isRetraite && !isDcd && (
                                <div className="row g-3">
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Nombre d'enfants</div>
                                            <div className="info-value">{dossier.nbEnfants}</div>
                                        </div>
                                    </div>
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Ancienneté</div>
                                            <div className="info-value">{dossier.anciennete?.toFixed(2) || '0'} ans</div>
                                        </div>
                                    </div>
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Nombre de bénéfices</div>
                                            <div className="info-value">{dossier.nbBenefice}</div>
                                        </div>
                                    </div>
                                    <div className="col-12 col-md-3">
                                        <div className="info-item">
                                            <div className="info-label">Dernière année de bénéfice</div>
                                            <div className="info-value">{dossier.anneeDernierBenefice || 'Jamais'}</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Section 4: Choix */}
                        <div className="info-section">
                            <div className="section-title d-flex justify-content-between align-items-center">
                                <span>
                                    <BiListCheck className="me-2" />
                                    Choix ({sortedChoices.length})
                                </span>
                            </div>

                            {loadingChoices ? (
                                <div className="text-center py-4">
                                    <div className="spinner-border text-primary" role="status">
                                        <span className="visually-hidden">Chargement...</span>
                                    </div>
                                    <p className="mt-2">Chargement des choix...</p>
                                </div>
                            ) : sortedChoices.length > 0 ? (
                                <div className="table-responsive">
                                    <table className="table table-bordered table-hover align-middle text-center mb-0">
                                        <thead className="table-light">
                                            <tr>
                                                <th>Priorité</th>
                                                <th>Type</th>
                                                <th>Centre / Facture</th>
                                                <th>Ville</th>
                                                <th>Montant</th>
                                                {(dossier.dernierStatut === 'SELECTIONNE' || dossier.dernierStatut === 'VISE' || dossier.dernierStatut === 'VIRE' || dossier.dernierStatut === 'PAYE') && dossier.choix?.some(c => c.statut === 'ATTRIBUE') && (
                                                    <th>Attribution</th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sortedChoices.map((choix, index) => {
                                                const isAffecte = (choix.statut === 'SELECTIONNE' || choix.statut === 'ATTRIBUE');
                                                return (
                                                    <tr key={choix.id || index}>
                                                        <td style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }}>
                                                            <span className="badge fs-6" style={{ background: "#009bb4" }}>
                                                                {choix.numeroPriorite}
                                                            </span>
                                                        </td>
                                                        <td style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }}>
                                                            <span className={`badge ${choix.centre?.typeLogement === "Centre estivage"
                                                                ? "bg-primary bg-opacity-10 text-primary"
                                                                : choix.centre?.typeLogement === "Location"
                                                                    ? "badge-location"
                                                                    : "bg-success bg-opacity-10 text-success"
                                                                }`}>
                                                                {choix.centre?.typeLogement === "Centre estivage"
                                                                    ? 'Centre'
                                                                    : choix.centre?.typeLogement === "Location"
                                                                        ? 'Location'
                                                                        : choix.facture
                                                                            ? 'Remboursement'
                                                                            : 'Inconnu'}
                                                            </span>
                                                        </td>
                                                        <td className="fw-bold"
                                                            style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }}>
                                                            {choix.centre
                                                                ? choix.centre.nom
                                                                : choix.facture
                                                                    ? choix.facture.typeFacture
                                                                    : '-'}
                                                        </td>
                                                        <td style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }}>
                                                            {choix.centre?.ville || '-'}
                                                        </td>
                                                        <td className="text-success"
                                                            style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }}>
                                                            {choix.facture?.montant
                                                                ? `${choix.facture.montant} Dhs`
                                                                : '-'}
                                                        </td>
                                                        {(dossier.dernierStatut === 'SELECTIONNE' || dossier.dernierStatut === 'VISE' || dossier.dernierStatut === 'VIRE' || dossier.dernierStatut === 'PAYE') && (
                                                            <td style={{ backgroundColor: isAffecte ? '#d1e7dd' : 'transparent' }} >
                                                                {choix.statut === 'ATTRIBUE' ? (
                                                                    <span className="badge bg-success">
                                                                        <BiCheckCircle className="me-1" />
                                                                        Attribué
                                                                    </span>
                                                                ) : (
                                                                    '-'
                                                                )}
                                                            </td>
                                                        )}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-4">
                                    <p className="text-muted">Aucun choix enregistré</p>
                                </div>
                            )}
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
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Prix par nuitée</span>
                                                <span className="reservation-value">
                                                    {formatMontant(reservation.appartement?.prixHauteSaison || 0)}
                                                </span>
                                            </div>
                                            {reservation.appartement?.centreEstivage?.typeLogement === 'Location' && reservation.appartement.description ? (
                                                <div className="reservation-detail reservation-detail-descriptif">
                                                    <span className="reservation-label">Descriptif</span>
                                                    <span
                                                        className="reservation-value reservation-value-descriptif"
                                                        dangerouslySetInnerHTML={{ __html: reservation.appartement.description }}
                                                    />
                                                </div>
                                            ) : null}
                                        </div>

                                        {/* Colonne droite - Période */}
                                        <div className="col-md-6">
                                            <h6 className="fw-bold mb-3">
                                                <BiCalendar className="me-2" />
                                                Période
                                            </h6>
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Date d'entrée</span>
                                                <span className="reservation-value">
                                                    {formatDate(reservation.periode?.dateEntree as any)}
                                                </span>
                                            </div>
                                            <div className="reservation-detail">
                                                <span className="reservation-label">Date de départ</span>
                                                <span className="reservation-value">
                                                    {formatDate(reservation.periode?.dateDepart as any)}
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

                                    {/* Total */}
                                    <div className="mt-4 pt-3 border-top">
                                        <div className="d-flex justify-content-between align-items-center">
                                            <span className="fw-bold fs-5">Total payé</span>
                                            <span className="total-amount fs-4">{formatMontant(reservation.montantTotal)}</span>
                                        </div>
                                        <div className="text-muted small mt-2">
                                            <BiCheckCircle className="text-success me-1" />
                                            Réservation confirmée le {formatDate(reservation.dateReservation)}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {
                            dossier.scanFacturesDocument && (
                                <div className="info-section">
                                    <div className="section-title d-flex justify-content-between align-items-center">
                                        <span>
                                            <BiFile className="me-2" />
                                            Factures transmises
                                        </span>

                                        <button
                                            className="btn btn-outline-primary btn-sm"
                                            onClick={voirDocumentScan}
                                        >
                                            <BiFile className="me-2" />
                                            Voir le document envoyé
                                        </button>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="table table-bordered table-hover align-middle text-center">
                                            <thead className="table-light">
                                                <tr>
                                                    <th></th>
                                                    <th>Date d'entrée</th>
                                                    <th>Date de départ</th>
                                                    <th>Montant payé par nuitée</th>
                                                    <th>Nombre de jours</th>
                                                    <th>Montant total TTC de la facture</th>
                                                    {dossier.dernierStatut === 'VIRE' && (
                                                        <>
                                                            <th>Montant remboursé (par nuitée)</th>
                                                            <th>Nombre de jours remboursés</th>
                                                            <th>Montant total remboursé</th>
                                                        </>
                                                    )}
                                                </tr>
                                            </thead>

                                            <tbody>

                                                {facturesScan?.map((facture, index) => {

                                                    const nbJours =
                                                        Math.ceil(
                                                            (new Date(facture.dateDepart).getTime() -
                                                                new Date(facture.dateEntree).getTime())
                                                            / (1000 * 60 * 60 * 24)
                                                        );

                                                    const total = nbJours * facture.montantParNuitee;
                                                    const montantRembourse = Number(facture.montantRembourse) || 0;
                                                    const nbJoursRembourse = Number(facture.nbJoursRembourse) || 0;
                                                    const totalRembourse = montantRembourse * nbJoursRembourse;

                                                    return (
                                                        <tr key={index}>
                                                            <td>{index + 1}</td>

                                                            <td>
                                                                {new Date(facture.dateEntree).toLocaleDateString("fr-FR")}
                                                            </td>

                                                            <td>
                                                                {new Date(facture.dateDepart).toLocaleDateString("fr-FR")}
                                                            </td>
                                                            <td>
                                                                {Number(facture.montantParNuitee).toLocaleString("fr-FR", {
                                                                    minimumFractionDigits: 2,
                                                                    maximumFractionDigits: 2
                                                                })} {facture.devise}
                                                            </td>
                                                            <td>{nbJours}</td>

                                                            <td className="fw-bold text-success">
                                                                {total.toLocaleString("fr-FR")} {facture.devise}
                                                            </td>

                                                            {dossier.dernierStatut === 'VIRE' && (
                                                                <>
                                                                    {/* Toujours en DH : montantRembourse est calculé côté serveur en DH quelle que soit la devise de la facture */}
                                                                    <td>{montantRembourse.toLocaleString("fr-FR")} DH</td>
                                                                    <td>{nbJoursRembourse}</td>
                                                                    <td className="fw-bold text-success">{totalRembourse.toLocaleString("fr-FR")} DH</td>
                                                                </>
                                                            )}
                                                        </tr>
                                                    );
                                                })}
                                                {dossier.dernierStatut === 'VIRE' && (

                                                    <tr className="table-primary fw-bold">
                                                        <td colSpan={4}>TOTAUX</td>

                                                        <td>
                                                            {
                                                                (facturesScan ?? []).reduce((sum, f) => {

                                                                    const nb =
                                                                        Math.ceil(
                                                                            (new Date(f.dateDepart).getTime() -
                                                                                new Date(f.dateEntree).getTime())
                                                                            / (1000 * 60 * 60 * 24)
                                                                        );

                                                                    return sum + nb;

                                                                }, 0)
                                                            }
                                                        </td>

                                                        <td></td>


                                                        <td></td>
                                                        <td>
                                                            {(facturesScan ?? []).reduce((sum, f) => sum + (Number(f.nbJoursRembourse) || 0), 0)}
                                                        </td>
                                                        <td>
                                                            {(facturesScan ?? [])
                                                                .reduce((sum, f) => {
                                                                    const mr = Number(f.montantRembourse) || 0;
                                                                    const nr = Number(f.nbJoursRembourse) || 0;
                                                                    return sum + mr * nr;
                                                                }, 0)
                                                                .toLocaleString("fr-FR").toFixed(2)} DH
                                                        </td>


                                                    </tr>
                                                )}

                                            </tbody>
                                        </table>
                                        {dossier.dernierStatut === "VIRE" ? (
                                            <div className="d-flex justify-content-end align-items-center gap-2 p-3 bg-light border border-top-0 rounded-bottom">
                                                <span className="fw-semibold text-muted">Montant à virer :</span>
                                                <span className="fw-bold text-success fs-5">
                                                    {dossier?.montantVire!.toFixed(2)} DH
                                                </span>
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            )
                        }

                        {/* Section 5: Historique */}
                        {/* <div className="info-section">
                            <div className="section-title">
                                <BiTime className="me-2" />
                                Historique
                            </div>

                            <div className="table-responsive">
                                <table className="table table-bordered table-striped">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Statut</th>
                                            <th>Détail</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[...(dossier.historique ?? [])]
                                            .sort((a, b) => {
                                                const dateA = new Date(a.dateModif ?? 0).getTime();
                                                const dateB = new Date(b.dateModif ?? 0).getTime();
                                                return dateB - dateA;
                                            })
                                            .map((h, index) => (
                                                <tr key={index}>
                                                    <td>
                                                        {h.dateModif
                                                            ? formatDate(
                                                                typeof h.dateModif === "string"
                                                                    ? h.dateModif
                                                                    : h.dateModif.toISOString()
                                                            )
                                                            : ""}
                                                    </td>
                                                    <td>{getStatusText(h.statut!)}</td>
                                                    <td>{h.detail}</td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div> */}
                    </div>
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

export default DossierEstivageView;