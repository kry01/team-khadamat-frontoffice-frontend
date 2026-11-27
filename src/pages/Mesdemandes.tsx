import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

import "../css/subventionpc.css";
import "../css/mesdemandes.css";

import { DemandeAdherent, getMesDemandes, libelleStatut } from "../api/subventionPcApi";

function formaterDate(valeur?: string): string {
    if (!valeur) return "—";
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleDateString("fr-FR");
}

const MesDemandes: React.FC = () => {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const matricule = user?.matricule || state?.matricule;

    const retourEspace = () => navigate("/espace-personnel", { state: { matricule } });
    const voirDetail = (id: number) => navigate(`/mes-demandes/${id}`, { state: { matricule } });

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [demandes, setDemandes] = useState<DemandeAdherent[]>([]);

    useEffect(() => {
        if (!matricule) {
            // Pas de route /login : la connexion est gérée par ProtectedRoute (App.tsx)
            navigate("/espace-personnel", { replace: true });
            return;
        }
        let annule = false;
        getMesDemandes(matricule)
            .then((data) => {
                if (annule) return;
                // Les plus récentes en premier
                setDemandes([...data].sort((a, b) => (b.dateCreation ?? "").localeCompare(a.dateCreation ?? "")));
            })
            .catch(() => !annule && setErreur("Impossible de charger vos demandes pour le moment."))
            .finally(() => !annule && setChargement(false));
        return () => {
            annule = true;
        };
    }, [matricule, navigate]);

    if (chargement) {
        return <p className="sp-info">Chargement de vos demandes…</p>;
    }

    return (
        <section className="sp">
            <h1>Mes demandes de subvention PC</h1>

            {erreur && <p className="sp-erreur">{erreur}</p>}

            {!erreur && demandes.length === 0 && (
                <p className="sp-intro">Vous n'avez encore déposé aucune demande.</p>
            )}

            {demandes.length > 0 && (
                <div className="sp-table-conteneur">
                    <table className="sp-table">
                        <thead>
                        <tr>
                            <th>N° de dossier</th>
                            <th>Date de dépôt</th>
                            <th>Enfant</th>
                            <th>Montant</th>
                            <th>Statut</th>
                            <th>Détail</th>
                        </tr>
                        </thead>
                        <tbody>
                        {demandes.map((d) => (
                            <tr key={d.id}>
                                <td>{d.numeroDossier}</td>
                                <td>{formaterDate(d.dateCreation)}</td>
                                <td>{`${d.prenomEnfant ?? ""} ${d.nomEnfant ?? ""}`.trim() || "—"}</td>
                                <td>{d.montant != null ? `${d.montant} Dhs` : "—"}</td>
                                <td>
                                    <span className="sp-statut">{libelleStatut(d.dernierStatut)}</span>
                                </td>
                                <td>
                                    <button type="button" onClick={() => voirDetail(d.id)}>
                                        Voir le détail
                                    </button>
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="sp-actions">
                <button type="button" onClick={retourEspace}>
                    Retour à mon espace
                </button>
            </div>
        </section>
    );
};

export default MesDemandes;
