import { Appartement } from "./Appartement";
import { CentreEstivage } from "./CentreEstivage";
import { DossierEstivageEte } from "./DossierEstivageEte";
import { Facture } from "./Facture";
import { Periode } from "./Periode";

// ChoixEstivageEte
export interface ChoixEstivageEte   {
    id?: number;
    dossierEstivageEte?: DossierEstivageEte;
    numeroDossier?: string;
    centre?: CentreEstivage;
    facture?:Facture;
    numeroPriorite?: number;
    annee?: number;
    dateCreation?: string;
    statut?: 'EN_ATTENTE' | 'ATTRIBUE' | 'REFUSE' | 'EN_COURS';
    typeChoix?: 'facture' | 'fondation' | 'location';
    periode?: Periode;
  }