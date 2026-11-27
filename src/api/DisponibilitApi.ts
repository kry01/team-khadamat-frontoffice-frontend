import apiClient from "./api";

export const DisponibiliteApi = {
  getAllDisponibilites: () => apiClient.get("/disponibilite-appartements"),
  getDisponibiliteById: (id: string | number) => apiClient.get(`/disponibilite-appartements/${id}`),
  createDisponibilite: (data: any) => apiClient.post("/disponibilite-appartements", data),
  getDisponibiliteByCentre: (centreId: string | number) => apiClient.get(`/disponibilite-appartements/centre/${centreId}`),

};

export default DisponibiliteApi;
