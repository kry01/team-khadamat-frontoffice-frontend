import apiClient from "./api";

export const DossierEstivageEteApi = {
    getDossierEstivageEteById: (id: string | number) => apiClient.get(`/dossiers-estivage-ete/${id}`),
    getByAdherentId: (matricule: string | number) => apiClient.get(`/dossiers-estivage-ete/adherent/${matricule}`),
    getStatsByAdherent: (adherentId: number) => {
        return apiClient.get(`/dossiers-estivage-ete/adherent/${adherentId}/stats`);
    },
    createDossierComplet(data: any) {
        return apiClient.post("/dossiers-estivage-ete/dossier-complet", data);
    },
    soumettreScanDocuments: (dossierId: number | string, formData: FormData) => {
        return apiClient.post(`/dossiers-estivage-ete/${dossierId}/scan-documents`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    },
    headers: { 'Content-Type': 'multipart/form-data' },

    getFacturesScan: (dossierId: number | string) => {
        return apiClient.get(`/dossiers-estivage-ete/${dossierId}/factures-scan-list`);
    },
    telechargerScanDocument: (dossierId: number) => {
        return apiClient.get(`/dossiers-estivage-ete/${dossierId}/scan-document`, {
            responseType: 'blob'
        });
    },
};

export default DossierEstivageEteApi;
