import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    BiArrowBack,
    BiBookOpen,
    BiCheck,
    BiCheckCircle,
    BiCreditCard,
    BiFile,
    BiHome,
    BiImage,
    BiInfoCircle,
    BiListCheck,
    BiPhone,
    BiUpload,
    BiUser,
    BiX,
} from "react-icons/bi";
import { useAuth } from "../hooks/useAuth";

import "../css/DossierEstivageFlow.css";
import "../css/EstivageReservationFlow.css";

import {
    Coordonnees,
    creerDemande,
    DemandeCreee,
    Eligibilite,
    Enfant,
    getEligibilite,
    rescanner,
} from "../api/subventionPcApi";

const MONTANT_DEFAUT = 2000;
const TAILLE_MAX = 1; // 5 Mo
const TYPES_ACCEPTES = ["application/pdf", "image/jpeg", "image/png"];
const ROUTE_PRESTATION = "/subvention-pc";
const REGEX_MASSAR = /^[A-Z]\d{9}$/; // 1 lettre + 9 chiffres

const ETAPES = [
    { id: 1, icon: <BiUser />, title: "Enfant" },
    { id: 2, icon: <BiBookOpen />, title: "Code Massar" },
    { id: 3, icon: <BiFile />, title: "Justificatifs" },
    { id: 4, icon: <BiPhone />, title: "Coordonnées" },
    { id: 5, icon: <BiCreditCard />, title: "RIB" },
    { id: 6, icon: <BiListCheck />, title: "Récapitulatif" },
];

type Etape = 0 | 1 | 2 | 3 | 4 | 5;

function verifierFichier(fichier: File): string | null {
    if (!TYPES_ACCEPTES.includes(fichier.type)) {
        return "Formats acceptés : PDF";
    }
    if (fichier.size > TAILLE_MAX * 1024 * 1024) {
        return "Le fichier dépasse 1 Mo.";
    }
    return null;
}

const SubventionPcFlow: React.FC = () => {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const matricule = user?.matricule || state?.matricule;

    // Retour à la page de la prestation (bouton nouvelle demande + historique)
    const retourPrestation = () => navigate(ROUTE_PRESTATION, { state: { matricule } });

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [eligibilite, setEligibilite] = useState<Eligibilite | null>(null);

    const [etape, setEtape] = useState<Etape>(0);
    const [enfantId, setEnfantId] = useState<number | null>(null);
    const [codeMassar, setCodeMassar] = useState("");
    const [facture, setFacture] = useState<File | null>(null);
    // const [attestation, setAttestation] = useState<File | null>(null);
    const [coordonnees, setCoordonnees] = useState<Coordonnees>({ email: "", telephone: "", adresse: "" });
    const [ribConfirme, setRibConfirme] = useState(false);
    const [envoi, setEnvoi] = useState(false);
    const [demande, setDemande] = useState<DemandeCreee | null>(null);
    const [confirmation, setConfirmation] = useState(false);
    const [rescanOuvert, setRescanOuvert] = useState(false);
    const [erreurCreation, setErreurCreation] = useState<string | null>(null);
    useEffect(() => {
        if (!matricule) {
            // Pas de route /login : la connexion est gérée par ProtectedRoute (App.tsx)
            navigate("/espace-personnel", { replace: true });
            return;
        }
        let annule = false;
        getEligibilite(matricule)
            .then((data) => {
                if (annule) return;
                setEligibilite(data);
                setCoordonnees(data.coordonnees);
            })
            .catch(() => !annule && setErreur("Impossible de vérifier votre éligibilité pour le moment."))
            .finally(() => !annule && setChargement(false));
        return () => {
            annule = true;
        };
    }, [matricule, navigate]);

    const enfant = useMemo<Enfant | null>(
        () => eligibilite?.enfants.find((e) => e.id === enfantId) ?? null,
        [eligibilite, enfantId]
    );

    const blocageEnfant = useMemo(() => {
        if (!enfant) return null;
        if (enfant.dejaBeneficiaire) return "Cet enfant a déjà bénéficié de cette subvention.";
        if (enfant.demandeEnCours) return "Une demande est déjà en cours pour cet enfant.";
        return null;
    }, [enfant]);

    const etapeValide = useCallback(
        (n: Etape): boolean => {
            switch (n) {
                case 0:
                    return enfant !== null && blocageEnfant === null;
                case 1:
                    return REGEX_MASSAR.test(codeMassar.trim());
                case 2:
                    return facture !== null
                //  && attestation !== null;
                // case 3:
                //     return (
                //         /^\S+@\S+\.\S+$/.test(coordonnees.email) &&
                //         coordonnees.telephone.trim().length > 9 &&
                //         coordonnees.adresse.trim().length > 0
                //     );
                case 4:
                    return Boolean(eligibilite?.rib) && ribConfirme;
                default:
                    return true;
            }
        },
        [enfant, blocageEnfant, codeMassar, facture, coordonnees, eligibilite, ribConfirme]
    );

    const suivant = () => {
        if (!etapeValide(etape)) return;
        setErreur(null);
        setEtape((e) => (e + 1) as Etape);
    };

    const precedent = () => {
        setErreur(null);
        if (etape === 0) return retourPrestation();
        setEtape((e) => (e - 1) as Etape);
    };

    // Clic sur l'indicateur : seulement vers les étapes déjà atteintes
    const cliquerEtape = (index: number) => {
        if (index <= etape) {
            setErreur(null);
            setEtape(index as Etape);
        }
    };

    // const soumettre = async () => {
    //     if (!matricule || !enfant || !facture || !attestation) return;
    //     setConfirmation(false);
    //     setEnvoi(true);
    //     setErreur(null);
    //     try {
    //         const creee = await creerDemande({
    //             matricule,
    //             enfantId: enfant.id,
    //             codeMassar: codeMassar.trim(),
    //             coordonnees,
    //             facture,
    //             attestationScolarite: attestation,
    //         });
    //         setDemande(creee);
    //     } catch {
    //         setErreur("La création de la demande a échoué. Réessayez dans quelques instants.");
    //     } finally {
    //         setEnvoi(false);
    //     }
    // };

    const soumettre = async () => {
        if (!matricule || !enfant || !facture) return;
        setConfirmation(false);
        setEnvoi(true);
        setErreur(null);
        try {
            const creee = await creerDemande({
                matricule,
                enfantId: enfant.id,
                codeMassar: codeMassar.trim(),
                coordonnees,
                facture,
            });
            setDemande(creee);
        } catch {
            setErreurCreation("La création de la demande a échoué. Réessayez dans quelques instants.");
        } finally {
            setEnvoi(false);
        }
    };

    const montant = eligibilite?.montant ?? MONTANT_DEFAUT;
    const rib = eligibilite?.rib ?? "";

    if (chargement) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-5">
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Chargement...</span>
                        </div>
                        <p className="mt-3">Vérification de votre éligibilité…</p>
                    </div>
                </div>
            </div>
        );
    }

    if (erreur && !eligibilite) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-5">
                    <div className="alert alert-danger text-center">
                        <BiInfoCircle size={40} className="mb-3" />
                        <p>{erreur}</p>
                        <button className="btn btn-primary mt-3" onClick={retourPrestation}>
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (eligibilite && !eligibilite.eligible) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-5">
                    <div className="alert alert-warning text-center">
                        <BiInfoCircle size={40} className="mb-3" />
                        <h5>Demande impossible</h5>
                        <p>Vous ne remplissez pas les conditions pour créer ce dossier :</p>
                        <ul className="list-unstyled">
                            {eligibilite.motifs.map((motif) => (
                                <li key={motif}>{motif}</li>
                            ))}
                        </ul>
                        <button className="btn btn-primary mt-3" onClick={retourPrestation}>
                            <BiArrowBack className="me-2" />
                            Retour
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Écran final : message de réussite + retour + rescan
    if (demande) {
        return (
            <div className="dossier-estivage-flow">
                <div className="container py-4">
                    <div className="form-section">
                        <div className="card border-0 shadow-sm">
                            <div className="card-body text-center py-5">
                                <div className="mb-4">
                                    <BiCheckCircle size={80} className="text-success" />
                                </div>
                                <h2 className="text-success mb-3">Demande enregistrée !</h2>
                                {/* <p className="mb-4">
                                    Votre demande porte le numéro <strong>{demande.numeroDossier}</strong>. Statut :{" "}
                                    {demande.statut}.
                                </p> */}
                                <div className="d-flex justify-content-center gap-3 flex-wrap">
                                    <button className="btn btn-outline-secondary btn-lg" onClick={() => setRescanOuvert(true)}>
                                        <BiFile className="me-2" />
                                        Rescanner un document
                                    </button>
                                    <button className="btn btn-primary btn-lg" onClick={retourPrestation}>
                                        <BiHome className="me-2" />
                                        Retour à l'accueil
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {rescanOuvert && <Rescan demandeId={demande.id} onClose={() => setRescanOuvert(false)} />}
            </div>
        );
    }

    const enfantsEligibles = eligibilite?.enfants ?? [];

    const titres = [
        "Choisissez l'enfant concerné",
        "Code Massar de l'enfant",
        "Pièces justificatives",
        "Vérifiez vos coordonnées",
        "Compte bancaire de versement",
        "Récapitulatif de votre demande",
    ];
    const icones = [<BiUser />, <BiBookOpen />, <BiFile />, <BiPhone />, <BiCreditCard />, <BiListCheck />];

    return (
        <div className="dossier-estivage-flow">
            <div className="container py-4">
                {confirmation && (
                    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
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
                                        onClick={() => setConfirmation(false)}
                                    ></button>
                                </div>
                                <div className="modal-body">
                                    <div className="alert bg-light border-light mb-4">
                                        <h6 className="alert-heading">Action irréversible</h6>
                                        <p className="mb-0">
                                            Une fois envoyée, votre demande sera transmise pour traitement et ne pourra plus
                                            être modifiée.
                                        </p>
                                    </div>
                                    <h6 className="fw-bold mb-3">Récapitulatif :</h6>
                                    <ul className="list-unstyled">
                                        <li className="mb-2">
                                            <BiCheck className="text-success me-2" />
                                            {enfant ? `${enfant.prenom} ${enfant.nom}` : ""} — Massar {codeMassar}
                                        </li>
                                        {/* <li className="mb-2">
                                            <BiCheck className="text-success me-2" />
                                            {facture?.name}
                                        </li>
                                        <li className="mb-2">
                                            <BiCheck className="text-success me-2" />
                                            {attestation?.name}
                                        </li> */}
                                        {/* <li className="mb-2">
                                            <BiCheck className="text-success me-2" />
                                            RIB : {rib}
                                        </li> */}
                                    </ul>
                                    <div className="bg-light p-3 rounded d-flex justify-content-between">
                                        <span className="fw-bold">Montant de la subvention :</span>
                                        <span className="fw-bold text-success fs-5">{montant} Dhs</span>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button className="btn btn-outline-secondary" onClick={() => setConfirmation(false)}>
                                        Annuler
                                    </button>
                                    <button className="btn btn-primary" onClick={soumettre} disabled={envoi}>
                                        Confirmer et envoyer
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {erreurCreation && (
                    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header bg-danger text-white">
                                    <h5 className="modal-title">
                                        <BiInfoCircle className="me-2" />
                                        Échec de la création
                                    </h5>
                                    <button type="button" className="btn-close btn-close-white" onClick={() => setErreurCreation(null)}></button>
                                </div>
                                <div className="modal-body">
                                    <p className="mb-0">{erreurCreation}</p>
                                </div>
                                <div className="modal-footer">
                                    <button className="btn btn-primary" onClick={() => setErreurCreation(null)}>
                                        Fermer
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Indicateur d'étapes */}
                <div className="step-indicator">
                    <div className="steps-container">
                        {ETAPES.map((s, index) => (
                            <React.Fragment key={s.id}>
                                <div
                                    className={`step-item ${etape >= index ? "active" : ""} ${index > etape ? "disabled" : ""}`}
                                    onClick={() => cliquerEtape(index)}
                                >
                                    <div className="step-icon">{etape > index ? <BiCheck /> : s.icon}</div>
                                    <div className="step-content">
                                        <div className="step-title">{s.title}</div>
                                    </div>
                                </div>
                                {index < ETAPES.length - 1 && <div className="step-connector"></div>}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                <div className="form-section">
                    <div className="card border-0 shadow-sm">
                        <div className="card-header bg-[#f7f9fa] text-black d-flex justify-content-between align-items-center border-bottom">
                            <h5 className="mb-0 d-flex align-items-center">
                                <span className="me-2 d-flex">{icones[etape]}</span>
                                {titres[etape]}
                            </h5>
                            <div className="d-flex gap-2">
                                <button className="btn btn-outline-secondary" onClick={precedent}>
                                    <BiArrowBack className="me-2" />
                                    {etape === 0 ? "Retour" : "Précédent"}
                                </button>
                                {etape < 5 ? (
                                    <button className="btn btn-primary" onClick={suivant} disabled={!etapeValide(etape)}>
                                        Continuer
                                        <i className="bi bi-arrow-right ms-2"></i>
                                    </button>
                                ) : (
                                    <button className="btn btn-primary" onClick={() => setConfirmation(true)} disabled={envoi}>
                                        {envoi ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2"></span>
                                                Envoi en cours…
                                            </>
                                        ) : (
                                            <>
                                                <BiCheckCircle className="me-2" />
                                                Créer le dossier                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="card-body p-4">
                            <div className="alert alert-info mb-4">
                                <BiInfoCircle className="me-2" />
                                Subvention de <strong>{montant} Dhs</strong> pour l'achat d'un ordinateur portable, réservée aux enfants âgés de {eligibilite?.ageMin} à {eligibilite?.ageMax} ans.
                            </div>

                            {erreur && <div className="alert alert-danger">{erreur}</div>}

                            {etape === 0 && (
                                <div>
                                    {enfantsEligibles.length === 0 && (
                                        <p className="text-muted">Aucun enfant éligible n'est rattaché à votre dossier.</p>
                                    )}
                                    <div className="row">
                                        {enfantsEligibles.map((e) => (
                                            <div key={e.id} className="col-md-6 mb-3">
                                                <div
                                                    className={`choice-app-item p-3 border rounded position-relative ${enfantId === e.id ? "border-success bg-success bg-opacity-10" : ""
                                                        }`}
                                                    onClick={() => setEnfantId(e.id)}
                                                >
                                                    {enfantId === e.id && (
                                                        <div className="position-absolute top-0 end-0 mt-2 me-2">
                                                            <BiCheckCircle className="text-success" size={24} />
                                                        </div>
                                                    )}
                                                    <h6 className="mb-1 fw-bold">
                                                        {e.prenom} {e.nom}
                                                    </h6>
                                                    <span className="text-muted small">{e.age} ans</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {blocageEnfant && <div className="alert alert-warning mt-2">{blocageEnfant}</div>}
                                </div>
                            )}

                            {etape === 1 && (
                                <div className="row">
                                    <div className="col-md-6">
                                        <label htmlFor="massar" className="form-label fw-semibold">
                                            Code Massar
                                        </label>
                                        <input
                                            id="massar"
                                            type="text"
                                            className={`form-control ${codeMassar && !REGEX_MASSAR.test(codeMassar) ? "is-invalid" : ""}`}
                                            value={codeMassar}
                                            onChange={(ev) => setCodeMassar(ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                                            placeholder="Ex. R123456789"
                                            maxLength={10}
                                        />
                                        <div className="invalid-feedback">Une lettre suivie de 9 chiffres (ex. R123456789).</div>
                                    </div>
                                </div>
                            )}

                            {etape === 2 && (
                                <div className="row g-4">
                                    <div >
                                        <ChampFichier
                                            id="facture"
                                            libelle="Facture d'achat"
                                            fichier={facture}
                                            onChange={setFacture}
                                            onErreur={setErreur}
                                        />
                                    </div>
                                </div>
                            )}

                            {etape === 3 && (
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label htmlFor="email" className="form-label fw-semibold">
                                            E-mail
                                        </label>
                                        <input
                                            id="email"
                                            type="email"
                                            className="form-control"
                                            value={coordonnees.email}
                                            onChange={(ev) => setCoordonnees({ ...coordonnees, email: ev.target.value })}
                                            disabled
                                        />
                                    </div>
                                    <div className="col-md-6">
                                        <label htmlFor="tel" className="form-label fw-semibold">
                                            Téléphone
                                        </label>
                                        <input
                                            id="tel"
                                            type="text"
                                            className="form-control"
                                            value={coordonnees.telephone}
                                            onChange={(ev) => setCoordonnees({ ...coordonnees, telephone: ev.target.value })}
                                            disabled
                                        />
                                    </div>
                                    <div className="col-12">
                                        <label htmlFor="adresse" className="form-label fw-semibold">
                                            Adresse
                                        </label>
                                        <textarea
                                            id="adresse"
                                            rows={3}
                                            className="form-control"
                                            value={coordonnees.adresse}
                                            onChange={(ev) => setCoordonnees({ ...coordonnees, adresse: ev.target.value })}
                                            disabled
                                        />
                                    </div>
                                </div>
                            )}

                            {etape === 4 &&
                                (eligibilite?.rib ? (
                                    <div className="service-card p-4 border rounded-3 bg-white">
                                        <p className="fw-bold fs-5 mb-3">{eligibilite.rib}</p>
                                        <div className="form-check">
                                            <input
                                                className="form-check-input"
                                                type="checkbox"
                                                id="ribConfirme"
                                                checked={ribConfirme}
                                                onChange={(ev) => setRibConfirme(ev.target.checked)}
                                                style={{ width: "20px", height: "20px" }}
                                            />
                                            <label className="form-check-label ms-2" htmlFor="ribConfirme">
                                                Je confirme que la subvention doit être versée sur ce RIB.
                                            </label>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="alert alert-warning">
                                        Aucun RIB n'est enregistré. Mettez à jour votre dossier avant de déposer la
                                        demande.
                                    </div>
                                ))}

                            {etape === 5 && (
                                <Recapitulatif
                                    facture={facture}
                                    // attestation={attestation}
                                    enfant={enfant}
                                    codeMassar={codeMassar}
                                    montant={montant}
                                    rib={rib}
                                    coordonnees={coordonnees}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
// Ouvre le fichier choisi dans un nouvel onglet (PDF, JPG, PNG)
const visualiserFichier = (fichier: File) => {
    const url = URL.createObjectURL(fichier);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const ChampFichier: React.FC<{
    id: string;
    libelle: string;
    fichier: File | null;
    onChange: (f: File | null) => void;
    onErreur: (message: string | null) => void;
}> = ({ id, libelle, fichier, onChange, onErreur }) => (
    <div className="mb-3">
        <label className="form-label fw-semibold d-block">{libelle}</label>
        {!fichier ? (
            <label
                htmlFor={id}
                className="upload-dropzone d-flex flex-column align-items-center justify-content-center p-5 border rounded-3 text-center"
                style={{ borderStyle: "dashed", cursor: "pointer" }}
            >
                <BiUpload size={32} className="mb-2 text-vert" />
                <span className="fw-semibold">Cliquez pour sélectionner un fichier</span>
                <span className="text-muted small mt-1">PDF — {TAILLE_MAX} Mo max</span>
                <input
                    id={id}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    hidden
                    onChange={(ev) => {
                        const f = ev.target.files?.[0] ?? null;
                        if (!f) return onChange(null);
                        const probleme = verifierFichier(f);
                        if (probleme) {
                            onErreur(`${libelle} : ${probleme}`);
                            ev.target.value = "";
                            return onChange(null);
                        }
                        onErreur(null);
                        onChange(f);
                    }}
                />
            </label>
        ) : (
            <div className="selected-choice-item d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                    {fichier.type === "application/pdf" ? <BiFile size={22} /> : <BiImage size={22} />}
                    <div>
                        <p className="fw-semibold mb-0">{fichier.name}</p>
                        <span className="text-muted small">{(fichier.size / (1024 * 1024)).toFixed(2)} Mo</span>
                    </div>
                </div>
                <div className="d-flex gap-2">
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => visualiserFichier(fichier)}
                    >
                        <i className="bi bi-eye me-1"></i>
                        Visualiser
                    </button>
                    <button
                        type="button"
                        className="fz-btn-icon fz-btn-danger"
                        onClick={() => onChange(null)}
                        aria-label="Supprimer le fichier"
                    >
                        <BiX />
                    </button>
                </div>
            </div>
        )}
    </div>
);
const Recapitulatif: React.FC<{
    enfant: Enfant | null;
    codeMassar: string;
    montant: number;
    rib: string;
    coordonnees: Coordonnees;
    facture: File | null;
    // attestation: File | null;
}> = ({ enfant, codeMassar, montant, rib, coordonnees, facture /*, attestation */ }) => (
    <div className="row g-4 mb-4">
        <div className="col-md-6 d-flex">
            <div className="recap-card flex-fill">
                <h6 className="fw-semibold mb-3">
                    <BiUser className="me-2" />
                    Enfant
                </h6>
                <p className="fw-bold mb-1">{enfant ? `${enfant.prenom} ${enfant.nom}` : "—"}</p>
                <p className="text-muted small mb-0">
                    {enfant ? `${enfant.age} ans` : ""} {codeMassar && `— Massar : ${codeMassar}`}
                </p>
            </div>
        </div>
        <div className="col-md-6 d-flex">
            <div className="recap-card recap-total flex-fill">
                <div className="d-flex justify-content-between align-items-center flex-column h-100">
                    <div className="text-center w-100">
                        <h5 className="mb-2 fw-bold">Montant de la subvention</h5>
                        <h3 className="text-success fw-bold mb-2">{montant} Dhs</h3>
                    </div>
                </div>
            </div>
        </div>
        <div className="col-md-6 d-flex">
            <div className="recap-card flex-fill">
                <h6 className="fw-semibold mb-3">
                    <BiCreditCard className="me-2" />
                    RIB
                </h6>
                <p className="fw-bold mb-0">{rib || "—"}</p>
            </div>
        </div>
        <div className="col-md-6 d-flex">
            <div className="recap-card flex-fill">
                <h6 className="fw-semibold mb-3">
                    <BiPhone className="me-2" />
                    Coordonnées
                </h6>
                <p className="fw-bold mb-1">{coordonnees.email}</p>
                <p className="fw-bold mb-0">{coordonnees.telephone}</p>
            </div>
        </div>
        <div className="col-12 d-flex">
            <div className="recap-card flex-fill">
                <h6 className="fw-semibold mb-3">
                    <BiFile className="me-2" />
                    Documents téléchargés
                </h6>
                {[
                    { libelle: "Facture d'achat", fichier: facture },
                    // { libelle: "Attestation de scolarité", fichier: attestation },
                ].map(({ libelle, fichier }) => (
                    <div key={libelle} className="d-flex justify-content-between align-items-center mb-2">
                        <div>
                            <span className="text-muted small d-block">{libelle}</span>
                            <span className="fw-semibold">{fichier ? fichier.name : "—"}</span>
                        </div>
                        {fichier && (
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => visualiserFichier(fichier)}
                            >
                                <i className="bi bi-eye me-1"></i>
                                Visualiser
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const Rescan: React.FC<{ demandeId: number; onClose: () => void }> = ({ demandeId, onClose }) => {
    const [facture, setFacture] = useState<File | null>(null);
    const [attestation, setAttestation] = useState<File | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [envoi, setEnvoi] = useState(false);

    const envoyer = async () => {
        if (!facture) return;
        setEnvoi(true);
        try {
            await rescanner(demandeId, {
                facture: facture ?? undefined
                // attestationScolarite: attestation ?? undefined,
            });
            setMessage("Nouveaux documents transmis.");
            setFacture(null);
            // setAttestation(null);
        } catch {
            setMessage("L'envoi a échoué. Réessayez.");
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <div
            className="modal show d-block"
            style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="modal-dialog modal-dialog-centered">
                <div className="modal-content">
                    <div className="modal-header text-white" style={{ backgroundColor: "#009bb4" }}>
                        <h5 className="modal-title">
                            <BiFile className="me-2" />
                            Rescanner un document
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                    </div>
                    <div className="modal-body">
                        <ChampFichier
                            id="rescan-facture"
                            libelle="Facture d'achat"
                            fichier={facture}
                            onChange={setFacture}
                            onErreur={setMessage}
                        />
                        {/* <ChampFichier
                            id="rescan-attestation"
                            libelle="Attestation de scolarité"
                            fichier={attestation}
                            onChange={setAttestation}
                            onErreur={setMessage}
                        /> */}
                        {message && <small className="text-muted d-block">{message}</small>}
                    </div>
                    <div className="modal-footer">
                        <button className="btn btn-outline-secondary" onClick={onClose}>
                            Fermer
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={envoyer}
                            disabled={envoi || (!facture)}
                        >
                            {envoi ? "Envoi en cours…" : "Envoyer les documents"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SubventionPcFlow;
