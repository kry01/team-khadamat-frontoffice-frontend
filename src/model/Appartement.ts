import { CentreEstivage } from "./CentreEstivage";

  // Appartement
  export interface Appartement   {
    code?: string;
    id?: number;
    centreEstivage?: CentreEstivage;
    numeroAppartement?: string;
    description?: string;
    disponible?: boolean;
    prixHauteSaison?: number;
    prix2?: number;
    nbPlaces?: number;
    // images?: string[]; // À ajouter si nécessaire
  }