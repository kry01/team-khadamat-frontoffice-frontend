// pages/PaiementReturn.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import ReservationApi from '../api/ReservationApi';

const PaiementReturn: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [processing, setProcessing] = useState(true);
    
    useEffect(() => {
        const traiterRetourPaiement = async () => {
            const params = new URLSearchParams(location.search);
            const status = params.get('status');
            const reservationId = params.get('reservationId');
            const cmiResponse = params.get('responseCode');
            
            if (!reservationId) {
                navigate('/estivage');
                return;
            }
            
            try {
                if (status === 'success' && cmiResponse === '00') {
                    // Paiement réussi
                    await ReservationApi.marquerPayee(parseInt(reservationId));
                    navigate('/success', { 
                        state: { reservationId: parseInt(reservationId) }
                    });
                } else {
                    // Paiement échoué
                    navigate('/fail', { 
                        state: { reservationId: parseInt(reservationId) }
                    });
                }
            } catch (error) {
                console.error('Erreur traitement retour paiement:', error);
                navigate('/fail');
            } finally {
                setProcessing(false);
            }
        };
        
        traiterRetourPaiement();
    }, [location, navigate]);
    
    return (
        <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Traitement en cours...</span>
            </div>
            <p className="mt-3">Vérification de votre paiement...</p>
        </div>
    );
};

export default PaiementReturn;