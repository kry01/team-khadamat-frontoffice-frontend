import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

import "../css/subventionpc.css";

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
const TAILLE_MAX = 5 * 1024 * 1024; // 5 Mo
const TYPES_ACCEPTES = ["application/pdf", "image/jpeg", "image/png"];

const ETAPES = [
    "Enfant",
    "Code Massar",
    "Documents",
    "Coordonnées",
    "RIB",
    "Récapitulatif",
] as const;

type Etape = 0 | 1 | 2 | 3 | 4 | 5;

function verifierFichier(fichier: File): string | null {
    if (!TYPES_ACCEPTES.includes(fichier.type)) {
        return "Formats acceptés : PDF, JPG ou PNG.";
    }
    if (fichier.size > TAILLE_MAX) {
        return "Le fichier dépasse 5 Mo.";
    }
    return null;
}

const SubventionPc: React.FC = () => {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const matricule = user?.matricule || state?.matricule;

    // Retour à l'espace personnel, qui liste les prestations
    const retourPrestations = () => navigate("/espace-personnel", { state: { matricule } });

    // Tableau des demandes déjà envoyées (commentaire 8)
    const suivreMesDemandes = () => navigate("/mes-demandes", { state: { matricule } });

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [eligibilite, setEligibilite] = useState<Eligibilite | null>(null);

    const [etape, setEtape] = useState<Etape>(0);
    const [enfantId, setEnfantId] = useState<number | null>(null);
    const [codeMassar, setCodeMassar] = useState("");
    const [facture, setFacture] = useState<File | null>(null);
    const [attestation, setAttestation] = useState<File | null>(null);
    const [coordonnees, setCoordonnees] = useState<Coordonnees>({ email: "", telephone: "", adresse: "" });
    const [ribConfirme, setRibConfirme] = useState(false);
    const [envoi, setEnvoi] = useState(false);
    const [demande, setDemande] = useState<DemandeCreee | null>(null);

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
                    return codeMassar.trim().length >= 8;
                case 2:
                    return facture !== null && attestation !== null;
                case 3:
                    return (
                        /^\S+@\S+\.\S+$/.test(coordonnees.email) &&
                        coordonnees.telephone.trim().length >= 9 &&
                        coordonnees.adresse.trim().length > 0
                    );
                case 4:
                    return Boolean(eligibilite?.rib) && ribConfirme;
                default:
                    return true;
            }
        },
        [enfant, blocageEnfant, codeMassar, facture, attestation, coordonnees, eligibilite, ribConfirme]
    );

    const suivant = async () => {
        if (!etapeValide(etape)) return;
        setErreur(null);
        setEtape((e) => (e + 1) as Etape);
    };

    const precedent = () => {
        setErreur(null);
        setEtape((e) => (e === 0 ? 0 : ((e - 1) as Etape)));
    };

    const soumettre = async () => {
        if (!matricule || !enfant || !facture || !attestation) return;
        setEnvoi(true);
        setErreur(null);
        try {
            const creee = await creerDemande({
                matricule,
                enfantId: enfant.id,
                codeMassar: codeMassar.trim(),
                coordonnees,
                facture,
                // attestationScolarite: attestation,
            });
            setDemande(creee);
        } catch {
            setErreur("La création de la demande a échoué. Réessayez dans quelques instants.");
        } finally {
            setEnvoi(false);
        }
    };

    if (chargement) {
        return <p className="sp-info">Vérification de votre éligibilité…</p>;
    }

    if (erreur && !eligibilite) {
        return <p className="sp-erreur">{erreur}</p>;
    }

    if (eligibilite && !eligibilite.eligible) {
        return (
            <section className="sp">
                <h1>Subvention achat PC 2026</h1>
                <div className="sp-erreur">
                    <p>Vous ne remplissez pas les conditions pour déposer cette demande :</p>
                    <ul>
                        {eligibilite.motifs.map((motif) => (
                            <li key={motif}>{motif}</li>
                        ))}
                    </ul>
                </div>
                <div className="sp-actions">
                    <button type="button" onClick={retourPrestations}>
                        Retour aux prestations
                    </button>
                    <button type="button" onClick={suivreMesDemandes}>
                        Suivre mes demandes
                    </button>
                </div>
            </section>
        );
    }

    // Écran final : demande créée, rescan possible.
    if (demande) {
        return (
            <section className="sp">
                <h1>Demande enregistrée</h1>
                <p className="sp-succes">
                    Votre demande porte le numéro <strong>{demande.numeroDossier}</strong>. Statut : {demande.statut}.
                </p>
                <Recapitulatif
                    enfant={enfant}
                    codeMassar={codeMassar}
                    montant={eligibilite?.montant ?? MONTANT_DEFAUT}
                    rib={eligibilite?.rib ?? ""}
                    coordonnees={coordonnees}
                />
                <Rescan demandeId={demande.id} />
                <div className="sp-actions">
                    <button type="button" onClick={retourPrestations}>
                        Retour à mon espace
                    </button>
                    <button type="button" onClick={suivreMesDemandes}>
                        Suivre mes demandes
                    </button>
                </div>
            </section>
        );
    }

    const enfantsEligibles = eligibilite?.enfants ?? [];

    return (
        <section className="sp">
            <h1>Subvention achat PC 2026</h1>
            <p className="sp-intro">
                Subvention de {eligibilite?.montant} Dhs pour l'achat d'un ordinateur portable, réservée aux enfants âgés de {eligibilite?.ageMin} à {eligibilite?.ageMax} ans.
            </p>

            {/* Seulement avant de commencer, pour ne pas perdre une saisie en cours */}
            {etape === 0 && (
                <button type="button" onClick={suivreMesDemandes}>
                    Voir mes demandes déjà envoyées
                </button>
            )}

            <ol className="sp-etapes">
                {ETAPES.map((libelle, index) => (
                    <li key={libelle} className={index === etape ? "actif" : index < etape ? "fait" : ""}>
                        {libelle}
                    </li>
                ))}
            </ol>

            {erreur && <p className="sp-erreur">{erreur}</p>}

            {etape === 0 && (
                <fieldset className="sp-bloc">
                    <legend>Choisissez l'enfant concerné</legend>
                    {enfantsEligibles.length === 0 && <p>Aucun enfant éligible n'est rattaché à votre dossier.</p>}
                    {enfantsEligibles.map((e) => (
                        <label key={e.id} className="sp-choix">
                            <input
                                type="radio"
                                name="enfant"
                                value={e.id}
                                checked={enfantId === e.id}
                                onChange={() => setEnfantId(e.id)}
                            />
                            <span>
                                {e.prenom} {e.nom} — {e.age} ans
                            </span>
                        </label>
                    ))}
                    {blocageEnfant && <p className="sp-erreur">{blocageEnfant}</p>}
                </fieldset>
            )}

            {etape === 1 && (
                <fieldset className="sp-bloc">
                    <legend>Code Massar de l'enfant</legend>
                    <label htmlFor="massar">Code Massar</label>
                    <input
                        id="massar"
                        type="text"
                        value={codeMassar}
                        onChange={(ev) => setCodeMassar(ev.target.value.toUpperCase())}
                        placeholder="Ex. R123456789"
                        maxLength={20}
                    />
                </fieldset>
            )}

            {etape === 2 && (
                <fieldset className="sp-bloc">
                    <legend>Pièces justificatives</legend>
                    <ChampFichier
                        id="facture"
                        libelle="Facture d'achat"
                        fichier={facture}
                        onChange={setFacture}
                        onErreur={setErreur}
                    />
                    {/* <ChampFichier
                        id="attestation"
                        libelle="Attestation de scolarité"
                        fichier={attestation}
                        onChange={setAttestation}
                        onErreur={setErreur}
                    /> */}
                    <p className="sp-aide">PDF, JPG ou PNG — 5 Mo maximum par fichier.</p>
                </fieldset>
            )}

            {etape === 3 && (
                <fieldset className="sp-bloc">
                    <legend>Vérifiez vos coordonnées</legend>
                    <label htmlFor="email">E-mail</label>
                    <input
                        id="email"
                        type="email"
                        value={coordonnees.email}
                        onChange={(ev) => setCoordonnees({ ...coordonnees, email: ev.target.value })}
                    />
                    <label htmlFor="tel">Téléphone</label>
                    <input
                        id="tel"
                        type="tel"
                        value={coordonnees.telephone}
                        onChange={(ev) => setCoordonnees({ ...coordonnees, telephone: ev.target.value })}
                    />
                    <label htmlFor="adresse">Adresse</label>
                    <textarea
                        id="adresse"
                        rows={3}
                        value={coordonnees.adresse}
                        onChange={(ev) => setCoordonnees({ ...coordonnees, adresse: ev.target.value })}
                    />
                </fieldset>
            )}

            {etape === 4 && (
                <fieldset className="sp-bloc">
                    <legend>Compte bancaire de versement</legend>
                    {eligibilite?.rib ? (
                        <>
                            <p className="sp-rib">{eligibilite.rib}</p>
                            <label className="sp-choix">
                                <input
                                    type="checkbox"
                                    checked={ribConfirme}
                                    onChange={(ev) => setRibConfirme(ev.target.checked)}
                                />
                                <span>Je confirme que la subvention doit être versée sur ce RIB.</span>
                            </label>
                        </>
                    ) : (
                        <p className="sp-erreur">
                            Aucun RIB n'est enregistré. Mettez à jour votre dossier avant de déposer la demande.
                        </p>
                    )}
                </fieldset>
            )}

            {etape === 5 && (
                <Recapitulatif
                    enfant={enfant}
                    codeMassar={codeMassar}
                    montant={eligibilite?.montant ?? MONTANT_DEFAUT}
                    rib={eligibilite?.rib ?? ""}
                    coordonnees={coordonnees}
                />
            )}

            <div className="sp-actions">
                <button type="button" onClick={etape === 0 ? retourPrestations : precedent}>
                    Retour
                </button>
                {etape < 5 ? (
                    <button type="button" onClick={suivant} disabled={!etapeValide(etape)}>
                        Suivant
                    </button>
                ) : (
                    <button type="button" onClick={soumettre} disabled={envoi}>
                        {envoi ? "Envoi en cours…" : "Déposer la demande"}
                    </button>
                )}
            </div>
        </section>
    );
};

const ChampFichier: React.FC<{
    id: string;
    libelle: string;
    fichier: File | null;
    onChange: (f: File | null) => void;
    onErreur: (message: string | null) => void;
}> = ({ id, libelle, fichier, onChange, onErreur }) => (
    <div className="sp-fichier">
        <label htmlFor={id}>{libelle}</label>
        <input
            id={id}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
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
        {fichier && <span className="sp-aide">{fichier.name}</span>}
    </div>
);

const Recapitulatif: React.FC<{
    enfant: Enfant | null;
    codeMassar: string;
    montant: number;
    rib: string;
    coordonnees: Coordonnees;
}> = ({ enfant, codeMassar, montant, rib, coordonnees }) => (
    <dl className="sp-recap">
        <dt>Enfant</dt>
        <dd>{enfant ? `${enfant.prenom} ${enfant.nom} (${enfant.age} ans)` : "—"}</dd>
        <dt>Code Massar</dt>
        <dd>{codeMassar || "—"}</dd>
        <dt>Montant de la subvention</dt>
        <dd>{montant} Dhs</dd>
        <dt>RIB</dt>
        <dd>{rib || "—"}</dd>
        <dt>E-mail</dt>
        <dd>{coordonnees.email}</dd>
        <dt>Téléphone</dt>
        <dd>{coordonnees.telephone}</dd>
    </dl>
);

const Rescan: React.FC<{ demandeId: number }> = ({ demandeId }) => {
    const [facture, setFacture] = useState<File | null>(null);
    const [attestation, setAttestation] = useState<File | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [envoi, setEnvoi] = useState(false);

    const envoyer = async () => {
        if (!facture && !attestation) return;
        setEnvoi(true);
        try {
            await rescanner(demandeId, {
                facture: facture ?? undefined,
                // attestationScolarite: attestation ?? undefined,
            });
            setMessage("Nouveaux documents transmis.");
            setFacture(null);
            setAttestation(null);
        } catch {
            setMessage("L'envoi a échoué. Réessayez.");
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <details className="sp-bloc">
            <summary>Remplacer un document scanné</summary>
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
            {message && <p className="sp-aide">{message}</p>}
            <button type="button" onClick={envoyer} disabled={envoi || (!facture && !attestation)}>
                {envoi ? "Envoi en cours…" : "Envoyer les documents"}
            </button>
        </details>
    );
};

export default SubventionPc;
