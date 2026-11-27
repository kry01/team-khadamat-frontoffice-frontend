import apiClient from "./api";

export const phaseApi = {
  getAllphases: () => apiClient.get("/phases"),
  getphaseById: (id: string | number) => apiClient.get(`/phases/${id}`),
  createphase: (data: any) => apiClient.post("/phases", data),
  initialiserPhasesDossier:(id:number)=> apiClient.post(`/phases/dossier/${id}/initialiser`),
    getPhaseActive: (prestationId: number) => 
        apiClient.get(`/phases/active?prestationId=${prestationId}`),
    
    getPhaseByCode: (code: string, prestationId: number) => 
        apiClient.get(`/phases/code/${code}?prestationId=${prestationId}`),
};

export default phaseApi;
