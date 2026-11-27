import apiClient from "./api";

export const DossierEstivageHorsEteApi = {
    getByAdherent: (matricule: string | number) => apiClient.get(`/dossiers-estivage-hors-ete/adherent/${matricule}`),
    getDossierEstivageHorsEteById: (id: string | number) => apiClient.get(`/dossiers-estivage-hors-ete/${id}`),
    // createDossierEstivageHorsEte: (data: any) => apiClient.post("/dossiers-estivage-hors-ete/dossier-complet", data),
    createDossierCompletAvecReservation: (data: any) =>
    apiClient.post('/dossiers-estivage-hors-ete/dossier-complet-avec-reservation', data),
}