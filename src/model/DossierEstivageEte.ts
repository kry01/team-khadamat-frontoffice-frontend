import { ChoixEstivageEte } from "./ChoixEstivageEte";
import { EstivagePrestation } from "./EstivagePrestation";
import { HistoriqueDossierEstivage } from "./HistoriqueDossierEstivageEte";


// DossierEstivageEte
export interface DossierEstivageEte {
  adresse: string;
  email: string;
  id?: number;
  numeroDossier?: string;
  matricule?: number;
  dateCreation?: Date;
  annee?: number;
  dernierStatut?: string;
  dateValidation?: string;
  adherentId?: string;
  nbEnfants?: number;
  anciennete?: number;
  dateRef?: string;
  score?: number;
  dateNaissance?: string;
  telephone?: string;
  age?: number;
  dateRecrutement?: string;
  nbBenefice?: number;
  anneeDernierBenefice?: number;
  choix?: ChoixEstivageEte[];
  estivagePrestation?: EstivagePrestation;
  motif?: string;
  historique?: HistoriqueDossierEstivage[];
  actifRetraite?: string;
  nomPrenom?: string;
  scanFacturesDocument?: string;
  montantVire?:number;
}
