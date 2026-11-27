import React, { useRef } from "react";
import "../css/ImprimerDossier.css"; // Nous allons créer ce fichier CSS

interface ImprimerDossierProps {
  dossierData: {
    numeroDossier: string;
    dateCreation: string;
    adherentNom: string;
    adherentId: string;
    montant: number;
    nombreEcheances?: number;
    periodicite?: string;
    taux?: number;
    pretTitre: string;
    pretDescription: string;
    rib: string;
    banque: string;
    datesEcheances: {
      startDate: string;
      endDate: string;
    };
    mensualite?: number;
    totalARembourser?: number;
    totalInterets?: number;
  };
  onClose?: () => void;
}

const ImprimerDossier: React.FC<ImprimerDossierProps> = ({
  dossierData,
  onClose,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    // Copier les styles
    const styles = Array.from(document.styleSheets)
      .map((styleSheet) => {
        try {
          return Array.from(styleSheet.cssRules)
            .map((rule) => rule.cssText)
            .join("");
        } catch (e) {
          return "";
        }
      })
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Dossier de Prêt - ${dossierData.numeroDossier}</title>
          <style>
            ${styles}
            @media print {
              body { margin: 0; padding: 0; }
              .print-container { margin: 0; }
              .no-print { display: none !important; }
              .page-break { page-break-after: always; }
              .print-only { display: block; }
            }
            @page {
              size: A4;
              margin: 20mm;
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            }
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "Dhs",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="imprimer-modal-overlay">
      <div className="imprimer-modal">
        <div className="imprimer-modal-header">
          <h4 className="mb-0">Imprimer le Dossier</h4>
          <p className="text-muted mb-0">Aperçu avant impression</p>
        </div>

        <div className="imprimer-modal-body">
          <div ref={printRef} className="print-container">
            {/* En-tête de l'impression */}
            <div className="print-header">
              <div className="print-header-logo">
                <div className="logo-placeholder">
                  <img
                    src="/images.jpeg"
                    className="logo-img"
                    alt="FOS Logo"
                  />
                </div>
              </div>
              <div className="print-header-info">
                {/* <h1 className="print-title">DOSSIER DE PRÊT</h1> */}
                <div className="print-subtitle">
                  Fondation des Œuvres Sociales du MEF
                </div>
                <div className="print-date">
                  Émis le: {formatDate(new Date().toISOString())}
                </div>
              </div>
              <div className="print-header-number">
                <div className="dossier-number">
                  N° {dossierData.numeroDossier}
                </div>
                <div className="dossier-status">
                  <span className="badge bg-warning">Envoyé</span>
                </div>
              </div>
            </div>

            {/* Section Informations Générales */}
            <div className="print-section">
              <h3 className="print-section-title">
                <i className="bi bi-person-badge me-2"></i>
                Informations de l'Adhérent
              </h3>
              <div className="row">
                <div className="col-md-6">
                  <table className="print-table">
                    <tbody>
                      <tr>
                        <td className="print-label">Nom complet:</td>
                        <td className="print-value">
                          {dossierData.adherentNom}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="print-section">
                  <h3 className="print-section-title">
                    <i className="bi bi-bank me-2"></i>
                    Informations Bancaires
                  </h3>
                  <div className="print-card">
                    <div className="print-card-body">
                      <div className="row">
                        <div className="col-md-6">
                          <table className="print-table">
                            <tbody>
                              <tr>
                                <td className="print-label">
                                  Titulaire du compte:
                                </td>
                                <td className="print-value">
                                  {dossierData.adherentNom}
                                </td>
                              </tr>
                              <tr>
                                <td className="print-label">RIB:</td>
                                <td className="print-value">
                                  <code>{dossierData.rib}</code>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <div className="col-md-6">
                          <table className="print-table">
                            <tbody>
                              <tr>
                                <td className="print-label">Banque:</td>
                                <td className="print-value">
                                  {dossierData.banque}
                                </td>
                              </tr>
                              <tr>
                                <td className="print-label">
                                  Mode de prélèvement:
                                </td>
                                <td className="print-value">
                                  <span className="badge bg-success">
                                    AUTOMATIQUE
                                  </span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                {/* <div className="col-md-6">
                  <table className="print-table">
                    <tbody>
                      <tr>
                        <td className="print-label">Type de dossier:</td>
                        <td className="print-value">
                          {dossierData.nombreEcheances ? "PRÊT" : "DON"}
                        </td>
                      </tr>
                      <tr>
                        <td className="print-label">Référence:</td>
                        <td className="print-value">
                          {dossierData.numeroDossier}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div> */}
              </div>
            </div>

            {/* Section Détails du Prêt */}
            <div className="print-section">
              <h3 className="print-section-title">
                <i className="bi bi-cash-coin me-2"></i>
                Détails du Prêt
              </h3>
              <div className="row">
                <div className="col-md-6">
                  <table className="print-table">
                    <tbody>
                      <tr>
                        <td className="print-label">Type de prêt:</td>
                        <td className="print-value">{dossierData.pretTitre}</td>
                      </tr>
                      <tr>
                        <td className="print-label">Description:</td>
                        <td className="print-value">
                          {dossierData.pretDescription}
                        </td>
                      </tr>
                      <tr>
                        <td className="print-label">Montant du prêt:</td>
                        <td className="print-value">
                          <strong>{formatCurrency(dossierData.montant)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="col-md-6">
                  <table className="print-table">
                    <tbody>
                      {dossierData.taux !== undefined &&
                        dossierData.taux > 0 && (
                          <tr>
                            <td className="print-label">Taux d'intérêt:</td>
                            <td className="print-value">{dossierData.taux}%</td>
                          </tr>
                        )}
                      {dossierData.nombreEcheances && (
                        <>
                          <tr>
                            <td className="print-label">Nombre d'échéances:</td>
                            <td className="print-value">
                              {dossierData.nombreEcheances}
                            </td>
                          </tr>
                          <tr>
                            <td className="print-label">Périodicité:</td>
                            <td className="print-value">
                              {dossierData.periodicite?.toLowerCase() ||
                                "Bimestrielle"}
                            </td>
                          </tr>
                          {dossierData.mensualite && (
                            <tr>
                              <td className="print-label">
                                Montant par échéance:
                              </td>
                              <td className="print-value">
                                <strong>
                                  {formatCurrency(dossierData.mensualite)}
                                </strong>
                              </td>
                            </tr>
                          )}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Section Calendrier de Remboursement */}
            {dossierData.nombreEcheances && dossierData.datesEcheances && (
              <div className="print-section">
                <h3 className="print-section-title">
                  <i className="bi bi-calendar-check me-2"></i>
                  Calendrier de Remboursement
                </h3>
                <div className="row">
                  <div className="col-md-6">
                    <div className="print-card">
                      <div className="print-card-header">
                        <i className="bi bi-calendar-plus"></i>
                        Date de début
                      </div>
                      <div className="print-card-body">
                        <div className="print-date-large">
                          {dossierData.datesEcheances.startDate}
                        </div>
                        <div className="print-note">Première échéance</div>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="print-card">
                      <div className="print-card-header">
                        <i className="bi bi-calendar-check"></i>
                        Date de fin
                      </div>
                      <div className="print-card-body">
                        <div className="print-date-large">
                          {dossierData.datesEcheances.endDate}
                        </div>
                        <div className="print-note">Dernière échéance</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section Synthèse Financière */}
            {dossierData.totalARembourser && (
              <div className="print-section">
                <h3 className="print-section-title">
                  <i className="bi bi-calculator me-2"></i>
                  Synthèse Financière
                </h3>
                <div className="row">
                  <div className="col-md-4">
                    <div className="print-summary-box">
                      <div className="print-summary-label">Capital</div>
                      <div className="print-summary-value">
                        {formatCurrency(dossierData.montant)}
                      </div>
                    </div>
                  </div>
                  {dossierData.totalInterets &&
                    dossierData.totalInterets > 0 && (
                      <div className="col-md-4">
                        <div className="print-summary-box">
                          <div className="print-summary-label">
                            Total intérêts
                          </div>
                          <div className="print-summary-value text-danger">
                            {formatCurrency(dossierData.totalInterets)}
                          </div>
                        </div>
                      </div>
                    )}
                 { <div className="col-md-4">
                    <div className="print-summary-box bg-primary">
                      <div className="print-summary-label">
                        Total à rembourser
                      </div>
                      <div className="print-summary-value">
                        {formatCurrency(dossierData.totalARembourser)}
                      </div>
                    </div>
                  </div>}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="imprimer-modal-footer no-print">
          <button className="btn btn-outline-secondary" onClick={onClose}>
            <i className="bi bi-x-circle me-2"></i>
            Fermer
          </button>
          <button className="btn btn-primary" onClick={handlePrint}>
            <i className="bi bi-printer me-2"></i>
            Imprimer le dossier
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImprimerDossier;
