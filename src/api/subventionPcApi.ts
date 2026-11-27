import apiClient from "./api";

const PRESTATION = "subvention-pc";

/** Axios ne remplace pas le Content-Type par défaut d'apiClient : on le force ici. */
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export interface Enfant {
    id: number;
    nom: string;
    prenom: string;
    dateNaissance: string;
    age: number;
    /** L'enfant a déjà bénéficié de cette prestation */
    dejaBeneficiaire: boolean;
    /** Une demande est déjà en cours pour cet enfant */
    demandeEnCours: boolean;
}

export interface Coordonnees {
    email: string;
    telephone: string;
    adresse: string;
}

export interface Eligibilite {
    eligible: boolean;
    /** Motifs de non-éligibilité à afficher tels quels */
    motifs: string[];
    enfants: Enfant[];
    coordonnees: Coordonnees;
    rib: string | null;
    montant: number;
    ageMin: number | null;
    ageMax: number | null;
    dateDebut?: string | null;
    dateFin?: string | null;
}

export interface DemandeCreee {
    id: number;
    numeroDossier: string;
    statut: string;
}

/** Demande renvoyée par /demandes/adherent/{matricule} et /demandes/{id}. */
export interface DemandeAdherent {
    id: number;
    numeroDossier: string;
    dateCreation?: string;
    dernierStatut?: string;
    motif?: string | null;
    refOv?: string | null;
    montant?: number;
    prenomEnfant?: string;
    nomEnfant?: string;
    dateNaissanceEnfant?: string;
    codeMassar?: string;
    email?: string;
    telephone?: string;
    adresse?: string;
    rib?: string;
    scanFacture?: string | null;
    // scanAttestationScolarite?: string | null;
}

export type TypeDocument = "facture" 
// | "attestation"
;

/** Libellés montrés à l'adhérent : recopier ici ceux de model/DemandeSubventionPc.ts (back-office). */
export const LIBELLES_STATUTS: Record<string, string> = {
    ENVOYE: "Envoyée",
    REJETE_NOUVEAU_SCAN: "Rejetée pour nouveau scan",
    RESCAN: "Envoyée",
    REJETE_METIER: "Rejetée",
    SELECTIONNE: "En cours de traitement",
    VALIDE: "En cours de traitement",
    ENVOI_DAF: "En cours de traitement",
    RETOUR_DAF: "En cours de traitement",
    VISE: "En cours de traitement",
    VIRE: "Virée",
};

export const libelleStatut = (statut?: string): string =>
    statut ? LIBELLES_STATUTS[statut] ?? statut : "—";

export interface CreationDemande {
    matricule: string;
    enfantId: number;
    codeMassar: string;
    coordonnees: Coordonnees;
    facture: File;
    // attestationScolarite: File;
}

function toFormData(payload: CreationDemande): FormData {
    const form = new FormData();
    form.append("matricule", String(payload.matricule));
    form.append("enfantId", String(payload.enfantId));
    form.append("codeMassar", payload.codeMassar);
    form.append("email", payload.coordonnees.email);
    form.append("telephone", payload.coordonnees.telephone);
    form.append("adresse", payload.coordonnees.adresse);
    form.append("facture", payload.facture);
    // form.append("attestationScolarite", payload.attestationScolarite);
    return form;
}

export const SubventionPcApi = {
    /** Contrôles d'éligibilité + données nécessaires au parcours (annexe 1). */
    getEligibilite: (matricule: number | string) =>
        apiClient.get<Eligibilite>(`/${PRESTATION}/eligibilite/${matricule}`),

    /** Création de la demande avec les pièces scannées. */
    creerDemande: (payload: CreationDemande) =>
        apiClient.post<DemandeCreee>(`/${PRESTATION}/demandes`, toFormData(payload), MULTIPART),

    /** Rescan après un rejet "Rejeté pour nouveau scan". */
    rescanner: (demandeId: number, fichiers: { facture?: File}) => {
        const form = new FormData();
        if (fichiers.facture) form.append("facture", fichiers.facture);
        // if (fichiers.attestationScolarite) form.append("attestationScolarite", fichiers.attestationScolarite);
        return apiClient.post(`/${PRESTATION}/demandes/${demandeId}/documents`, form, MULTIPART);
    },

    /** Suivi des demandes de l'adhérent. */
    mesDemandes: (matricule: number | string) =>
        apiClient.get<DemandeAdherent[]>(`/${PRESTATION}/demandes/adherent/${matricule}`),

    /** Détail d'une demande. */
    detail: (demandeId: number | string) =>
        apiClient.get<DemandeAdherent>(`/${PRESTATION}/demandes/${demandeId}`),

    /** Pièce scannée d'une demande, reçue en blob pour l'afficher ou l'ouvrir. */
    /** Pièce scannée d'une demande, reçue en blob pour l'afficher ou l'ouvrir. */
    telechargerDocument: (demandeId: number | string, type: TypeDocument) =>
        apiClient.get<Blob>(`/${PRESTATION}/demandes/${demandeId}/document/${type}`, {
            responseType: "blob",
        }),
};

/* ------------------------------------------------------------------ */
/* Fonctions utilisées par les pages                                   */
/* ------------------------------------------------------------------ */

export const getEligibilite = (matricule: number | string) =>
    SubventionPcApi.getEligibilite(matricule).then((res) => res.data);

export const creerDemande = (payload: CreationDemande) =>
    SubventionPcApi.creerDemande(payload).then((res) => res.data);

export const rescanner = (
    demandeId: number,
    fichiers: { facture?: File }
) => SubventionPcApi.rescanner(demandeId, fichiers).then(() => undefined);

export const getMesDemandes = (matricule: number | string) =>
    SubventionPcApi.mesDemandes(matricule).then((res) => res.data);

export const getDetailDemande = (demandeId: number | string) =>
    SubventionPcApi.detail(demandeId).then((res) => res.data);

/** Avec responseType "blob", le fichier arrive déjà typé d'après le Content-Type de la réponse. */
export const telechargerDocument = (demandeId: number | string, type: TypeDocument) =>
    SubventionPcApi.telechargerDocument(demandeId, type).then((res) => res.data);

export default SubventionPcApi;