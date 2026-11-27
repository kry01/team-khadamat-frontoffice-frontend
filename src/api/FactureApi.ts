import apiClient from "./api";

export const FactureApi = {
  getAllFactures: () => apiClient.get("/factures"),
  getFactureById: (id: string | number) => apiClient.get(`/factures/${id}`),
  createFacture: (data: any) => apiClient.post("/factures", data),
  getDisponibles: () => apiClient.get(`/factures/disponibles`),
};

export default FactureApi;
