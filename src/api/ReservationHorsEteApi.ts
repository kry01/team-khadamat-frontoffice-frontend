// api/ReservationHorsEteApi.ts
import apiClient from "./api";

export const ReservationHorsEteApi = {
    // Vérifier la disponibilité
    checkDisponibiliteParDates: (appartementId: number, dateEntree: string, dateDepart: string) =>
        apiClient.get("/reservations-hors-ete/disponibilite", {
            params: { appartementId, dateEntree, dateDepart }
        }),
    
    // Créer une réservation
    createReservationHorsEte: (data: any) => 
        apiClient.post("/reservations-hors-ete", data),
    
    // Récupérer une réservation par ID
    getReservationById: (id: number) => 
        apiClient.get(`/reservations-hors-ete/${id}`),
    
    // Récupérer les réservations d'un dossier
    getReservationsByDossier: (dossierId: number) => 
        apiClient.get(`/reservations-hors-ete/dossier/${dossierId}`),

    
};