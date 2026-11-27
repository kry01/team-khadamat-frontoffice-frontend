import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    BiArrowBack, BiCheck, BiInfoCircle, BiReceipt,
    BiPlus, BiTrash,
    BiUpload, BiFile, BiImage, BiX,
    BiCheckCircle, BiListCheck
} from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import DossierEstivageEteApi from '../api/DossierEstivageApi';
import DeviseApi, { Devise } from '../api/DeviseApi';
import '../css/EstivageReservationFlow.css';
import { DossierEstivageEte } from '../model/DossierEstivageEte';

// Une "facture" saisie par l'adhérent (séjour + montant total + devise)
interface FactureSaisie {
    id: string; // identifiant local (uuid côté front, pas encore persisté)
    dateEntree: string;
    dateDepart: string;
    montantTotal: string; // montant TOTAL de la facture (le montant/nuitée est calculé automatiquement)
    devise: string; // code devise (ex: MAD, EUR, USD)
}

interface FactureItemProps {
    facture: FactureSaisie;
    index: number;
    aujourdHui: string;
    minDateEntree?: string;
    peutSupprimer: boolean;
    devises: Devise[];
    loadingDevises: boolean;
    onModifier: (id: string, champ: keyof FactureSaisie, valeur: string) => void;
    onSupprimer: (id: string) => void;
    calculerNuits: (f: FactureSaisie) => number;
    calculerMontantParNuitee: (f: FactureSaisie) => number;
    formatMontant: (m: number, devise?: string) => string;
}
// Bornes de la saison estivale, calculées à partir d'aujourd'hui
const getBornesSaison = (aujourdHui: string) => {
    const annee = new Date(aujourdHui).getFullYear();
    const minEntree = `${annee}-06-01`;
    const maxEntreeSaison = `${annee}-10-31`; // entrée : 31 octobre maximum
    const maxDepartSaison = `${annee}-11-01`; // départ : 1er novembre maximum
    return {
        minEntree,
        maxEntree: aujourdHui < maxEntreeSaison ? aujourdHui : maxEntreeSaison,
        maxDepart: aujourdHui < maxDepartSaison ? aujourdHui : maxDepartSaison,
    };
};

const FactureItem: React.FC<FactureItemProps> = ({
    facture: f, index, aujourdHui, minDateEntree, peutSupprimer,
    devises, loadingDevises,
    onModifier, onSupprimer, calculerNuits, calculerMontantParNuitee, formatMontant
}) => {
    const getMinDateDepart = (dateEntree: string) => {
        if (!dateEntree) return undefined;
        const d = new Date(dateEntree);
        d.setDate(d.getDate() + 1);
        return d.toISOString().split('T')[0];
    };

    const bornes = getBornesSaison(aujourdHui);

    // Date d'entrée : jamais avant le 1er juin, ni avant le départ de la facture précédente
    const minEntreeEffectif = minDateEntree && minDateEntree > bornes.minEntree
        ? minDateEntree
        : bornes.minEntree;

    const maxEntreeEffectif = bornes.maxEntree;  // min(aujourd'hui, 31 octobre)
    const maxDepartEffectif = bornes.maxDepart;  // min(aujourd'hui, 1er novembre)

    const nbNuits = calculerNuits(f);
    const montantParNuitee = calculerMontantParNuitee(f);

    return (
        <div className="service-card p-3 border rounded-3 bg-white mb-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0">Facture n°{index + 1}</h6>
                {peutSupprimer && (
                    <button className="fz-btn-icon fz-btn-danger" onClick={() => onSupprimer(f.id)} title="Supprimer">
                        <BiTrash />
                    </button>
                )}
            </div>
            <div className="row g-3">
                <div className="col-md-3">
                    <label className="form-label small text-muted">Date d'entrée</label>
                    <input
                        type="date"
                        className="form-control"
                        min={minEntreeEffectif}
                        max={maxEntreeEffectif}
                        value={f.dateEntree}
                        onChange={(e) => onModifier(f.id, 'dateEntree', e.target.value)}
                    />
                    <span className="text-muted small">À partir du {new Date(minEntreeEffectif).toLocaleDateString('fr-FR')}</span>
                </div>
                <div className="col-md-3">
                    <label className="form-label small text-muted">Date de départ</label>
                    <input
                        type="date"
                        className="form-control"
                        min={getMinDateDepart(f.dateEntree) || minEntreeEffectif}
                        max={maxDepartEffectif}
                        value={f.dateDepart}
                        onChange={(e) => onModifier(f.id, 'dateDepart', e.target.value)}
                    />
                </div>
                <div className="col-md-3">
                    <label className="form-label small text-muted">Montant total TTC de la facture</label>
                    <input
                        type="number"
                        min={0}
                        className="form-control"
                        value={f.montantTotal}
                        onChange={(e) => onModifier(f.id, 'montantTotal', e.target.value)}
                    />
                </div>
                <div className="col-md-3">
                    <label className="form-label small text-muted">Devise</label>
                    <select
                        className="form-select"
                        value={f.devise}
                        disabled={loadingDevises}
                        onChange={(e) => onModifier(f.id, 'devise', e.target.value)}
                    >
                        {devises.length === 0 && <option value="">--</option>}
                        {devises.map((d) => (
                            <option key={d.code} value={d.code}>{d.code} - {d.libelle}</option>
                        ))}
                    </select>
                </div>
            </div>
            {f.dateEntree && f.dateDepart && f.montantTotal && (
                <div className="d-flex justify-content-end mt-2">
                    <span className="text-muted small">
                        {nbNuits} nuitée(s) — soit <strong className="text-success">{formatMontant(montantParNuitee, f.devise)}</strong> / nuitée
                    </span>
                </div>
            )}
        </div>
    );
};

const ACCEPTED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const ACCEPTED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE_MB = 1;
const DEVISE_PAR_DEFAUT = 'MAD';

const genererId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const ScanDocumentEstivageFlow = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        dossierId,
        prestationId,
        templateId,
        matricule
    } = location.state || {};

    const [loading, setLoading] = useState(true);
    const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
    const [currentStep, setCurrentStep] = useState(1);
    const [saving, setSaving] = useState(false);
    const [envoye, setEnvoye] = useState(false);

    // Devises (récupérées depuis la base de données)
    const [devises, setDevises] = useState<Devise[]>([]);
    const [loadingDevises, setLoadingDevises] = useState(true);

    // Étape 1 : factures
    const [nbFactures, setNbFactures] = useState(1);
    const [factures, setFactures] = useState<FactureSaisie[]>([
        { id: genererId(), dateEntree: '', dateDepart: '', montantTotal: '', devise: DEVISE_PAR_DEFAUT }
    ]);

    // Étape 2 : fichier
    const [fichier, setFichier] = useState<File | null>(null);
    const [fichierErreur, setFichierErreur] = useState('');

    // Étape 3 : récapitulatif + validation finale
    const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
    const [showConfirmSoumission, setShowConfirmSoumission] = useState(false);

    const [showAlert, setShowAlert] = useState(false);
    const [alertConfig, setAlertConfig] = useState<{ title: string; message: string; type: any }>({
        title: '', message: '', type: 'info'
    });

    const steps = [
        { id: 1, icon: <BiReceipt />, title: 'Factures' },
        { id: 2, icon: <BiUpload />, title: 'Documents' },
        { id: 3, icon: <BiListCheck />, title: 'Récapitulatif' },
    ];

    useEffect(() => {
        chargerDossier();
        chargerDevises();
    }, [dossierId]);

    const chargerDossier = async () => {
        if (!dossierId) {
            showAlertModal('Erreur', 'Aucun dossier associé à cette démarche.', 'error');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const res = await DossierEstivageEteApi.getDossierEstivageEteById(dossierId);
            setDossier(res.data);
        } catch (error) {
            console.error('Erreur chargement dossier:', error);
            showAlertModal('Erreur', 'Impossible de charger les informations du dossier.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const chargerDevises = async () => {
        setLoadingDevises(true);
        try {
            const res = await DeviseApi.getAllDevises();
            const liste = res.data || [];
            setDevises(liste);
            // Aligne la devise par défaut des factures déjà saisies sur la devise marquée
            // "par défaut" en base (MAD normalement), si aucune devise n'a encore été choisie.
            const codeParDefaut = liste.find((d: Devise) => d.parDefaut)?.code || liste[0]?.code || DEVISE_PAR_DEFAUT;
            if (liste.length > 0) {
                setFactures(prev => prev.map(f => f.devise ? f : { ...f, devise: codeParDefaut }));
            }
        } catch (error) {
            console.error('Erreur chargement devises:', error);
            // On garde au minimum MAD pour ne pas bloquer la saisie si l'endpoint échoue.
            setDevises([{ code: DEVISE_PAR_DEFAUT, libelle: 'Dirham marocain', tauxChange: 1, parDefaut: true }]);
        } finally {
            setLoadingDevises(false);
        }
    };

    const showAlertModal = (title: string, message: string, type: any) => {
        setAlertConfig({ title, message, type });
        setShowAlert(true);
    };

    // ---------- Navigation entre étapes ----------
    const prevStep = () => {
        if (currentStep > 1) setCurrentStep(prev => prev - 1);
        else navigate(-1);
    };

    const validerEtapeFactures = () => {
        const bornes = getBornesSaison(aujourdHui);
        let dernierDepart: string | undefined;
        for (const f of factures) {
            if (!f.dateEntree || !f.dateDepart || !f.montantTotal || !f.devise) {
                showAlertModal('Champs incomplets', 'Veuillez renseigner toutes les informations pour chaque facture.', 'warning');
                return;
            }
            if (f.dateEntree < bornes.minEntree || f.dateEntree > bornes.maxEntree) {
                showAlertModal('Date d\'entrée invalide', 'La date d\'entrée doit être comprise entre le 1er juin et le 31 octobre, et ne peut pas être postérieure à aujourd\'hui.', 'warning');
                return;
            }
            if (f.dateDepart > bornes.maxDepart) {
                showAlertModal('Date de départ invalide', 'La date de départ ne peut pas dépasser le 1er novembre, ni être postérieure à aujourd\'hui.', 'warning');
                return;
            }
            if (f.dateDepart <= f.dateEntree) {
                showAlertModal('Dates invalides', 'La date de départ doit être postérieure à la date d\'entrée.', 'warning');
                return;
            }
            if (dernierDepart && f.dateEntree < dernierDepart) {
                showAlertModal('Périodes qui se chevauchent', 'Les périodes des factures ne doivent pas se chevaucher.', 'warning');
                return;
            }
            if (Number(f.montantTotal) <= 0) {
                showAlertModal('Montant invalide', 'Le montant total de la facture doit être supérieur à 0.', 'warning');
                return;
            }
            dernierDepart = f.dateDepart;
        }
        setCurrentStep(2);
    };

    const validerEtapeUpload = () => {
        if (!fichier) {
            showAlertModal('Fichier manquant', 'Veuillez joindre un fichier contenant vos factures avant de continuer.', 'warning');
            return;
        }
        setCurrentStep(3);
    };

    // ---------- Gestion dynamique des factures ----------
    const changerNbFactures = (n: number) => {
        if (n < 1) n = 1;
        setNbFactures(n);
        setFactures(prev => {
            const copie = [...prev];
            if (n > copie.length) {
                const deviseParDefaut = devises.find(d => d.parDefaut)?.code || devises[0]?.code || DEVISE_PAR_DEFAUT;
                while (copie.length < n) {
                    copie.push({ id: genererId(), dateEntree: '', dateDepart: '', montantTotal: '', devise: deviseParDefaut });
                }
            } else if (n < copie.length) {
                copie.length = n;
            }
            return copie;
        });
    };

    const ajouterFacture = () => changerNbFactures(factures.length + 1);

    const supprimerFacture = (id: string) => {
        if (factures.length <= 1) return;
        const copie = factures.filter(f => f.id !== id);
        setFactures(copie);
        setNbFactures(copie.length);
    };

    const modifierFacture = (id: string, champ: keyof FactureSaisie, valeur: string) => {
        setFactures(prev => prev.map(f => (f.id === id ? { ...f, [champ]: valeur } : f)));
    };

    const calculerNuits = (f: FactureSaisie) => {
        if (!f.dateEntree || !f.dateDepart) return 0;
        const diff = new Date(f.dateDepart).getTime() - new Date(f.dateEntree).getTime();
        return diff > 0 ? Math.round(diff / (1000 * 60 * 60 * 24)) : 0;
    };

    // Le montant/nuitée n'est plus saisi : il est déduit du montant total déclaré.
    const calculerMontantParNuitee = (f: FactureSaisie) => {
        const nbNuits = calculerNuits(f);
        if (nbNuits <= 0) return 0;
        return (Number(f.montantTotal) || 0) / nbNuits;
    };

    // Le montant total d'une facture est directement celui saisi.
    const calculerMontantFacture = (f: FactureSaisie) => Number(f.montantTotal) || 0;

    // Regroupement des totaux par devise (les montants dans des devises différentes ne sont pas additionnés entre eux).
    const calculerTotauxParDevise = (): { devise: string; total: number }[] => {
        const totaux: Record<string, number> = {};
        factures.forEach(f => {
            const cle = f.devise || DEVISE_PAR_DEFAUT;
            totaux[cle] = (totaux[cle] || 0) + calculerMontantFacture(f);
        });
        return Object.entries(totaux).map(([devise, total]) => ({ devise, total }));
    };

    const formatMontant = (montant: number, devise: string = DEVISE_PAR_DEFAUT) =>
        montant.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' ' + devise;

    // ---------- Gestion du fichier ----------
    const validerFichier = (file: File): string | null => {
        const extension = file.name.split('.').pop()?.toLowerCase() || '';
        if (!ACCEPTED_EXTENSIONS.includes(extension) || !ACCEPTED_MIME_TYPES.includes(file.type)) {
            return 'Seuls les fichiers PDF, JPG ou PNG sont acceptés.';
        }
        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
            return `Le fichier ne doit pas dépasser ${MAX_FILE_SIZE_MB} Mo.`;
        }
        return null;
    };

    const handleFichierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const erreur = validerFichier(file);
        if (erreur) {
            setFichierErreur(erreur);
            setFichier(null);
            e.target.value = '';
            return;
        }
        setFichierErreur('');
        setFichier(file);
    };

    const retirerFichier = () => {
        setFichier(null);
        setFichierErreur('');
    };

    // Aperçu du fichier téléchargé (étape récapitulatif)
    const fichierApercuUrl = useMemo(() => (fichier ? URL.createObjectURL(fichier) : null), [fichier]);
    useEffect(() => {
        return () => {
            if (fichierApercuUrl) URL.revokeObjectURL(fichierApercuUrl);
        };
    }, [fichierApercuUrl]);

    // ---------- Soumission finale ----------
    const demanderConfirmationSoumission = () => {
        if (!fichier) {
            showAlertModal('Fichier manquant', 'Veuillez joindre un fichier contenant vos factures avant de continuer.', 'warning');
            return;
        }
        if (!conditionsAcceptees) {
            showAlertModal('Case non cochée', 'Veuillez confirmer l\'exactitude des informations fournies avant de soumettre.', 'warning');
            return;
        }
        setShowConfirmSoumission(true);
    };

    const soumettre = async () => {
        setShowConfirmSoumission(false);
        if (!fichier) return;

        setSaving(true);
        try {
            const facturesPayload = factures.map(f => ({
                dateEntree: f.dateEntree,
                dateDepart: f.dateDepart,
                montantTotal: Number(f.montantTotal),
                devise: f.devise
            }));

            const formData = new FormData();
            formData.append('factures', JSON.stringify(facturesPayload));
            formData.append('file', fichier);

            await DossierEstivageEteApi.soumettreScanDocuments(dossierId, formData);

            setEnvoye(true);
        } catch (error: any) {
            console.error('Erreur soumission documents:', error);
            showAlertModal('Erreur', error.response?.data?.message || 'Une erreur est survenue lors de l\'envoi des documents.', 'error');
        } finally {
            setSaving(false);
        }
    };

    const aujourdHui = new Date().toISOString().split('T')[0];

    // ---------- Indicateur d'étapes ----------
    const StepIndicator = () => (
        <div className="step-indicator mb-4">
            <div className="steps-container">
                {steps.map((step, index) => (
                    <React.Fragment key={step.id}>
                        <div className={`step-item ${currentStep >= step.id ? 'active' : ''}`}>
                            <div className="step-icon">{currentStep > step.id ? <BiCheck /> : step.icon}</div>
                            <div className="step-content"><div className="step-title">{step.title}</div></div>
                        </div>
                        {index < steps.length - 1 && <div className="step-connector"></div>}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );


    const getMinDateEntreePourIndex = (index: number): string | undefined => {
        let maxDateDepart: string | undefined;
        for (let i = 0; i < index; i++) {
            const dd = factures[i].dateDepart;
            if (dd && (!maxDateDepart || dd > maxDateDepart)) {
                maxDateDepart = dd;
            }
        }
        if (!maxDateDepart) return undefined;
        const d = new Date(maxDateDepart);
        d.setDate(d.getDate());
        return d.toISOString().split('T')[0];
    };

    // ---------- Étape 1 : saisie des factures ----------
    const Step1Factures = () => (
        <div className="card border-0 shadow-sm">
            <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                <h5 className="mb-0 d-flex align-items-center"><BiReceipt className="me-2" />Détails de vos factures</h5>
                <div className="d-flex gap-2">
                    <button className="btn btn-outline-secondary" onClick={prevStep}><BiArrowBack className="me-2" />Retour</button>
                    <button className="btn btn-primary" onClick={validerEtapeFactures}>Continuer</button>
                </div>
            </div>
            <div className="card-body p-4">
                <div className="alert alert-info mb-4 d-flex align-items-center gap-2">
                    <BiInfoCircle />
                    Indiquez le nombre de factures que vous souhaitez déclarer, puis renseignez les dates de séjour, le montant total et la devise de chaque facture. Le montant par nuitée est calculé automatiquement.
                </div>

                <div className="d-flex align-items-center gap-3 mb-4">
                    <label className="fw-semibold mb-0">Nombre de factures :</label>
                    <div className="d-flex align-items-center gap-2">
                        <button
                            className="fz-btn-icon"
                            onClick={() => changerNbFactures(nbFactures - 1)}
                            disabled={nbFactures <= 1}
                        >-</button>
                        <input
                            type="number"
                            className="form-control text-center"
                            style={{ width: '70px' }}
                            min={1}
                            value={nbFactures}
                            onChange={(e) => changerNbFactures(Number(e.target.value) || 1)}
                        />
                        <button className="fz-btn-icon" onClick={ajouterFacture}>+</button>
                    </div>
                </div>

                {factures.map((f, index) => (
                    <FactureItem
                        key={f.id}
                        facture={f}
                        index={index}
                        aujourdHui={aujourdHui}
                        minDateEntree={getMinDateEntreePourIndex(index)}
                        peutSupprimer={factures.length > 1}
                        devises={devises}
                        loadingDevises={loadingDevises}
                        onModifier={modifierFacture}
                        onSupprimer={supprimerFacture}
                        calculerNuits={calculerNuits}
                        calculerMontantParNuitee={calculerMontantParNuitee}
                        formatMontant={formatMontant}
                    />
                ))}

                <div className="bg-light p-3 rounded mt-3">
                    <span className="fw-bold d-block mb-1">Montant total des factures déclaré :</span>
                    {calculerTotauxParDevise().map(({ devise, total }) => (
                        <div key={devise} className="d-flex justify-content-between">
                            <span className="text-muted small">{devise}</span>
                            <span className="fw-bold text-success">{formatMontant(total, devise)}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );

    // ---------- Étape 2 : upload du fichier ----------
    const Step2Upload = () => (
        <div className="card border-0 shadow-sm">
            <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                <h5 className="mb-0 d-flex align-items-center"><BiUpload className="me-2" />Document des factures</h5>
                <div className="d-flex gap-2">
                    <button className="btn btn-outline-secondary" onClick={prevStep}><BiArrowBack className="me-2" />Retour</button>
                    <button className="btn btn-primary" onClick={validerEtapeUpload}>Continuer</button>
                </div>
            </div>
            <div className="card-body p-4">
                <div className="alert alert-info mb-4 d-flex align-items-center gap-2">
                    <BiInfoCircle />
                    Veuillez regrouper l'ensemble de vos factures, et les joindre en un seul fichier (PDF). Formats acceptés : PDF — {MAX_FILE_SIZE_MB} Mo maximum.
                </div>

                {!fichier ? (
                    <label className="upload-dropzone d-flex flex-column align-items-center justify-content-center p-5 border rounded-3 text-center" style={{ borderStyle: 'dashed', cursor: 'pointer' }}>
                        <BiUpload size={32} className="mb-2 text-vert" />
                        <span className="fw-semibold">Cliquez pour sélectionner un fichier</span>
                        <span className="text-muted small mt-1">PDF — {MAX_FILE_SIZE_MB} Mo max</span>
                        <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            hidden
                            onChange={handleFichierChange}
                        />
                    </label>
                ) : (
                    <div className="selected-choice-item d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                            {fichier.type === 'application/pdf' ? <BiFile size={22} /> : <BiImage size={22} />}
                            <div>
                                <p className="fw-semibold mb-0">{fichier.name}</p>
                                <span className="text-muted small">{(fichier.size / (1024 * 1024)).toFixed(2)} Mo</span>
                            </div>
                        </div>
                        <button className="fz-btn-icon fz-btn-danger" onClick={retirerFichier}><BiX /></button>
                    </div>
                )}
                {fichierErreur && <div className="text-danger small mt-2">{fichierErreur}</div>}
            </div>
        </div>
    );

    // ---------- Étape 3 : récapitulatif ----------
    const Step3Recapitulatif = () => (
        <div className="card border-0 shadow-sm">
            <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center">
                <h5 className="mb-0 d-flex align-items-center"><BiListCheck className="me-2" />Récapitulatif de votre demande</h5>
                <div className="d-flex gap-2">
                    <button className="btn btn-outline-secondary" onClick={prevStep} disabled={saving}><BiArrowBack className="me-2" />Retour</button>
                    <button className="btn btn-primary" onClick={demanderConfirmationSoumission} disabled={saving}>
                        {saving ? (
                            <><span className="spinner-border spinner-border-sm me-2"></span>Envoi en cours...</>
                        ) : 'Soumettre ma demande'}
                    </button>
                </div>
            </div>
            <div className="card-body p-4">
                <h6 className="fw-bold mb-3">Factures déclarées</h6>
                {factures.map((f, index) => (
                    <div key={f.id} className="d-flex justify-content-between align-items-center border rounded-3 p-3 mb-2 bg-white">
                        <div>
                            <p className="fw-semibold mb-0">Facture n°{index + 1}</p>
                            <span className="text-muted small">
                                Du {new Date(f.dateEntree).toLocaleDateString('fr-FR')} au {new Date(f.dateDepart).toLocaleDateString('fr-FR')} — {calculerNuits(f)} nuitée(s)
                            </span>
                        </div>
                        <div className="text-end">
                            <p className="fw-bold text-success mb-0">{formatMontant(calculerMontantFacture(f), f.devise)}</p>
                            <span className="text-muted small">{formatMontant(calculerMontantParNuitee(f), f.devise)} / nuitée</span>
                        </div>
                    </div>
                ))}

                <div className="bg-light p-3 rounded mb-4">
                    {calculerTotauxParDevise().map(({ devise, total }) => (
                        <div key={devise} className="d-flex justify-content-between">
                            <span className="fw-bold">Total déclaré ({devise}) :</span>
                            <span className="fw-bold text-success">{formatMontant(total, devise)}</span>
                        </div>
                    ))}
                </div>

                <h6 className="fw-bold mb-3">Document téléchargé</h6>
                {fichier && fichierApercuUrl ? (
                    <div className="border rounded-3 p-3 mb-4 bg-white">
                        <div className="d-flex align-items-center gap-2 mb-3">
                            {fichier.type === 'application/pdf' ? <BiFile size={22} /> : <BiImage size={22} />}
                            <div>
                                <p className="fw-semibold mb-0">{fichier.name}</p>
                                <span className="text-muted small">{(fichier.size / (1024 * 1024)).toFixed(2)} Mo</span>
                            </div>
                            <a href={fichierApercuUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary ms-auto">
                                Ouvrir dans un nouvel onglet
                            </a>
                        </div>
                        {fichier.type.startsWith('image/') ? (
                            <img src={fichierApercuUrl} alt="Aperçu du document" className="img-fluid rounded-3" style={{ maxHeight: 350 }} />
                        ) : (
                            <iframe title="Aperçu du document" src={fichierApercuUrl} style={{ width: '100%', height: 350, border: 'none' }} />
                        )}
                    </div>
                ) : (
                    <div className="alert alert-warning">Aucun fichier n'a été joint.</div>
                )}

                <div className="bg-light bg-opacity-50 rounded-4 p-4">
                    <div className="form-check">
                        <input
                            className="form-check-input"
                            type="checkbox"
                            id="confirmationScan"
                            checked={conditionsAcceptees}
                            onChange={(e) => setConditionsAcceptees(e.target.checked)}
                            style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                        />
                        <label className="form-check-label ms-2" htmlFor="confirmationScan">
                            <strong>Je déclare sur l'honneur que les informations et documents fournis sont exacts et conformes aux factures originales en ma possession.</strong>
                        </label>
                    </div>
                </div>
            </div>
        </div>
    );

    // ---------- Popup de confirmation avant soumission ----------
    const ConfirmSoumissionModal = () => {
        if (!showConfirmSoumission) return null;
        return (
            <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        <div className="modal-header text-white" style={{ backgroundColor: "#009bb4" }}>
                            <h5 className="modal-title">
                                Confirmation d'envoi</h5>
                            <button type="button" className="btn-close" onClick={() => setShowConfirmSoumission(false)} disabled={saving}></button>
                        </div>
                        <div className="modal-body">
                            <p className="mb-0">
                                Voulez-vous confirmer la création de votre demande de remboursement de factures? Une fois envoyée, vous ne pourrez plus modifier vos factures ni votre document de facturation.
                            </p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline-secondary"
                                onClick={() => setShowConfirmSoumission(false)} disabled={saving}>
                                Annuler
                            </button>
                            <button className="btn btn-primary" onClick={soumettre} disabled={saving}>
                                {saving ? (
                                    <><span className="spinner-border spinner-border-sm me-2"></span>Envoi en cours...</>
                                ) : 'Confirmer et envoyer'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // ---------- Page de succès (remplace le popup de réussite) ----------
    const PageSucces = () => (
        <div className="container py-5">
            <div className="card border-0 shadow-sm text-center p-5 mx-auto" style={{ maxWidth: 560 }}>
                <BiCheckCircle size={64} className="text-success mx-auto mb-3" />
                <h4 className="fw-bold mb-2">Documents envoyés avec succès</h4>
                <p className="text-muted mb-4">
                    Vos factures et votre document ont bien été transmis. Votre dossier est désormais en cours de traitement.
                </p>
                <button
                    className="btn btn-primary mx-auto"
                    onClick={() => navigate('/estivage', { state: { templateId, matricule } })}
                >
                    Retour à l'accueil
                </button>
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

    if (envoye) {
        return (
            <div className="dossier-estivage-flow">
                <PageSucces />
            </div>
        );
    }

    return (
        <div className="dossier-estivage-flow">
            <div className="container py-4">
                <StepIndicator />
                <div className="form-section">
                    {currentStep === 1 && Step1Factures()}
                    {currentStep === 2 && Step2Upload()}
                    {currentStep === 3 && Step3Recapitulatif()}
                </div>
            </div>

            <ConfirmSoumissionModal />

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

export default ScanDocumentEstivageFlow;
