export interface Phase {
  id: number;
  code: string;
  nom: string;
  active: boolean;
  statut: 'EN_ATTENTE' | 'EN_COURS' | 'TERMINEE' | 'BLOQUEE';
  dateDebut: string;
  dateFin: string;
  commentaire?: string;
  prestationId: number;
}
