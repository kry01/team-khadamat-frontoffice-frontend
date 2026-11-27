import apiClient from "./api";

export const AdherentApi = {
    getMatriculeProjet1: () => apiClient.get("/auth/matricule"), // admin ou test
    getAllAdherents: () => apiClient.get("/adherents"), // admin ou test
    getAdherentById: (id: string | number) => apiClient.get(`/adherents/${id}`),
    createAdherent: (data: any) => apiClient.post("/adherents", data),
    getAdherentByNumPpr: (ppr: number|string) =>
        apiClient.get(`/adherents/ppr/${ppr}`),
     getAdherentByEmail: (email: string) =>
        apiClient.get(`/adherents/email/${email}`),
     checkImpayes: (matricule: number|string) =>
        apiClient.get(`/adherents/impayes/${matricule}`),

};

export default AdherentApi;
