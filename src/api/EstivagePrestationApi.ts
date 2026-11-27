import apiClient from "./api";

export const EstivagePrestationApi = {
    getAllEstivagePrestations: () => apiClient.get("/estivage-prestations"), // admin ou test
    getEstivagePrestationById: (id:  number) => apiClient.get(`/estivage-prestations/${id}`),
    getEstivagePrestationByTemplate: (id: string | number) => apiClient.get(`/estivage-prestations/template/${id}`),
    createEstivagePrestation: (data: any) => apiClient.post("/estivage-prestations", data),
    updateEstivagePrestation: (id: string | number, data: any) =>
        apiClient.post(`/estivage-prestations/update/${id}`, data),
};

export default EstivagePrestationApi;
