import React, { useState, useEffect, JSX } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BiArrowBack, BiCheck, BiInfoCircle, BiLock, BiUser, BiCalculator, BiBuilding, BiReceipt, BiListCheck, BiCalendar, BiFile, BiUpArrow, BiDownArrow, BiHome, BiCheckCircle, BiX, BiPrinter, BiTrash, BiEnvelope } from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import DossierEstivageApi from '../api/DossierEstivageApi';
import CentreEstivageApi from '../api/CentreEstivageApi';
import FactureApi from '../api/FactureApi';
import AdherentApi from '../api/AdherentApi';
import { DossierEstivageEte } from '../model/DossierEstivageEte';
import { Adherent } from '../model/Adherent';
import '../css/DossierEstivageFlow.css';
import { CentreEstivage } from '../model/CentreEstivage';
import EstivagePrestationApi from '../api/EstivagePrestationApi';
import { EstivagePrestation } from '../model/EstivagePrestation';
import { useAuth } from '../contexts/AuthContext';
import { Button, Modal } from 'react-bootstrap';

const DossierEstivageFlow: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isAuthenticated, logout } = useAuth();
    const { prestationId } = location.state as { prestationId?: number } || {};
    const { templateId } = location.state as { templateId?: number } || {};
    const { matricule: locationMatricule } = location.state as { matricule?: number } || {};

    // Utiliser le matricule du contexte d'authentification ou du state
    const matricule = user?.matricule || locationMatricule;    // États principaux
    const [currentStep, setCurrentStep] = useState(1);
    const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
    const [adherent, setAdherent] = useState<Adherent | null>(null);
    // const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [locations, setLocations] = useState<CentreEstivage[]>([]);
    const [centres, setCentres] = useState<CentreEstivage[]>([]);
    const [factures, setFactures] = useState<any[]>([]);
    const [choixSelectionnes, setChoixSelectionnes] = useState<Array<{
        locationId?: number;
        centreId?: number;
        factureId?: number;
        numeroPriorite: number;
        nom?: string;
        type: 'CENTRE' | 'LOCATION' | 'FACTURE';
    }>>([]);

    // Données de l'adhérent
    const [adherentData, setAdherentData] = useState({
        matricule: matricule,
        gsm: '',
        adresse: '',
        email: '',
        nbEnfants: 0,
        anciennete: 0,
        nbBenefice: 0,
        anneeDernierBenefice: new Date().getFullYear() - 5,
    });

    // Score calculé
    const [scoreCalcule, setScoreCalcule] = useState<number | null>(null);

    // Prestation
    const [prestation, setPrestation] = useState<EstivagePrestation>({});

    // États pour les étapes actives
    const [step1Enabled, setStep1Enabled] = useState(false);
    const [step2Enabled, setStep2Enabled] = useState(false);
    const [step3Enabled, setStep3Enabled] = useState(false);
    const [step4Enabled, setStep4Enabled] = useState(false);
    const [step5Enabled, setStep5Enabled] = useState(false);
    const [step6Enabled, setStep6Enabled] = useState(false);
    const [showFormulaModal, setShowFormulaModal] = useState(false);

    // État pour le warning de choix incomplets

    if (!isAuthenticated) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column' }}>
                <div className="alert alert-warning" role="alert">
                    <h4 className="alert-heading">Session expirée</h4>
                    <p>Veuillez vous reconnecter pour accéder à cette page.</p>
                    <hr />
                    <button className="btn btn-primary" onClick={logout()}>
                        Se connecter
                    </button>
                </div>
            </div>
        );

    }

    // État pour la confirmation finale
    const [showFinalConfirmation, setShowFinalConfirmation] = useState(false);
    const [dossierCree, setDossierCree] = useState<DossierEstivageEte | null>(null);

    // Alertes
    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState({
        title: '',
        message: '',
        type: 'info' as 'info' | 'warning' | 'success' | 'error',
    });

    // Définir les étapes (suppression de l'étape 5)
    const steps = [
        { id: 1, icon: <BiUser />, title: 'Infos personnelles', subtitle: '' },
        { id: 2, icon: <BiCalculator />, title: 'Éléments de calcul', subtitle: '' },
        { id: 3, icon: <BiCalculator />, title: 'Votre score', subtitle: '' },
        { id: 4, icon: <BiBuilding />, title: 'Sélection des choix', subtitle: '' },
        { id: 5, icon: <BiCheckCircle />, title: 'Validation finale', subtitle: '' }
    ];

    // Charger les données initiales
    useEffect(() => {
        if (prestationId) {
            chargerChoixDisponibles();
        }
    }, []);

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
    const estDcd = adherent?.position?.type?.toLowerCase() === "dcd";


    const getAge = (): number => {
        if (estDcd) {
            return prestation.ageAyd!;
        }
        const age = (new Date(prestation.dateRef!).getTime() - new Date(adherent?.date_naissance).getTime()) /
            (1000 * 60 * 60 * 24 * 365.25);
        return age;
    };
    const estRetraite = (): boolean => {
        if (!adherent) return false;
        return adherent.position?.type?.toLowerCase() === "ret";
    };

    // const chargerDossier = async () => {
    //     try {
    //         setLoading(true);
    //         // if (dossierId) {
    //         //     const res = await DossierEstivageApi.getDossierEstivageEteById(dossierId);
    //         //     setDossier(res.data);

    //         //     if (res.data) {
    //         //         setAdherentData({
    //         //             matricule: res.data.matricule?.toString() || '',
    //         //             gsm: res.data.gsm || '',
    //         //             adresse: res.data.adresse || '',
    //         //             email: res.data.email || '',
    //         //             nbEnfants: res.data.nbEnfants || 0,
    //         //             anciennete: res.data.anciennete || 0,
    //         //             nbBenefice: res.data.nbBenefice || 0,
    //         //             anneeDernierBenefice: res.data.anneeDernierBenefice || new Date().getFullYear() - 5,
    //         //         });

    //         //         if (res.data.adherentId) {
    //         //             try {
    //         //                 const adherentRes = await AdherentApi.getAdherentById(res.data.adherentId);

    //         //                 setAdherent(adherentRes.data);
    //         //             } catch (error) {
    //         //                 console.warn('Adhérent non trouvé');
    //         //             }
    //         //         }

    //         //         if (res.data.choix && res.data.choix.length > 0) {
    //         //             const choix = res.data.choix.map((c: any) => ({
    //         //                 centreId: c.centreEstivage?.id,
    //         //                 factureId: c.facture?.id,
    //         //                 numeroPriorite: c.numeroPriorite,
    //         //                 nom: c.centreEstivage?.nom || `${c.facture?.typeFacture} (${c.facture?.montant})` || 'Inconnu',
    //         //                 type: c.centreEstivage?.typeLogement === "Centre estivage" ? 'CENTRE' : c.centreEstivage?.typeLogement === "Location" ? 'LOCATION' : 'FACTURE'
    //         //             }));
    //         //             setChoixSelectionnes(choix);
    //         //         }

    //         //         if (res.data.score) {
    //         //             setScoreCalcule(res.data.score);
    //         //         }
    //         //     }

    //         //     verifierEtapes(res.data);
    //         // }
    //     } catch (error) {
    //         // console.error('Erreur:', error);
    //         showAlertModal('Erreur', 'Impossible de charger le dossier', 'error');
    //     } finally {
    //         setLoading(false);
    //     }
    // };

    const chargerChoixDisponibles = async () => {
        try {
            const [centresRes, facturesRes] = await Promise.all([
                CentreEstivageApi.getDisponibles(),
                FactureApi.getDisponibles()
            ]);
            setLocations(centresRes.data.filter((c: { typeLogement: string; }) => c.typeLogement === "Location"));
            setFactures(facturesRes.data);
            setCentres(centresRes.data.filter((c: { typeLogement: string; }) => c.typeLogement === "Centre estivage"));
        } catch (error) {
            // console.error('Erreur chargement choix:', error);
            console.error('Erreur chargement choix');
        }
    };

    const verifierEtapes = (dossier: DossierEstivageEte) => {
        setStep1Enabled(true);
        // Pour les ayants droit DCD, on ne vérifie pas l'adresse et l'email
        const infosRemplies = estDcd ? true : (dossier.matricule && adherent?.gsm && adherent?.email && adherent?.rib);
        setStep2Enabled(!!infosRemplies);
        setStep3Enabled(!!dossier.score || !!scoreCalcule);
        const hasChoix = choixSelectionnes.length > 0;
        setStep4Enabled(hasChoix);
        setStep5Enabled(hasChoix);
        setStep6Enabled(dossier.dernierStatut === 'CHOIX_ENREGISTRES');
    };

    // Fonction pour obtenir la valeur IB
    const getIBValue = (anneeDernierBenefice: number): number => {
        const anneeEnCours = new Date().getFullYear();
        if (anneeDernierBenefice === null || anneeDernierBenefice === 0) return 250;
        if (anneeDernierBenefice < anneeEnCours - 7) return 200;
        if (anneeDernierBenefice < anneeEnCours - 6) return 150;
        if (anneeDernierBenefice < anneeEnCours - 5) return 125;
        if (anneeDernierBenefice < anneeEnCours - 4) return 100;
        if (anneeDernierBenefice < anneeEnCours - 3) return 75;
        return 0;
    };
    // Fonction pour calculer IA_âge (indicateur d'âge pour les retraités)
    const calculerIAAge = (age: number) => {
        if (age < 50) {
            return age / 20;
        } else if (age < 65) {
            return (age - 30) * 1.5;
        } else if (age < 75) {
            return 55 + (age - 65) * 2;
        } else {
            return 75 + (age - 75) * 1.5;
        }
    };
    const currentYear = new Date().getFullYear();

    const hasherRIB = (rib: any) => {
        if (!rib) return '';
        const ribClean = rib.replace(/\s/g, '');
        const debut = ribClean.slice(0, 4);
        const fin = ribClean.slice(-4);
        const etoiles = '*'.repeat(Math.max(0, ribClean.length - 8));
        return `${debut} ${etoiles} ${fin}`;
    };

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


    // ÉTAPE 1: Informations personnelles - Chargement direct du matricule
    const Step1Informations = () => {
        const [searching, setSearching] = useState(false);
        const [noAdherentFound, setNoAdherentFound] = useState(false);
        const [missingFields, setMissingFields] = useState<string[]>([]);

        // Charger automatiquement l'adhérent au montage du composant
        useEffect(() => {
            if (matricule && !adherent) {
                handleLoadAdherent();
            }
        }, []);

        // Dans Step1Informations
        useEffect(() => {
            if (adherent) {
                const missing = [];
                // if (
                //     !adherent.gsm?.trim() ||
                //     adherent.gsm.length < 10) missing.push('Téléphone');
                if (!adherent.email?.trim()) missing.push('Email');

                if (!estDcd) {
                    if (!adherent.rib?.trim() || adherent.rib.length != 24) missing.push('Rib');
                    if (!adherent.email?.trim()) missing.push('Email');
                    // if (!adherent.adresse?.trim()) missing.push('Adresse');
                }

                // console.log('Champs manquants après mise à jour:', missing);
                setMissingFields(missing);
            }
        }, [adherent]); // Se déclenche quand adherent change


        const handleLoadAdherent = async () => {
            setSearching(true);
            setNoAdherentFound(false);
            setMissingFields([]);

            try {
                const response = await AdherentApi.getAdherentByNumPpr(matricule!);

                if (response.data) {
                    const adherentData = response.data;

                    // Vérifier si l'adhérent est DCD - PAS de vérification RIB
                    const estDcd = adherentData.position?.type?.toLowerCase() === "dcd";

                    //                     if (!estDcd && !adherentData.rib?.trim()) {
                    //                         setSearching(false);
                    //                         showAlertModal(
                    //                             'RIB obligatoire',
                    //                             'Vous devez fournir votre RIB auprès du centre relation adhérent.',
                    //                             'error'
                    //                         );
                    //                         setTimeout(() => navigate('/estivage', { state: { templateId, matricule } }), 3000);
                    //                         return;
                    //                     }

                    // 3️⃣ RÉCUPÉRER LES STATS BÉNÉFICES (DYNAMIQUES)
                    const beneficeStats = (await DossierEstivageApi.getStatsByAdherent(adherentData.matricule)).data;

                    // 4️⃣ CALCULER L'ANCIENNETÉ
                    let anciennete = 0;
                    if (prestation?.dateRef && adherentData.date_entree) {
                        anciennete = (new Date(prestation.dateRef).getTime() - new Date(adherentData.date_entree).getTime()) /
                            (1000 * 60 * 60 * 24 * 365.25);
                    }

                    // 5️⃣ METTRE À JOUR L'ÉTAT
                    setAdherent(adherentData);
                    setAdherentData(prev => ({
                        ...prev,
                        matricule: adherentData.matricule,
                        nbEnfants: beneficeStats.nbEnfants || 0,
                        anciennete: anciennete,
                        nbBenefice: beneficeStats.nbBenefice,
                        anneeDernierBenefice: beneficeStats.anneeDernierBenefice
                    }));


                    // 6️⃣ VÉRIFIER LES AUTRES CHAMPS OBLIGATOIRES
                    const missing = [];
                    if (!estDcd) {
                        // if (!adherentData.gsm?.trim()) missing.push('Téléphone');
                        if (!adherentData.email?.trim()) missing.push('Email');
                        // if (!adherentData.adresse?.trim()) missing.push('Adresse');
                    }
                    setMissingFields(missing);
                    // console.log('Champs manquants:', missing); // 👈 Devrait afficher les vrais champs manquants
                    setAdherent(adherentData);


                    if (missing.length === 0) {
                        setStep1Enabled(true);
                        setStep2Enabled(true);
                    }

                    setNoAdherentFound(false);

                    // Afficher les stats récupérées
                    // console.log('✅ Stats bénéfices récupérées:', beneficeStats);

                } else {
                    setNoAdherentFound(true);
                    showAlertModal('Non trouvé', 'Aucun adhérent avec ce matricule', 'warning');
                }
            } catch (error) {
                // console.error('Erreur:', error);
                setNoAdherentFound(true);
                showAlertModal('Erreur', 'Impossible de récupérer l\'adhérent', 'error');
            } finally {
                setSearching(false);
            }
        };

        const handleValidateAndContinue = () => {
            if (!adherent) {
                showAlertModal('Adhérent non chargé', 'Impossible de charger vos informations', 'error');
                return;
            }

            // Vérification supplémentaire du RIB au moment de la validation
            if (!estDcd && !adherent.rib?.trim()) {
                showAlertModal(
                    'RIB obligatoire',
                    'Vous devez obligatoirement fournir votre RIB auprès du centre relation adhérent avant de pouvoir créer un dossier.',
                    'error'
                );
                setTimeout(() => {
                    navigate('/estivage', { state: { templateId, matricule } });
                }, 3000);
                return;
            }

            if (missingFields.length > 0) {
                showAlertModal(
                    'Informations incomplètes',
                    `Veuillez compléter : ${missingFields.join(', ')} auprès du centre relation adhérent`,
                    'error'
                );
                return;
            }

            nextStep();
        };

        if (searching) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <div className="spinner-border text-primary mb-3" role="status">
                            <span className="visually-hidden">Chargement...</span>
                        </div>
                        <h5>Chargement de vos informations</h5>
                        <p className="text-muted">
                            Recherche de l'adhérent avec le matricule {matricule}...
                        </p>
                    </div>
                </div>
            );
        }

        if (noAdherentFound || !adherent) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <BiX size={48} className="text-danger mb-3" />
                        <h5>Adhérent non trouvé</h5>
                        <p className="text-muted">
                            Aucun adhérent trouvé avec le matricule {matricule}
                        </p>
                        <button
                            className="btn btn-primary mt-3"
                            onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                        >
                            <BiArrowBack className="me-2" />
                            Retour à la liste
                        </button>
                    </div>
                </div>
            );
        }

        // Si RIB manquant, on n'affiche pas le formulaire car on a redirigé
        if (adherent && !adherent.rib?.trim() && !estDcd) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <BiX size={48} className="text-danger mb-3" />
                        <h5>RIB obligatoire</h5>
                        <p className="text-muted">
                            Vous devez fournir votre RIB auprès du centre relation adhérent.
                        </p>

                        <button
                            className="btn btn-primary mt-3"
                            onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                        >
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                    </div>
                </div>
            );
        }

        if (!adherent) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <BiUser size={48} className="text-muted mb-3" />
                        <h5>Chargement en cours...</h5>
                        <p className="text-muted">
                            Veuillez patienter pendant le chargement de vos informations
                        </p>
                    </div>
                </div>
            );
        }


        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiUser className="me-2" />
                        Informations personnelles
                    </h5>
                    <div className="d-flex gap-2">
                        <button
                            className="btn btn-outline-secondary"
                            onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                        >
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={handleValidateAndContinue}
                            disabled={missingFields.length > 0}
                        >
                            Valider et continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <div className="card-body">
                    <div className="row g-3">


                        <div className="col-md-6">
                            <label className="form-label">Nom complet</label>
                            <input
                                type="text"
                                className="form-control bg-light"
                                value={adherent.nom_prenom_adherent || adherent.nom_adherent || ''}
                                readOnly
                            />
                        </div>
                        {/* ${missingFields.includes('Téléphone') ? 'border-danger' : ''} */}

                        <div className="col-md-6">
                            <label className="form-label">Téléphone</label>
                            <input
                                type="tel"
                                className={`form-control bg-light
                                     `}
                                value={adherent.gsm || adherent.gsm || ''}
                                readOnly
                            />
                            {/* {missingFields.includes('Téléphone') && (
                                <small className="text-danger">
                                    <BiInfoCircle className="me-1" />
                                    Téléphone manquant
                                </small>
                            )} */}
                        </div>

                        <div className="col-md-6">
                            <label className="form-label">Email</label>
                            <input
                                type="email"
                                className={`form-control bg-light ${missingFields.includes('Email') ? 'border-danger' : ''}`}
                                value={adherent.email || ''}
                                readOnly
                            />


                            {missingFields.includes('Email') && (
                                <small className="text-danger">
                                    <BiInfoCircle className="me-1" />
                                    Email manquant
                                </small>
                            )}
                        </div>

                        {/* RIB conditionnel */}
                        {!estDcd ? (
                            <div className="col-md-6">
                                <label className="form-label">RIB</label>
                                <input
                                    type="text"
                                    className="form-control bg-opacity-10"
                                    value={adherent.rib ? hasherRIB(adherent.rib) : ''}
                                    readOnly
                                />
                                {/* <small className="text-success">
                                    <BiCheckCircle className="me-1" />
                                    RIB présent
                                </small> */}
                            </div>
                        ) : (
                            <div className="col-md-6">
                                {/*  <label className="form-label">RIB</label>
                                <input
                                    type="text"
                                    className={`form-control bg-light }`}
                                    value="Non applicable (Ayant droit)"
                                    readOnly
                                />
                                <small className="text-muted">
                                    <BiInfoCircle className="me-1" />
                                    RIB non requis pour les ayants droit
                                     ${missingFields.includes('Adresse') ? 'border-danger' : ''}
                                </small>*/}
                            </div>
                        )}
                        {!estDcd &&
                            <div className="col-12">
                                <label className="form-label">Adresse</label>
                                <textarea
                                    className={`form-control bg-light`}
                                    value={adherent.adresse || ''}
                                    rows={3}
                                    readOnly
                                />

                                {/* {missingFields.includes('Adresse') && (
                                    <small className="text-danger">
                                        <BiInfoCircle className="me-1" />
                                        Adresse manquante
                                    </small>
                                )} */}
                            </div>}
                    </div>
                    {(missingFields.length > 0 && !estDcd) && (
                        <div className="alert alert-warning m-4 p-4 shadow-sm rounded">
                            <div className="d-flex align-items-center mb-2">
                                <BiInfoCircle className="me-2 fs-5" />
                                <h6 className="mb-0 fw-bold">Attention :</h6>
                            </div>

                            <p className="mb-2">
                                Veuillez mettre à jour vos données personnelles et compléter les informations manquantes via le portail dédié des adhérents, accessible sur le site officiel de la Fondation.
                            </p>

                            <a
                                href="https://efos.finances.gov.ma/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="fw-bold text-decoration-underline"
                            >
                                Accéder au Portail des services en ligne
                            </a>
                        </div>
                    )}
                    {estDcd &&
                        <div className="alert alert-warning m-4 p-4 shadow-sm rounded">
                            <div className="d-flex align-items-center mb-2">
                                <BiInfoCircle className="me-2 fs-5" />
                                <h6 className="mb-0 fw-bold">Attention :</h6>
                            </div>

                            <p className="mb-2">
                                <strong>
                                    Si votre numéro de téléphone est incorrect, ou a été changé, veuillez contacter le Centre Relation Adhérent de la Fondation aux numéros suivants : 05 40 30 00 04/05,
                                </strong>
                            </p>
                            <p className="mb-0">
                                <strong>
                                    Ou envoyer un émail à
                                    <a href="mailto:contact@fos.finances.gov.ma" className="ms-1">
                                        contact@fos.finances.gov.ma
                                    </a>
                                </strong>
                            </p>

                            {/* <p className="mb-0">
                                <strong>
                                    Ou envoyer un émail à
                                    <a href="mailto:contact@fos.finances.gov.ma" className="ms-1">
                                        contact@fos.finances.gov.ma
                                    </a>
                                </strong>
                            </p> */}
                        </div>
                    }
                </div>
            </div>
        );
    };
    // ÉTAPE 2: Éléments de calcul (sans affichage du score)
    const Step2ElementsCalcul = () => {
        useEffect(() => {
            if (adherent && prestation?.dateRef && adherent.date_entree) {
                // Calculer l'ancienneté uniquement si elle n'est pas déjà calculée ou si les données ont changé
                const ancienneteCalculee = (new Date(prestation.dateRef).getTime() - new Date(adherent.date_entree).getTime()) / (1000 * 60 * 60 * 24 * 365.25);

                // Mettre à jour uniquement si la valeur a changé pour éviter la boucle infinie
                setAdherentData(prev => {
                    if (Math.abs(prev.anciennete - ancienneteCalculee) > 0.01) {
                        return {
                            ...prev,
                            anciennete: ancienneteCalculee
                        };
                    }
                    return prev;
                });
            }
        }, [adherent, prestation?.dateRef]); // Dépendances stables

        if (!adherent) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <BiCalculator size={48} className="text-muted mb-3" />
                        <h5>Informations personnelles requises</h5>
                        <p className="text-muted">
                            Veuillez d'abord charger vos informations personnelles à l'étape 1
                        </p>
                        <button className="btn btn-primary mt-3" onClick={prevStep}>
                            Retour à l'étape 1
                        </button>
                    </div>
                </div>
            );
        }
        if (estRetraite() || estDcd) {
            return (
                <div className="card">
                    <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                        <h5 className="mb-0 d-flex align-items-center">
                            <BiCalculator className="me-2" />
                            Éléments de calcul du score
                        </h5>
                        <div className="d-flex gap-2">
                            <button className="btn btn-outline-secondary" onClick={prevStep}>
                                <BiArrowBack className="me-2" />
                                Précédent
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={nextStep}
                            >
                                Valider et continuer
                                <i className="bi bi-arrow-right ms-2"></i>
                            </button>
                        </div>
                    </div>
                    <div className="card-body">
                        <div className="row ">
                            {estRetraite() &&
                                <div className="col-md-3">
                                    <div className="score-card p-3 border rounded">
                                        <h6 className="text-muted">Date de naissance</h6>
                                        <div className="h3">{adherent.date_naissance ? new Date(adherent.date_naissance).toLocaleDateString('fr-FR') : 'Non disponible'}
                                        </div>
                                    </div>
                                </div>
                            }
                            <div className="col-md-3">
                                <div className="score-card p-3 border rounded">
                                    <h6 className="text-muted">Âge</h6>
                                    <div className="h3">{getAge().toFixed(2)} ans</div>
                                </div>
                            </div>
                            <div className="col-md-3">
                                <div className="score-card p-3 border rounded">
                                    <h6 className="text-muted">Nombre de bénéfices</h6>
                                    <div className="h3">{adherentData.nbBenefice}</div>
                                </div>
                            </div>
                            <div className="col-md-3">
                                <div className="score-card p-3 border rounded">
                                    <h6 className="text-muted">Dernière année de bénéfice</h6>
                                    <div className="h3">{adherentData.anneeDernierBenefice || 'Jamais'}</div>
                                </div>
                            </div>

                        </div>
                    </div>
                    <div className="alert alert-warning m-4">
                        <h6>
                            <BiInfoCircle className="me-2" />
                            Attention :</h6>
                        <p className="mb-0">
                            <strong>Si les données sont incorrectes, veuillez contacter le Centre Relation Adhérent de la Fondation aux numéros suivants : 05 40 30 00 04/05.</strong>
                        </p>
                        <p className="mb-0">
                            <strong>
                                Ou envoyer un émail à
                                <a href="mailto:contact@fos.finances.gov.ma" className="ms-1">
                                    contact@fos.finances.gov.ma
                                </a>
                            </strong>
                        </p>
                    </div>
                </div>
            );
        }

        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiCalculator className="me-2" />
                        Éléments de calcul du score
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Précédent
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={nextStep}
                        >
                            Valider et continuer
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>
                <div className="card-body">
                    <div className="row">
                        <div className="col-md-3">
                            <div className="score-card p-3 border rounded">
                                <h6 className="text-muted">Date d'intégration</h6>
                                <div className="h3">{adherent.date_entree ? new Date(adherent.date_entree).toLocaleDateString('fr-FR') : 'Non disponible'}</div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="score-card p-3 border rounded">
                                <h6 className="text-muted">Ancienneté</h6>
                                <div className="h3">{adherentData.anciennete.toFixed(2)} ans</div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="score-card p-3 border rounded">
                                <h6 className="text-muted">Nombre d'enfants</h6>
                                <div className="h3">{adherentData.nbEnfants}</div>
                            </div>
                        </div>
                        <div className="col-md-3">
                            <div className="score-card p-3 border rounded">
                                <h6 className="text-muted">Nombre de bénéfices</h6>
                                <div className="h3">{adherentData.nbBenefice}</div>
                            </div>
                        </div>
                        <div className="col-md-3 mt-3">
                            <div className="score-card p-3 border rounded">
                                <h6 className="text-muted">Dernière année de bénéfice</h6>
                                <div className="h3">{adherentData.anneeDernierBenefice || 'Jamais'}</div>
                            </div>
                        </div>
                    </div>

                    <div className="alert alert-warning mt-4">

                        <h6>
                            <BiInfoCircle className="me-2" />
                            Attention :</h6>
                        <p className="mb-0">
                            <strong>Si les données sont incorrectes, veuillez contacter le Centre Relation Adhérent de la Fondation aux numéros suivants : 05 30 40 00 04/05.</strong>
                        </p>
                        <p className="mb-0">
                            <strong>
                                Ou envoyer un émail à
                                <a href="mailto:contact@fos.finances.gov.ma" className="ms-1">
                                    contact@fos.finances.gov.ma
                                </a>
                            </strong>
                        </p>
                    </div>
                </div>
            </div>
        );
    };

    // ÉTAPE 3: Affichage du score
    const Step3AffichageScore = () => {
        const [calculating, setCalculating] = useState(true);

        useEffect(() => {
            calculerScore();
        }, [adherentData]);
        const calculerScore = async () => {
            setCalculating(true);

            if (estRetraite() || estDcd) {
                // NOUVEAU: Calcul pour les retraités basé sur l'âge, nb bénéfices et année dernier bénéfice
                try {
                    const age = getAge();
                    const nbBenefice = adherentData.nbBenefice || 0;
                    const anneeDernierBenefice = adherentData.anneeDernierBenefice;
                    const anneeEnCours = new Date().getFullYear();

                    // 2️⃣ CALCUL DE IB (indicateur de dernière année de bénéfice) - Même logique que pour les actifs
                    let IB = 0;
                    if (anneeDernierBenefice === null || anneeDernierBenefice === 0) {
                        IB = 250;  // Jamais bénéficié
                    } else if (anneeDernierBenefice < anneeEnCours - 7) {
                        IB = 200;  // Bénéfice très ancien
                    } else if (anneeDernierBenefice < anneeEnCours - 6) {
                        IB = 150;
                    } else if (anneeDernierBenefice < anneeEnCours - 5) {
                        IB = 125;
                    } else if (anneeDernierBenefice < anneeEnCours - 4) {
                        IB = 100;
                    } else if (anneeDernierBenefice < anneeEnCours - 3) {
                        IB = 75;
                    } else if (anneeDernierBenefice < anneeEnCours - 2) {
                        IB = 50;
                    } else if (anneeDernierBenefice < anneeEnCours - 1) {
                        IB = 25;
                    } else {
                        IB = 0;   // Bénéfice très récent
                    }

                    // 3️⃣ FORMULE COMPLÈTE (sans facteur enfants)
                    const numerateur = 3 * age;
                    const denominateur = 1 + 3 * nbBenefice;
                    const partie1 = denominateur !== 0 ? numerateur / denominateur : 0;

                    // Score final sans facteur enfants
                    const scoreRetraite = partie1 + IB;

                    setScoreCalcule(parseFloat(scoreRetraite.toFixed(2)));
                    setStep3Enabled(true);
                    setStep4Enabled(true);

                } catch (error) {
                    // console.error('Erreur calcul score retraité:', error);
                    showAlertModal('Erreur', 'Erreur lors du calcul du score', 'error');
                } finally {
                    setCalculating(false);
                }
            } else {
                // Code existant pour les non-retraités
                try {
                    const anciennete = adherentData.anciennete;
                    const nbEnfants = adherentData.nbEnfants;
                    const nbBenefice = adherentData.nbBenefice;
                    const anneeDernierBenefice = adherentData.anneeDernierBenefice;
                    const anneeEnCours = new Date().getFullYear();

                    // 1️⃣ CALCUL DE IA (indicateur d'ancienneté)
                    let IA = 0;
                    if (anciennete < 4) {
                        IA = anciennete / 4;
                    } else if (anciennete < 10) {
                        IA = (1.5 * anciennete) - 5;
                    } else {
                        IA = anciennete;
                    }

                    // 2️⃣ CALCUL DE IB (indicateur de dernière année de bénéfice)
                    let IB = 0;
                    if (anneeDernierBenefice === null || anneeDernierBenefice === 0) {
                        IB = 250;
                    } else if (anneeDernierBenefice < anneeEnCours - 7) {
                        IB = 200;
                    } else if (anneeDernierBenefice < anneeEnCours - 6) {
                        IB = 150;
                    } else if (anneeDernierBenefice < anneeEnCours - 5) {
                        IB = 125;
                    } else if (anneeDernierBenefice < anneeEnCours - 4) {
                        IB = 100;
                    } else if (anneeDernierBenefice < anneeEnCours - 3) {
                        IB = 75;
                    } else {
                        IB = 0;
                    }

                    // 3️⃣ FORMULE COMPLÈTE
                    const numerateur = 3 * IA;
                    const denominateur = 1 + 3 * nbBenefice;
                    const partie1 = denominateur !== 0 ? numerateur / denominateur : 0;
                    const facteurEnfants = 1 + (0.05 * nbEnfants);
                    const score = (partie1 + IB) * facteurEnfants;

                    setScoreCalcule(parseFloat(score.toFixed(2)));
                    setStep3Enabled(true);
                    setStep4Enabled(true);
                } catch (error) {
                    // console.error('Erreur calcul score:', error);
                    showAlertModal('Erreur', 'Erreur lors du calcul du score', 'error');
                } finally {
                    setCalculating(false);
                }
            }
        };

        return (
            <div className="card">
                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 d-flex align-items-center">
                        <BiCalculator className="me-2" />
                        Votre score
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Précédent
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={nextStep}
                            disabled={!scoreCalcule || calculating}
                        >
                            Continuer vers la sélection
                            <i className="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>
                <div className="card-body">
                    {calculating ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary mb-3" role="status">
                                <span className="visually-hidden">Calcul en cours...</span>
                            </div>
                            <p>Calcul de votre score en cours...</p>
                        </div>
                    ) : (
                        <div className="text-center py-4">
                            <div className="score-circle mb-4">
                                <div className="display-1 fw-bold "
                                    style={{ color: '#04426B' }}
                                >{scoreCalcule?.toFixed(2)}</div>
                                <p className="text-muted">points</p>
                            </div>

                            {!(estRetraite() || estDcd) && (
                                <div className="row mt-4">
                                    <div className="col-md-8 offset-md-2">
                                        <div className="alert alert-success">
                                            <h6 className="alert-heading">Détail du calcul appliqué :
                                                <button
                                                    className="formula-info-btn"
                                                    onClick={() => setShowFormulaModal(true)}
                                                    aria-label="Voir le détail de la formule"
                                                    type="button"
                                                >
                                                    <BiInfoCircle className="formula-icon" />
                                                </button>
                                            </h6>
                                            <p className="mb-0 small">
                                                {(() => {
                                                    // 1️⃣ Calcul de IA(i) conforme au Java
                                                    let IA;
                                                    if (adherentData.anciennete < 4) {
                                                        IA = adherentData.anciennete / 4.0;
                                                    } else if (adherentData.anciennete < 10) {
                                                        IA = 1.5 * adherentData.anciennete - 5;
                                                    } else {
                                                        IA = adherentData.anciennete;
                                                    }

                                                    // 2️⃣ Récupération de IB(i) via votre fonction getIBValue
                                                    const IB = getIBValue(adherentData.anneeDernierBenefice);

                                                    // 3️⃣ Calcul du score S(i)
                                                    const numerateur = 3.0 * IA;
                                                    const denominateur = 1.0 + 3.0 * adherentData.nbBenefice;
                                                    const fractionInterne = numerateur / (denominateur !== 0 ? denominateur : 1);
                                                    const scoreSansEnfants = fractionInterne + IB;
                                                    const scoreFinal = scoreSansEnfants * (1 + 0.05 * adherentData.nbEnfants);

                                                    return (
                                                        <>
                                                            S(i) = (((3 ×  {IA.toFixed(2)}) / {' '}
                                                            (1 + 3 × {adherentData.nbBenefice})) + {IB.toFixed(2)}) ×
                                                            (1 + 0.05 × {adherentData.nbEnfants}) = {scoreFinal.toFixed(2)}
                                                        </>
                                                    );
                                                })()}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {(estRetraite() || estDcd) && (
                                <div className="row mt-4">
                                    <div className="col-md-8 offset-md-2">
                                        <div className="alert alert-info">
                                            <h6 className="alert-heading">Détail du calcul appliqué (Retraité) :
                                                <button
                                                    className="formula-info-btn"
                                                    onClick={() => setShowFormulaModal(true)}
                                                    aria-label="Voir le détail de la formule"
                                                    type="button"
                                                >
                                                    <BiInfoCircle className="formula-icon" />
                                                </button>
                                            </h6>
                                            <p className="mb-0 small">
                                                S(i) = (((3 × {getAge().toFixed(2)}) / (1 + 3 × {adherentData.nbBenefice || 0})) + {' '}
                                                {getIBValue(adherentData.anneeDernierBenefice)}
                                                ) = {scoreCalcule?.toFixed(2)}

                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                        </div>
                    )}
                </div>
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
                        {!estRetraite() && !estDcd ? (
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
                                            <td>{adherentData.anciennete?.toFixed(2)} ans</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">IA(i)</td>
                                            <td>Indicateur d'ancienneté pondéré</td>
                                            <td className="text-primary">{getIAValue(adherentData.anciennete)?.toFixed(2)}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">B(i)</td>
                                            <td>Dernière année de bénéfice</td>
                                            <td>{adherentData.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">IB(i)</td>
                                            <td>Indicateur de bénéfice</td>
                                            <td className="text-primary">{getIBValue(adherentData.anneeDernierBenefice)}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">D(i)</td>
                                            <td>Nombre de bénéfices déjà obtenus</td>
                                            <td>{adherentData.nbBenefice || 0}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">C(i)</td>
                                            <td>Nombre d'enfants à charge</td>
                                            <td>{adherentData.nbEnfants || 0}</td>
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
                                        A(i) = {adherentData.anciennete?.toFixed(2)} ans →
                                        {adherentData.anciennete && adherentData.anciennete < 4 && ` IA(i) = ${adherentData.anciennete?.toFixed(2)} / 4 = ${getIAValue(adherentData.anciennete)?.toFixed(2)}`}
                                        {adherentData.anciennete && adherentData.anciennete >= 4 && adherentData.anciennete < 10 && ` IA(i) = (1,5 × ${adherentData.anciennete?.toFixed(2)}) - 5 = ${(1.5 * adherentData.anciennete) - 5} = ${getIAValue(adherentData.anciennete)?.toFixed(2)}`}
                                        {adherentData.anciennete && adherentData.anciennete >= 10 && ` IA(i) = ${adherentData.anciennete?.toFixed(2)}`}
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
                                        B(i) = {adherentData.anneeDernierBenefice || 'Jamais bénéficié'} →
                                        {!adherentData.anneeDernierBenefice && ` IB(i) = 250`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice < currentYear - 7 && ` IB(i) = 200`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice < currentYear - 6 && adherentData.anneeDernierBenefice >= currentYear - 7 && ` IB(i) = 150`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice < currentYear - 5 && adherentData.anneeDernierBenefice >= currentYear - 6 && ` IB(i) = 125`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice < currentYear - 4 && adherentData.anneeDernierBenefice >= currentYear - 5 && ` IB(i) = 100`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice < currentYear - 3 && adherentData.anneeDernierBenefice >= currentYear - 4 && ` IB(i) = 75`}
                                        {adherentData.anneeDernierBenefice && adherentData.anneeDernierBenefice >= currentYear - 3 && ` IB(i) = 0`}
                                    </p>
                                </div>

                                <h6 className="mt-4 mb-3"> Calcul détaillé du score:</h6>
                                <div className="bg-light p-3 rounded">
                                    <p><strong>Étape 1: Calcul du ratio d'ancienneté</strong></p>
                                    <p className="font-monospace ms-3">
                                        (3 × IA) / (1 + 3 × D) = (3 × {getIAValue(adherentData.anciennete)?.toFixed(2)}) / (1 + 3 × {adherentData.nbBenefice || 0})<br />
                                        = {3 * getIAValue(adherentData.anciennete)} / {1 + 3 * (adherentData.nbBenefice || 0)}<br />
                                        = {((3 * getIAValue(adherentData.anciennete)) / (1 + 3 * (adherentData.nbBenefice || 0))).toFixed(2)}
                                    </p>

                                    <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                                    <p className="font-monospace ms-3">
                                        Ratio + IB = {((3 * getIAValue(adherentData.anciennete)) / (1 + 3 * (adherentData.nbBenefice || 0))).toFixed(2)} + {getIBValue(adherentData.anneeDernierBenefice)}<br />
                                        = {(((3 * getIAValue(adherentData.anciennete)) / (1 + 3 * (adherentData.nbBenefice || 0))) + getIBValue(adherentData.anneeDernierBenefice)).toFixed(2)}
                                    </p>

                                    <p><strong>Étape 3: Application du bonus familial (5% par enfant)</strong></p>
                                    <p className="font-monospace ms-3">
                                        Résultat × (1 + 5% × C) = {(((3 * getIAValue(adherentData.anciennete)) / (1 + 3 * (adherentData.nbBenefice || 0))) + getIBValue(adherentData.anneeDernierBenefice)).toFixed(2)} × (1 + 0.05 × {adherentData.nbEnfants || 0})<br />
                                        = {(((3 * getIAValue(adherentData.anciennete)) / (1 + 3 * (adherentData.nbBenefice || 0))) + getIBValue(adherentData.anneeDernierBenefice)).toFixed(2)} × {(1 + 0.05 * (adherentData.nbEnfants || 0)).toFixed(2)}<br />
                                        = <strong className="text-primary fs-6">{scoreCalcule?.toFixed(2)} points</strong>
                                    </p>
                                </div>
                            </div>
                        ) : (
                            // Deuxième formule: pour les retraités ou décédés
                            <div>
                                <h5 className="text-primary mb-3">
                                    Formule pour les {estRetraite() ? 'retraités' : 'ayants droit'}
                                </h5>

                                <div className="alert alert-info">
                                    <strong className="fs-5">S(i) = (3 × Age(i)) / (1 + 3 × D(i)) + IB(i)</strong>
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
                                            <td className="fw-bold">Age(i)</td>
                                            <td>Âge de l'adhérent</td>
                                            <td>{getAge().toFixed(2)} ans</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">B(i)</td>
                                            <td>Dernière année de bénéfice</td>
                                            <td>{adherentData.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">IB(i)</td>
                                            <td>Indicateur de bénéfice</td>
                                            <td className="text-primary">{getIBValueForRetraite(adherentData.anneeDernierBenefice)}</td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold">D(i)</td>
                                            <td>Nombre de bénéfices déjà obtenus</td>
                                            <td>{adherentData.nbBenefice || 0}</td>
                                        </tr>
                                    </tbody>
                                </table>

                                <h6 className="mt-4 mb-3">Calcul détaillé du score:</h6>
                                <div className="bg-light p-3 rounded">
                                    <p><strong>Étape 1: Calcul du ratio d'âge</strong></p>
                                    <p className="font-monospace ms-3">
                                        (3 × Age) / (1 + 3 × D) = (3 × {getAge().toFixed(2)}) / (1 + 3 × {adherentData.nbBenefice || 0})<br />
                                        = {3 * getAge()} / {1 + 3 * (adherentData.nbBenefice || 0)}<br />
                                        = {((3 * getAge()) / (1 + 3 * (adherentData.nbBenefice || 0))).toFixed(2)}
                                    </p>

                                    <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                                    <p className="font-monospace ms-3">
                                        Ratio + IB = {((3 * getAge()) / (1 + 3 * (adherentData.nbBenefice || 0))).toFixed(2)} + {getIBValueForRetraite(adherentData.anneeDernierBenefice)}<br />
                                        = {(((3 * getAge()) / (1 + 3 * (adherentData.nbBenefice || 0))) + getIBValueForRetraite(adherentData.anneeDernierBenefice)).toFixed(2)}<br />
                                        = <strong className="text-primary fs-6">{scoreCalcule?.toFixed(2)} points</strong>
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

            </div>
        );
    };

    // ÉTAPE 4: Sélection des choix
    const Step4SelectionChoix = () => {
        const [selectedType, setSelectedType] = useState<'CENTRE' | 'LOCATION' | 'FACTURE'>('CENTRE');
        const [loadingChoices, setLoadingChoices] = useState(false);
        const [choicesLoaded, setChoicesLoaded] = useState(false);
        const [showConfirmationWarning, setShowConfirmationWarning] = useState(false);

        useEffect(() => {
            if ((centres.length === 0 && locations.length === 0 && factures.length === 0) && !choicesLoaded) {
                chargerChoixManuellement();
            }
        }, []);

        const chargerChoixManuellement = async () => {
            if (choicesLoaded) return;
            setLoadingChoices(true);
            try {
                await chargerChoixDisponibles();
                setChoicesLoaded(true);
            } catch (error) {
                showAlertModal('Erreur', 'Impossible de charger les choix disponibles', 'error');
            } finally {
                setLoadingChoices(false);
            }
        };
        const getTypesDisponibles = (): Array<{ value: 'CENTRE' | 'LOCATION' | 'FACTURE', label: string, icon: JSX.Element, count: number }> => {
            const types: Array<{ value: 'CENTRE' | 'LOCATION' | 'FACTURE', label: string, icon: JSX.Element, count: number }> = [
                { value: 'CENTRE' as const, label: 'Centres', icon: <BiBuilding />, count: centresDisponibles.length },
                { value: 'LOCATION' as const, label: 'Locations', icon: <BiHome />, count: locationsDisponibles.length }
            ];

            // Ajouter les remboursements seulement si l'adhérent n'est pas DCD
            if (!estDcd) {
                types.push({
                    value: 'FACTURE' as const,
                    label: 'Allocations & Remboursements',
                    icon: <BiReceipt />,
                    count: facturesDisponibles.length
                });
            }

            return types;
        };
        const ajouterChoix = (id: number, nom: string, type: 'CENTRE' | 'LOCATION' | 'FACTURE') => {
            const maxChoix = prestation?.maxChoix || 3;
            if (choixSelectionnes.length >= maxChoix) {
                showAlertModal('Limite de choix atteinte', `Vous avez atteint le nombre maximum de choix autorisés (${maxChoix}).`, 'warning');
                return;
            }

            const existeDeja = choixSelectionnes.some(c =>
                (type === 'CENTRE' && c.centreId === id) ||
                (type === 'LOCATION' && c.locationId === id) ||
                (type === 'FACTURE' && c.factureId === id)
            );

            if (existeDeja) {
                showAlertModal('Déjà sélectionné', 'Ce choix est déjà dans votre liste', 'info');
                return;
            }

            const nouvellePriorite = choixSelectionnes.length + 1;
            setChoixSelectionnes(prev => [
                ...prev,
                {
                    centreId: type === 'CENTRE' ? id : undefined,
                    locationId: type === 'LOCATION' ? id : undefined,
                    factureId: type === 'FACTURE' ? id : undefined,
                    numeroPriorite: nouvellePriorite,
                    nom,
                    type
                }
            ]);

            // ✅ IMPORTANT: Ne pas changer l'onglet, garder le même selectedType
            // On ne fait rien ici, on garde l'onglet actuel
        };

        const supprimerChoix = (index: number) => {
            setChoixSelectionnes(prev => {
                const nouveaux = prev.filter((_, i) => i !== index);
                return nouveaux.map((choix, idx) => ({
                    ...choix,
                    numeroPriorite: idx + 1
                }));
            });
        };

        const changerPriorite = (index: number, direction: 'up' | 'down') => {
            setChoixSelectionnes(prev => {
                const nouveaux = [...prev];
                if (direction === 'up' && index > 0) {
                    [nouveaux[index], nouveaux[index - 1]] = [nouveaux[index - 1], nouveaux[index]];
                } else if (direction === 'down' && index < nouveaux.length - 1) {
                    [nouveaux[index], nouveaux[index + 1]] = [nouveaux[index + 1], nouveaux[index]];
                }
                return nouveaux.map((choix, idx) => ({
                    ...choix,
                    numeroPriorite: idx + 1
                }));
            });
        };

        const handleConfirmerChoix = () => {
            if (choixSelectionnes.length === 0) {
                showAlertModal('Aucun choix', 'Veuillez sélectionner au moins un choix', 'warning');
                return;
            }

            const maxChoix = prestation?.maxChoix || 3;
            if (choixSelectionnes.length < maxChoix) {
                setShowConfirmationWarning(true);
                return;
            }

            setStep5Enabled(true);
            // Passer directement à l'étape 5 (validation finale)
            nextStep();
        };

        // Filtrer les éléments déjà sélectionnés
        const centresDisponibles = centres.filter(centre =>
            !choixSelectionnes.some(c => c.type === 'CENTRE' && c.centreId === centre.id)
        );

        const locationsDisponibles = locations.filter(location =>
            !choixSelectionnes.some(c => c.type === 'LOCATION' && c.locationId === location.id)
        );

        const facturesDisponibles = factures.filter(facture =>
            !choixSelectionnes.some(c => c.type === 'FACTURE' && c.factureId === facture.id)
        );

        return (
            <div className="card">
                {showConfirmationWarning && (
                    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header " style={{ backgroundColor: "#009bb4" }}>
                                    <h5 className="modal-title text-white">
                                        <BiInfoCircle className="me-2" />
                                        Choix incomplets
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close btn-close-white"
                                        onClick={() => setShowConfirmationWarning(false)}
                                    ></button>
                                </div>
                                <div className="modal-body">
                                    <p className="fs-6">
                                        Vous avez sélectionné <strong>{choixSelectionnes.length}/{prestation?.maxChoix || 3}</strong> choix.
                                    </p>
                                    <p className="text-warning-emphasis">
                                        <BiInfoCircle className="me-2" />
                                        Vous avez encore le droit d'ajouter {(prestation?.maxChoix || 3) - choixSelectionnes.length} choix supplémentaire(s).
                                    </p>
                                    <p>Êtes-vous sûr de vouloir continuer avec cette sélection ?</p>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        className="btn btn-outline-secondary"
                                        onClick={() => setShowConfirmationWarning(false)}
                                    >
                                        Retour à la sélection
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={() => {
                                            setStep5Enabled(true);
                                            setShowConfirmationWarning(false);
                                            nextStep();
                                        }}
                                    >
                                        Continuer avec {choixSelectionnes.length} choix
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 text-primary">
                        <BiBuilding className="me-2" />
                        Sélectionnez  {prestation?.maxChoix} choix
                    </h5>
                    <div className="d-flex gap-2">
                        <button className="btn btn-outline-secondary" onClick={prevStep}>
                            <BiArrowBack className="me-2" />
                            Précédent
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={handleConfirmerChoix}
                            disabled={choixSelectionnes.length === 0}
                        >
                            <BiListCheck className="me-2" />
                            Confirmer mes choix
                        </button>
                    </div>
                </div>

                <div className="card-body h-100">


                    {/* Affichage en deux colonnes */}
                    <div className="row">
                        {/* Colonne de gauche : Liste des choix disponibles */}

                        <div className="col-md-6">

                            <div className="card h-100">
                                <div className="card-header bg-light">
                                    <h6 className="mb-0">
                                        {selectedType === 'CENTRE' ? 'Centres disponibles' :
                                            selectedType === 'LOCATION' ? 'Locations disponibles' :
                                                'Remboursements disponibles'}
                                    </h6>
                                </div>

                                <div className="card-body" style={{ maxHeight: '1000px', overflowY: 'auto' }}>
                                    {/* Onglets de sélection */}
                                    <div className="row mb-4">
                                        <div className="col">
                                            <div className="fz-toggle-group">
                                                {getTypesDisponibles().map(type => (
                                                    <button
                                                        key={type.value}
                                                        type="button"
                                                        className={`fz-toggle-btn ${selectedType === type.value ? 'fz-toggle-active' : 'fz-toggle-inactive'}`}
                                                        onClick={() => setSelectedType(type.value)}
                                                    >
                                                        {type.icon}
                                                        <span>{type.label} ({type.count})</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    {loadingChoices ? (
                                        <div className="text-center py-4">
                                            <div className="spinner-border text-primary" role="status">
                                                <span className="visually-hidden">Chargement...</span>
                                            </div>
                                            <p className="text-muted mt-2">Chargement des choix disponibles...</p>
                                        </div>
                                    ) : selectedType === 'CENTRE' ? (
                                        centresDisponibles.length === 0 ? (
                                            <div className="text-center py-4">
                                                <p className="text-muted mb-3">Aucun centre disponible</p>
                                            </div>
                                        ) : (
                                            centresDisponibles.map(centre => (
                                                <div key={centre.id} className="choice-item d-flex justify-content-between align-items-center p-3 border rounded mb-2">
                                                    <div className="choice-info">
                                                        <h6 className="mb-1">{centre.nom}</h6>
                                                        <p className="text-muted mb-1 small">
                                                            <BiBuilding className="me-1" />
                                                            {centre.ville} - {centre.region}
                                                        </p>
                                                    </div>
                                                    <button
                                                        className="fz-btn-select"

                                                        onClick={() => ajouterChoix(centre.id!, centre.nom!, 'CENTRE')}
                                                    >
                                                        Sélectionner
                                                    </button>
                                                </div>
                                            ))
                                        )
                                    ) : selectedType === 'LOCATION' ? (
                                        locationsDisponibles.length === 0 ? (
                                            <div className="text-center py-4">
                                                <p className="text-muted mb-3">Aucune location disponible</p>
                                            </div>
                                        ) : (
                                            locationsDisponibles.map(location => (
                                                <div key={location.id} className="choice-item d-flex justify-content-between align-items-center p-3 border rounded mb-2">
                                                    <div className="choice-info">
                                                        <h6 className="mb-1">{location.nom}</h6>
                                                        <p className="text-muted mb-1 small">
                                                            <BiBuilding className="me-1" />
                                                            {location.ville} - {location.region}
                                                        </p>
                                                    </div>
                                                    <button
                                                        className="fz-btn-select"

                                                        onClick={() => ajouterChoix(location.id!, location.nom!, 'LOCATION')}
                                                    >
                                                        Sélectionner
                                                    </button>
                                                </div>
                                            ))
                                        )
                                    ) : (
                                        facturesDisponibles.length === 0 ? (
                                            <div className="text-center py-4">
                                                <p className="text-muted">Aucune facture disponible</p>
                                            </div>
                                        ) : (
                                            facturesDisponibles.map(facture => (
                                                <div key={facture.id} className="choice-item d-flex justify-content-between align-items-center p-3 border rounded mb-2">
                                                    <div className="choice-info">
                                                        <h6 className="mb-1">{facture.typeFacture}</h6>
                                                        <p className="text-muted mb-1 small">
                                                            <BiReceipt className="me-1" />
                                                            {facture.montant} Dhs
                                                        </p>
                                                    </div>
                                                    <button
                                                        className="fz-btn-select"
                                                        onClick={() => ajouterChoix(facture.id, `${facture.typeFacture} (${facture.montant} Dhs)`, 'FACTURE')}
                                                    >
                                                        Sélectionner
                                                    </button>
                                                </div>
                                            ))
                                        )
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Colonne de droite : Liste des choix sélectionnés */}
                        <div className="col-md-6">
                            <div className="card h-100">
                                <div className="card-header bg-light d-flex justify-content-between align-items-center">
                                    <h6 className="mb-0">
                                        Panier des choix ({choixSelectionnes.length}/{prestation?.maxChoix || 3})
                                    </h6>
                                    {choixSelectionnes.length > 0 && (
                                        <button
                                            className="btn  btn-sm"
                                            style={{ background: '#d9206f', border: '1px solid #d9206f', color: 'white' }}
                                            onClick={() => setChoixSelectionnes([])}
                                        >
                                            <BiLock className="me-1" />
                                            Tout effacer
                                        </button>
                                    )}
                                </div>
                                <div className="card-body" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                                    {choixSelectionnes.length === 0 ? (
                                        <div className="text-center py-4">
                                            <p className="text-muted">Aucun choix sélectionné</p>
                                            <p className="text-muted small">
                                                Sélectionnez des éléments dans la liste de gauche
                                            </p>
                                        </div>
                                    ) : (
                                        choixSelectionnes.map((choix, index) => (
                                            <div
                                                key={index}
                                                className="selected-choice-item d-flex align-items-center justify-content-between p-3 border rounded mt-2"
                                            >
                                                <div className="d-flex align-items-center w-100">

                                                    <div className="d-flex align-items-center gap-3">
                                                        <span className="badge fs-6" style={{ background: "#009bb4", minWidth: '30px' }}>
                                                            {choix.numeroPriorite}
                                                        </span>
                                                        <div>
                                                            <strong> {choix.nom}
                                                            </strong>
                                                            {/* <small className="text-muted d-block">
                                                                {choix.type === 'CENTRE' ? (
                                                                    <><BiBuilding className="me-1" />Centre</>
                                                                ) : choix.type === 'LOCATION' ? (
                                                                    <><BiHome className="me-1" />Location</>
                                                                ) : (
                                                                    <><BiReceipt className="me-1" />Remboursement </>
                                                                )}
                                                            </small> */}
                                                        </div>
                                                    </div>
                                                    <div className="d-flex gap-2 ms-auto">
                                                        <div className="btn-group btn-group-sm gap-1" role="group">
                                                            <button
                                                                className="fz-btn fz-btn-icon"
                                                                onClick={() => changerPriorite(index, 'up')}
                                                                disabled={index === 0}
                                                                style={{
                                                                    background: index === 0 ? '#eee' : '#009bb4',
                                                                    color: index === 0 ? '#999' : 'white',
                                                                    cursor: index === 0 ? 'not-allowed' : 'pointer'
                                                                }}
                                                                title="Monter"
                                                            >
                                                                <BiUpArrow />
                                                            </button>
                                                            <button
                                                                className="fz-btn fz-btn-icon"
                                                                onClick={() => changerPriorite(index, 'down')}
                                                                disabled={index === choixSelectionnes.length - 1}
                                                                style={{
                                                                    background: index === choixSelectionnes.length - 1 ? '#eee' : '#009bb4',
                                                                    color: index === choixSelectionnes.length - 1 ? '#999' : 'white',
                                                                    cursor: index === choixSelectionnes.length - 1 ? 'not-allowed' : 'pointer'
                                                                }}
                                                                title="Descendre"
                                                            >
                                                                <BiDownArrow />
                                                            </button>
                                                        </div>
                                                        <button
                                                            className="fz-btn fz-btn-danger"
                                                            onClick={() => supprimerChoix(index)}
                                                            title="Supprimer"
                                                        >
                                                            <BiTrash
                                                            />
                                                        </button>
                                                    </div>
                                                </div>

                                            </div>

                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // ÉTAPE 5: Validation finale avec double confirmation (ancienne étape 6)
    const Step5Validation = () => {
        const [validationChecked, setValidationChecked] = useState(false);

        if (!adherent || !scoreCalcule || choixSelectionnes.length === 0) {
            return (
                <div className="card">
                    <div className="card-body text-center py-5">
                        <BiX size={48} className="text-danger mb-3" />
                        <h5>Données incomplètes</h5>
                        <p className="text-muted">
                            Veuillez compléter toutes les étapes précédentes avant la validation finale
                        </p>
                        <button className="btn btn-primary mt-3" onClick={prevStep}>
                            Retour à l'étape précédente
                        </button>
                    </div>
                </div>
            );
        }

        const openFinalConfirmation = () => {
            // Vérifier que les conditions sont acceptées avant d'ouvrir la modale
            if (!validationChecked) {
                // 1. Mettre en évidence la case à cocher
                const checkbox = document.getElementById('validationCheck');
                const container = checkbox?.closest('.bg-light');

                if (checkbox && container) {
                    // Ajouter une classe d'erreur
                    checkbox.classList.add('border-danger', 'border-2');
                    container.classList.add('border', 'border-danger', 'shadow-sm');

                    // Faire défiler jusqu'à la case
                    container.scrollIntoView({ behavior: 'smooth', block: 'center' });

                    // Focus sur la case
                    setTimeout(() => checkbox.focus(), 300);

                    // Retirer les classes après 5 secondes
                    setTimeout(() => {
                        checkbox.classList.remove('border-danger', 'border-2');
                        container.classList.remove('border', 'border-danger', 'shadow-sm');
                    }, 5000);
                }

                // 2. Optionnel: Afficher un petit tooltip
                const tooltip = document.createElement('div');
                tooltip.className = 'validation-tooltip';
                tooltip.innerHTML = ' Veuillez cocher cette case';
                container?.appendChild(tooltip);
                setTimeout(() => tooltip.remove(), 3000);

                return;
            }
            setShowFinalConfirmation(true);
        };


        // const validerDossier = async () => {

        //     try {
        //         setSaving(true);

        //         // 2️⃣ PRÉPARER LES PAYLOADS
        //         const dossierPayload = {
        //             adherent: { id: adherent.id },
        //             adherentId: adherent.id,
        //             matricule: adherent.matricule,
        //             telephone: adherent.gsm || adherent.gsm,
        //             email: adherent.email,
        //             ...(!estDcd && { rib: adherent.rib }),
        //             adresse: adherent.adresse,
        //             nbEnfants: adherentData.nbEnfants,
        //             nbBenefice: adherentData.nbBenefice,
        //             anneeDernierBenefice: adherentData.anneeDernierBenefice,
        //             score: scoreCalcule,
        //             dernierStatut: 'ENVOYE',
        //             dateRef: new Date().toISOString().split('T')[0],
        //             annee: new Date().getFullYear(),
        //             dateCreation: new Date().toISOString(),
        //             estivagePrestation: { id: prestationId },
        //             actifRetraite: adherent.position?.type
        //         };

        //         // 3️⃣ VALIDER LES CHOIX AVANT DE CRÉER LE DOSSIER
        //         for (const choix of choixSelectionnes) {
        //             if (choix.type === 'CENTRE' || choix.type === 'LOCATION') {
        //                 if (!choix.centreId && !choix.locationId) {
        //                     throw new Error(`Choix ${choix.numeroPriorite}: Centre manquant`);
        //                 }
        //             }
        //             if (choix.type === 'FACTURE' && !choix.factureId) {
        //                 throw new Error(`Choix ${choix.numeroPriorite}: Facture manquante`);
        //             }
        //         }

        //         // 4️⃣ CRÉER LE DOSSIER
        //         const dossierResponse = await DossierEstivageApi.createDossierEstivageEte(dossierPayload);
        //         const dossierId = dossierResponse.data.id;

        //         // 5️⃣ PRÉPARER ET ENVOYER LES CHOIX
        //         const choixPayload = choixSelectionnes.map((choix) => {
        //             // NE PAS envoyer undefined - filtrer après
        //             const payload: any = {
        //                 numeroPriorite: choix.numeroPriorite,
        //                 dossier: { id: dossierId },
        //                 dateCreation: new Date().toISOString()
        //             };

        //             if (choix.centreId || choix.locationId) {
        //                 payload.centre = { id: choix.centreId || choix.locationId };
        //             }
        //             if (choix.factureId) {
        //                 payload.facture = { id: choix.factureId };
        //             }

        //             return payload;
        //         }); // Garder seulement ceux qui ont soit centre soit facture

        //         // console.log('Payload choix:', JSON.stringify(choixPayload, null, 2));

        //         // 6️⃣ TENTATIVE DE CRÉATION DES CHOIX
        //         try {
        //             await ChoixEstivageApi.createChoixEstivages(choixPayload);

        //             // SUCCÈS : on met à jour l'état et on continue
        //             setDossier(dossierResponse.data);
        //             setDossierCree(dossierResponse.data);
        //             setShowFinalConfirmation(false);
        //             setCurrentStep(6);

        //         } catch (choixError: any) {
        //             // ÉCHEC : SUPPRIMER LE DOSSIER CRÉÉ
        //             console.error('Échec création choix, suppression du dossier:', dossierId);

        //             try {
        //                 await DossierEstivageApi.deleteDossierEstivageEte(dossierId);
        //                 // console.log('Dossier supprimé avec succès');
        //             } catch (deleteError) {
        //                 console.error('Impossible de supprimer le dossier orphelin:', deleteError);
        //             }

        //             // Propager l'erreur pour l'afficher
        //             throw choixError;
        //         }

        //     } catch (error: any) {
        //         console.error('Erreur complète:', error);

        //         let errorMessage = 'Erreur lors de l\'enregistrement';

        //         if (error.response?.data?.message) {
        //             errorMessage = error.response.data.message;
        //         } else if (error.message) {
        //             errorMessage = error.message;
        //         }

        //         showAlertModal('Erreur', errorMessage, 'error');
        //         setShowFinalConfirmation(false);
        //     } finally {
        //         setSaving(false);
        //     }
        // };

        const isTokenExpired = (token: string): boolean => {
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                return payload.exp * 1000 < Date.now();
            } catch {
                return true;
            }
        };

        const validerDossier = async () => {
            const token = localStorage.getItem('internal_token'); // ou ton storage
            if (!token || isTokenExpired(token)) {
                showAlertModal('Session expirée', 'Veuillez vous reconnecter', 'warning');
                setShowFinalConfirmation(false);
                logout();
                return;
            }
            else {
                try {
                    setSaving(true);

                    // 2️⃣ PRÉPARER LES PAYLOADS
                    const dossierPayload = {
                        adherent: { id: adherent.id },
                        adherentId: adherent.id,
                        matricule: adherent.matricule,
                        telephone: adherent.gsm || adherent.gsm,
                        email: adherent.email,
                        ...(!estDcd && { rib: adherent.rib }),
                        adresse: adherent.adresse,
                        nbEnfants: adherentData.nbEnfants,
                        nbBenefice: adherentData.nbBenefice,
                        anneeDernierBenefice: adherentData.anneeDernierBenefice,
                        score: scoreCalcule,
                        dernierStatut: 'ENVOYE',
                        dateRef: new Date().toISOString().split('T')[0],
                        annee: new Date().getFullYear(),
                        dateCreation: new Date().toISOString(),
                        estivagePrestation: { id: prestationId },
                        actifRetraite: adherent.position?.type
                    };

                    for (const choix of choixSelectionnes) {
                        if ((choix.type === 'CENTRE' || choix.type === 'LOCATION')
                            && !choix.centreId && !choix.locationId) {
                            throw new Error(`Choix ${choix.numeroPriorite}: Centre manquant`);
                        }
                        if (choix.type === 'FACTURE' && !choix.factureId) {
                            throw new Error(`Choix ${choix.numeroPriorite}: Facture manquante`);
                        }
                    }

                    const choixPayload = choixSelectionnes.map((choix) => {
                        const payload: any = {
                            numeroPriorite: choix.numeroPriorite,
                            dateCreation: new Date().toISOString()
                        };
                        if (choix.centreId || choix.locationId) {
                            payload.centre = { id: choix.centreId || choix.locationId };
                        }
                        if (choix.factureId) {
                            payload.facture = { id: choix.factureId };
                        }
                        return payload;
                    });

                    // ✅ 3. Un seul appel atomique — pas besoin de delete en cas d'échec
                    const response = await DossierEstivageApi.createDossierComplet({
                        dossier: dossierPayload,
                        choix: choixPayload
                    });

                    setDossier(response.data);
                    setDossierCree(response.data);
                    setShowFinalConfirmation(false);
                    setCurrentStep(6);

                } catch (error: any) {
                    // ✅ 4. Plus de delete ici — le backend rollbacke tout seul
                    // console.error('Erreur création dossier:', error);

                    const message = error.response?.status === 401
                        ? 'Session expirée, veuillez vous reconnecter'  // ✅ 401 capturé ici aussi
                        : error.response?.data?.message || error.message || 'Erreur lors de l\'enregistrement';

                    if (error.response?.status === 401) {
                        console.warn('Token expiré ou non valide, déconnexion...');
                        // logout();
                    }

                    showAlertModal('Erreur', message, 'error');
                    setShowFinalConfirmation(false);
                } finally {
                    setSaving(false);
                }
            }
        };

        return (
            <div className="card border-0 shadow-sm">
                {showFinalConfirmation && (
                    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                        <div className="modal-dialog modal-dialog-centered modal-lg">
                            <div className="modal-content">
                                <div className="modal-header  text-white" style={{ backgroundColor: "#009bb4" }}>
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
                                    <p className="fs-5 mb-4">
                                    </p>

                                    <div className="">
                                        <h6 className="alert-heading"> Action irréversible</h6>
                                        <p className="mb-0">
                                            Une fois validé, vous ne pourrez plus :
                                        </p>
                                        <ul className="mb-0 mt-2">
                                            <li>Corriger les éléments de calcul de votre score</li>
                                            <li>Modifier les choix de votre demande ({choixSelectionnes.length}/{prestation?.maxChoix || 3})</li>
                                            <li>Changer l'ordre de priorité de vos choix</li>
                                        </ul>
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
                                        onClick={validerDossier}
                                        disabled={saving}
                                    >
                                        {saving ? (
                                            <>
                                                <span
                                                    className="spinner-border spinner-border-sm me-2"
                                                    style={{ width: '0.8rem', height: '0.8rem', borderWidth: '0.15em' }}
                                                ></span>
                                                Création en cours...
                                            </>
                                        ) : (
                                            'Créer le dossier'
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
                                    <span
                                        className="spinner-border spinner-border-sm me-2"
                                        style={{ width: '0.8rem', height: '0.8rem', borderWidth: '0.15em' }}
                                    ></span>
                                    Enregistrement...
                                </>
                            ) : (
                                <>
                                    <BiFile className="me-2" />
                                    Valider le dossier
                                </>
                            )}
                        </button>
                    </div>
                </div>

                <div className="card-body p-4">
                    <div className="final-validation">


                        {/* <div className="row mb-5">
                            <div className="col-12">
                                <div className="bg-light bg-opacity-50 rounded-4 p-4 border">
                                    <div className="d-flex align-items-center mb-4">
                                        <div className="bg-white p-2 rounded-3 shadow-sm me-3">
                                            <BiUser className="text-primary" size={20} />
                                        </div>
                                        <h6 className="fw-semibold mb-0">Informations personnelles</h6>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="table table-borderless mb-0">
                                            <tbody>
                                                <tr>
                                                    <td className="text-secondary fw-semibold">Adhérent</td>
                                                    <td className="fw-bold">{adherent?.nom_prenom_adherent || adherent?.nom_adherent}</td>
                                                    <td className="text-secondary fw-semibold">Téléphone</td>
                                                    <td className="fw-bold">{adherent?.gsm}</td>
                                                </tr>
                                                <tr>
                                                    {!estDcd ? (
                                                        <>
                                                            <td className="text-secondary fw-semibold">Email</td>
                                                            <td className="fw-bold">{adherent?.email ? adherent?.email : "Non spécifié"}</td>

                                                            <td className="text-secondary fw-semibold">RIB</td>
                                                            <td className="fw-bold">{adherent?.rib}</td>
                                                        </>
                                                    ) :
                                                        <>
                                                            <td></td>
                                                            <td></td>
                                                        </>
                                                    }
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div> */}
                        <div className="row mb-5">
                            <div className="col-12">
                                <div className="bg-light bg-opacity-50 rounded-4 p-4 border">
                                    <div className="d-flex align-items-center justify-content-between mb-4">
                                        <div className="d-flex align-items-center">
                                            <div className="bg-white p-2 rounded-3 shadow-sm me-3">
                                                <BiListCheck className="text-primary" size={20} />
                                            </div>
                                            <h6 className="fw-semibold mb-0">Choix</h6>
                                        </div>
                                        <span className="badge rounded-pill px-4 py-2"
                                            style={{ background: "#009bb4", color: "#fff" }}>
                                            {choixSelectionnes.length}/{prestation?.maxChoix} sélectionnés
                                        </span>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="table table-hover align-middle mb-0">
                                            <thead className="bg-light">
                                                <tr>
                                                    <th className="border-0">Priorité</th>
                                                    <th className="border-0">Nom</th>
                                                    <th className="border-0">Type</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {choixSelectionnes
                                                    .sort((a, b) => a.numeroPriorite - b.numeroPriorite)
                                                    .map((choix, index) => (
                                                        <tr key={index} className="border-bottom">
                                                            <td>
                                                                <span className="badge fs-6" style={{ background: "#009bb4" }}>
                                                                    {choix.numeroPriorite}
                                                                </span>
                                                            </td>
                                                            <td className="fw-semibold">{choix.nom}</td>
                                                            <td>
                                                                <span className={`badge px-3 py-2 ${choix.type === 'CENTRE' ? 'bg-primary bg-opacity-10 text-primary' :
                                                                    choix.type === 'LOCATION' ? 'badge-location' :
                                                                        'bg-success bg-opacity-10 text-success'
                                                                    }`}>
                                                                    {choix.type === 'CENTRE' ? 'Centre' :
                                                                        choix.type === 'LOCATION' ? 'Location' :
                                                                            'Remboursement'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="row mb-5">
                            <div className="col-12">
                                <div className="bg-light bg-opacity-50 rounded-4 p-4 border">
                                    <div className="d-flex align-items-center mb-4">
                                        <div className="bg-white p-2 rounded-3 shadow-sm me-3">
                                            <BiCalculator className="text-primary" size={20} />
                                        </div>
                                        <h6 className="fw-semibold mb-0">Score</h6>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="table table-borderless mb-0">
                                            <tbody>
                                                <tr>
                                                    <td className="text-secondary fw-semibold">Score total</td>
                                                    <td className="fw-bold">
                                                        <span className=" fs-4" style={{ color: "#009bb4" }}>{scoreCalcule?.toFixed(2)}</span> points
                                                    </td>
                                                    {(estRetraite() || estDcd) && (
                                                        <>
                                                            <td className="text-secondary fw-semibold">
                                                                Âge</td>
                                                            <td className="fw-bold">{getAge().toFixed(2)}</td>

                                                        </>
                                                    )}
                                                    {!(estRetraite() || estDcd) && (
                                                        <>
                                                            <td></td><td></td>
                                                        </>
                                                    )}
                                                </tr>
                                                <tr>
                                                    <td className="text-secondary fw-semibold">Nombre de bénéfices</td>
                                                    <td className="fw-bold">{adherentData.nbBenefice}</td>
                                                    <td className="text-secondary fw-semibold">Dernière année de bénéfice</td>
                                                    <td className="fw-bold">{adherentData.anneeDernierBenefice || 'Jamais'}</td>
                                                </tr>
                                                {!(estRetraite() || estDcd) && (
                                                    <tr>
                                                        <td className="text-secondary fw-semibold">Ancienneté</td>
                                                        <td className="fw-bold">{adherentData.anciennete.toFixed(2)} ans</td>
                                                        <td className="text-secondary fw-semibold">Nombre d'enfants</td>
                                                        <td className="fw-bold">{adherentData.nbEnfants}</td>
                                                    </tr>
                                                )}

                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>


                        <div className="bg-light bg-gradient rounded-4 p-4 mb-4 border">
                            <div className="form-check d-flex align-items-start">
                                <input
                                    className="form-check-input mt-2 me-3"
                                    type="checkbox"
                                    id="validationCheck"
                                    checked={validationChecked}
                                    onChange={(e) => setValidationChecked(e.target.checked)}
                                    style={{ width: '24px', height: '24px', cursor: 'pointer' }}
                                />
                                <label className="form-check-label" htmlFor="validationCheck">
                                    <div className="d-flex align-items-center mb-2">
                                        {/* <BiCheckCircle className="text-primary me-2" size={20} /> */}
                                        <strong>Je valide définitivement mes choix d'estivage</strong>
                                    </div>

                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // ÉTAPE 6: Page de confirmation de création (ancienne étape 7)
    const Step6ConfirmationCreation = () => {


        return (
            <div className="card border-0 shadow-sm">
                <div className="card-body text-center py-5">
                    <div className="mb-4">
                        <BiCheckCircle size={80} className="text-success" />
                    </div>
                    <h2 className="text-success mb-3">Dossier créé avec succès !</h2>


                    <div className="d-flex justify-content-center gap-3 mt-4">
                        <button
                            className="btn btn-primary btn-lg"
                            onClick={() => {
                                navigate('/estivage', { state: { templateId, matricule } });
                                setTimeout(() => {
                                    const element = document.getElementById("table");
                                    if (element) {
                                        element.scrollIntoView({ behavior: "smooth" });
                                    }
                                }, 100);
                            }}
                        >
                            <BiHome className="me-2" />
                            Retour à l'accueil
                        </button>
                    </div>
                </div>
            </div>
        );
    };
    // Navigation
    const nextStep = () => {
        if (currentStep < 6) {
            setCurrentStep(prev => prev + 1);
        }
    };

    const prevStep = () => {
        if (currentStep > 1) {
            setCurrentStep(prev => prev - 1);
        } else {
            navigate('/estivage', { state: { templateId, matricule } });
        }
    };

    const handleStepClick = (stepId: number) => {
        if (stepId === 6) return;

        const etapesAccessibles = [
            step1Enabled,
            step2Enabled,
            step3Enabled,
            step4Enabled,
            step5Enabled,
            step6Enabled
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

    // if (loadingChoices) {
    //     return (
    //         <div className="dossier-estivage-flow">
    //             <div className="container py-5">
    //                 <div className="text-center py-5">
    //                     <div className="spinner-border text-primary" role="status">
    //                         <span className="visually-hidden">Chargement...</span>
    //                     </div>
    //                 </div>
    //             </div>
    //         </div>
    //     );
    // }

    return (
        <div className="dossier-estivage-flow">
            <div className="container py-4">
                {dossier?.numeroDossier && currentStep !== 6 && (
                    <div className="alert alert-info mb-4">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <strong>Dossier :</strong> {dossier.numeroDossier}
                                <span className={`badge ms-2 ${dossier.dernierStatut === 'ENVOYE' ? 'bg-success' : 'bg-warning'}`}>
                                    {dossier.dernierStatut}
                                </span>
                            </div>
                            <div>
                                <strong>Score :</strong> {dossier.score || 'Non calculé'}
                            </div>
                        </div>
                    </div>
                )}

                {/* Indicateur d'étapes - masqué à l'étape 6 */}
                {currentStep !== 6 && (
                    <div className="step-indicator mb-5">
                        <div className="steps-container">
                            {steps.map((step, index) => {
                                const isAccessible = step.id === 1 ||
                                    (step.id === 2 && step1Enabled) ||
                                    (step.id === 3 && step2Enabled) ||
                                    (step.id === 4 && step3Enabled) ||
                                    (step.id === 5 && step4Enabled && choixSelectionnes.length > 0);

                                return (
                                    <React.Fragment key={step.id}>
                                        <div
                                            className={`step-item ${currentStep >= step.id ? 'active' : ''} ${isAccessible ? '' : 'disabled'}`}
                                            onClick={() => isAccessible && handleStepClick(step.id)}
                                            style={{ cursor: isAccessible ? 'pointer' : 'not-allowed' }}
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

                {/* Contenu dynamique */}
                <div className="form-section">
                    {currentStep === 1 && <Step1Informations />}
                    {currentStep === 2 && <Step2ElementsCalcul />}
                    {currentStep === 3 && <Step3AffichageScore />}
                    {currentStep === 4 && <Step4SelectionChoix />}
                    {currentStep === 5 && <Step5Validation />}
                    {currentStep === 6 && <Step6ConfirmationCreation />}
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

export default DossierEstivageFlow;
