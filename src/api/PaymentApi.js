// api/PaiementApi.js
import apiClient from "./api";

export const PaiementApi = {
    initierPaiement: (data) =>
        apiClient.post("/paiement/initier", data),

    verifierPaiement: (reference) =>
        apiClient.get(`/paiement/statut/${reference}`),
    validerPaiement:(oid) =>
     apiClient.get(`/paiement/statut/${oid}`),
};

export default PaiementApi;