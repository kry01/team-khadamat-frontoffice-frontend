import apiClient from "./api";

export interface Vacance {
    id: number;
    libelle: string;
    dateDebut: string;
    dateFin: string;
}

const VacanceApi = {
    getVacances: () => apiClient.get<Vacance[]>('/vacances'),
};

export default VacanceApi;