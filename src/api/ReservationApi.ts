import { ReservationDTO } from "../model/ReservationDTO";
import apiClient from "./api";



export const ReservationApi = {
    
    getReservationById: (id: number) => apiClient.get(`/reservations/${id}`),
    
    createReservation: (data: ReservationDTO) => apiClient.post("/reservations", data),
    

    getReservationsByDossier: (dossierId: number) => 
        apiClient.get(`/reservations/dossier/${dossierId}`),

    
    // Vérifier la disponibilité d'un appartement pour une période
    checkDisponibilite: (appartementId: number, periodeId: number) => 
        apiClient.get(`/reservations/disponibilite?appartementId=${appartementId}&periodeId=${periodeId}`),

    // Récupérer toutes les réservations PAYEES pour un centre
    // getReservationsPayeesByCentre: (centreId: number) => 
    //     apiClient.get(`/reservations/centre/${centreId}/payees`),
};

export default ReservationApi;