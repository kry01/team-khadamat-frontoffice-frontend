import { EstivagePrestation } from "./EstivagePrestation";

// model/DossierEstivageHorsEte.ts
export interface DossierEstivageHorsEte {
    id?: number;
    numeroDossier?: string;
    matricule: number;
    nomPrenom?: string;
    nom?: string;
    prenom?: string;
    dateCreation?: Date;
    annee?: number;
    dernierStatut?: string;
    motif?: string;
    adherentId?: string;
    actifRetraite?: string;
    telephone?: string;
    email?: string;
    estivagePrestation?: EstivagePrestation;
    // Données de réservation
    centreId?: number;
    appartementId?: number;
    dateEntree?: Date;
    dateDepart?: Date;
    nbPersonnes?: number;
    serviceNettoyage?: boolean;
    montantTotal?: number;
}
