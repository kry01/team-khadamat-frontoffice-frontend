import React, { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import "../css/PrintDossierDetails.css";
import { Dossier } from "../model/Dossier";

const PrintDossierDetails = ({ dossier }: { dossier: Dossier }) => {
  const componentRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    // contentRef: componentRef,
    // documentTitle: `Dossier_${dossier?.numeroDossier || "Sans_numero"}`,
    // onAfterPrint: () => console.log("Impression terminée"),
    // pageStyle: `
    //   @page {
    //     size: A4;
    //     margin: 20mm;
    //   }
    //   @media print {
    //     body {
    //       -webkit-print-color-adjust: exact;
    //       print-color-adjust: exact;
    //     }
    //   }
    // `,
  });

  const formatCurrency = (amount: any) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "Dhs",
      minimumFractionDigits: 2,
    }).format(amount || 0);
  };

  const formatDate = (dateString: any) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const getStatusColor = (status: any) => {
    switch (status) {
      case "Envoyé":
        return "#ffc107";
      case "Viré":
      case "Approuvé":
        return "#198754";
      case "Rejeté":
      case "Annulé":
        return "#dc3545";
      default:
        return "#6c757d";
    }
  };

  if (!dossier) return null;

  return (
    <div className="print-container">
      {/* Bouton d'impression */}
      <div className="d-flex justify-content-end mb-3">
        <button
          onClick={handlePrint}
          className="btn btn-primary d-flex align-items-center gap-1"
        >
          <i className="bi bi-printer"></i>
          Imprimer les détails
        </button>
      </div>

      {/* Contenu à imprimer */}
      <div style={{ display: "none" }}>
        <div ref={componentRef} className="print-content">
          {/* En-tête */}
          <div className="header-table">
            <table
              className="header-info"
              style={{ width: "100%", marginBottom: "15px" }}
            >
              <tbody>
                <tr>
                  <td style={{ width: "50%", verticalAlign: "top" }}>
                    <div className="logo-section">
                    <img
                    src="/images.jpeg"
                    className="logo-img"
                    alt="FOS Logo"
                  /></div>
                    <div
                      style={{
                        fontSize: "14pt",
                        fontWeight: "bold",
                        color: "#2c3e50",
                      }}
                    >
                      La Fondation des Œuvres Sociales du Personnel du MEF
                    </div>
                    {/* <div
                      style={{
                        fontSize: "9pt",
                        color: "#666",
                        marginTop: "2px",
                      }}
                    >
                      123 Rue de la Solidarité, 10000 Casablanca
                    </div> */}
                    {/* <div style={{ fontSize: "9pt", color: "#666" }}>
                      Tél: 0522 123 456 | Email: contact@association.ma
                    </div> */}
                  </td>
                  <td
                    style={{
                      width: "50%",
                      verticalAlign: "top",
                      textAlign: "right",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "16pt",
                        fontWeight: "bold",
                        color: "#2c3e50",
                      }}
                    >
                      DÉTAILS DU DOSSIER
                    </div>
                    <div
                      style={{
                        fontSize: "9pt",
                        color: "#666",
                        marginTop: "5px",
                      }}
                    >
                      Émis le: {formatDate(new Date())}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tableau 1: Informations de l'adhérent */}
          <table
            className="info-table"
            style={{ width: "100%", marginBottom: "20px" }}
          >
            <thead>
              <tr>
                <th
                  colSpan={2}
                  style={{
                    textAlign: "left",
                    fontSize: "12pt",
                    padding: "8px",
                    backgroundColor: "#f8f9fa",
                  }}
                >
                  INFORMATIONS DE L'ADHÉRENT
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  style={{
                    width: "30%",
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Nom complet:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  {dossier.adherentNom || "Non renseigné"}
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  ID Adhérent:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  {dossier.adherentId || "Non renseigné"}
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Date de la demande:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  {formatDate(dossier.date)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Tableau 2: Informations du dossier */}
          <table
            className="info-table"
            style={{ width: "100%", marginBottom: "20px" }}
          >
            <thead>
              <tr>
                <th
                  colSpan={2}
                  style={{
                    textAlign: "left",
                    fontSize: "12pt",
                    padding: "8px",
                    backgroundColor: "#f8f9fa",
                  }}
                >
                  INFORMATIONS DU DOSSIER
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  style={{
                    width: "30%",
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Numéro de dossier:
                </td>
                <td
                  style={{
                    padding: "6px",
                    fontSize: "9pt",
                    fontWeight: "bold",
                    color: "#2980b9",
                  }}
                >
                  {dossier.numeroDossier}
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Statut:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "2px 8px",
                      borderRadius: "12px",
                      backgroundColor:
                        dossier.statut === "Envoyé"
                          ? "#ffc107"
                          : dossier.statut === "Viré" ||
                            dossier.statut === "Approuvé"
                          ? "#198754"
                          : dossier.statut === "Rejeté" ||
                            dossier.statut === "Annulé"
                          ? "#dc3545"
                          : "#6c757d",
                      color: "white",
                      fontWeight: "bold",
                      fontSize: "8pt",
                    }}
                  >
                    {dossier.statut}
                  </span>
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Montant demandé:
                </td>
                <td
                  style={{
                    padding: "6px",
                    fontSize: "9pt",
                    fontWeight: "bold",
                    color: "#2c3e50",
                  }}
                >
                  {formatCurrency(dossier.montant)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Tableau 3: Informations du prêt */}
          <table
            className="info-table"
            style={{ width: "100%", marginBottom: "20px" }}
          >
            <thead>
              <tr>
                <th
                  colSpan={2}
                  style={{
                    textAlign: "left",
                    fontSize: "12pt",
                    padding: "8px",
                    backgroundColor: "#f8f9fa",
                  }}
                >
                  INFORMATIONS DU PRÊT
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  style={{
                    width: "30%",
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Type de prêt:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  {dossier.pret?.type || "-"}
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    padding: "6px",
                    fontWeight: "bold",
                    fontSize: "9pt",
                  }}
                >
                  Intitulé du prêt:
                </td>
                <td style={{ padding: "6px", fontSize: "9pt" }}>
                  {dossier.pret?.titre || "-"}
                </td>
              </tr>
              {dossier.pret?.type !== "Don" && (
                <>
                  <tr>
                    <td
                      style={{
                        padding: "6px",
                        fontWeight: "bold",
                        fontSize: "9pt",
                      }}
                    >
                      Taux d'intérêt:
                    </td>
                    <td style={{ padding: "6px", fontSize: "9pt" }}>
                      {dossier.pret?.taux || "0"}%
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: "6px",
                        fontWeight: "bold",
                        fontSize: "9pt",
                      }}
                    >
                      Nombre d'échéances:
                    </td>
                    <td style={{ padding: "6px", fontSize: "9pt" }}>
                      {dossier.nombreEcheances || "-"}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: "6px",
                        fontWeight: "bold",
                        fontSize: "9pt",
                      }}
                    >
                      Périodicité:
                    </td>
                    <td style={{ padding: "6px", fontSize: "9pt" }}>
                      {dossier.pret?.periodicite || "-"}
                    </td>
                  </tr>
                </>
              )}
              {dossier.pret?.description && (
                <tr>
                  <td
                    style={{
                      padding: "6px",
                      fontWeight: "bold",
                      fontSize: "9pt",
                    }}
                  >
                    Description:
                  </td>
                  <td
                    style={{
                      padding: "6px",
                      fontSize: "9pt",
                      fontStyle: "italic",
                    }}
                  >
                    {dossier.pret.description}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Tableau 4: Tableau d'amortissement */}
          {dossier.amortissement &&
            dossier.amortissement.length > 0 &&
            dossier.pret?.type !== "Don" && (
              <>
                <table
                  className="info-table"
                  style={{ width: "100%", marginBottom: "10px" }}
                >
                  <thead>
                    <tr>
                      <th
                        colSpan={6}
                        style={{
                          textAlign: "left",
                          fontSize: "12pt",
                          padding: "8px",
                          backgroundColor: "#f8f9fa",
                        }}
                      >
                        TABLEAU D'AMORTISSEMENT
                      </th>
                    </tr>
                  </thead>
                </table>

                {/* Tableau des échéances */}
                <table
                  className="amortissement-table"
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginBottom: "20px",
                    fontSize: "8pt",
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: "#f8f9fa" }}>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "center",
                          fontWeight: "bold",
                        }}
                      >
                        Échéance
                      </th>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "center",
                          fontWeight: "bold",
                        }}
                      >
                        Date
                      </th>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                          fontWeight: "bold",
                        }}
                      >
                        Capital restant
                      </th>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                          fontWeight: "bold",
                        }}
                      >
                        Capital remboursé
                      </th>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                          fontWeight: "bold",
                        }}
                      >
                        Intérêts
                      </th>
                      <th
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                          fontWeight: "bold",
                        }}
                      >
                        Montant échéance
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dossier.amortissement.map((row) => (
                      <tr key={row.numero}>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "center",
                          }}
                        >
                          {row.numero}
                        </td>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "center",
                          }}
                        >
                          {formatDate(row.date)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "right",
                          }}
                        >
                          {formatCurrency(row.capitalRestant)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "right",
                            color: "#198754",
                          }}
                        >
                          {formatCurrency(row.capitalRembourse)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "right",
                            color: "#dc3545",
                          }}
                        >
                          {formatCurrency(row.interets)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #dee2e6",
                            padding: "5px",
                            textAlign: "right",
                            fontWeight: "bold",
                          }}
                        >
                          {formatCurrency(row.montantEcheance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr
                      style={{ backgroundColor: "#e9ecef", fontWeight: "bold" }}
                    >
                      <td
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                        }}
                      ></td>
                      <td
                        colSpan={2}
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                        }}
                      >
                        TOTAUX:
                      </td>
                      <td
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                        }}
                      >
                        {formatCurrency(
                          dossier.amortissement.reduce(
                            (sum, row) => sum + row.capitalRembourse,
                            0
                          )
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                        }}
                      >
                        {formatCurrency(
                          dossier.amortissement.reduce(
                            (sum, row) => sum + row.interets,
                            0
                          )
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #dee2e6",
                          padding: "5px",
                          textAlign: "right",
                        }}
                      >
                        {formatCurrency(
                          dossier.amortissement.reduce(
                            (sum, row) => sum + row.montantEcheance,
                            0
                          )
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Tableau 5: Résumé des totaux */}
                <table
                  className="totals-table"
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginBottom: "20px",
                    fontSize: "9pt",
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        colSpan={3}
                        style={{
                          textAlign: "left",
                          fontSize: "10pt",
                          padding: "8px",
                          backgroundColor: "#f8f9fa",
                        }}
                      >
                        RÉSUMÉ DES TOTAUX
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td
                        style={{
                          width: "33%",
                          padding: "10px",
                          textAlign: "center",
                          border: "1px solid #dee2e6",
                          backgroundColor: "#f8f9fa",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "9pt",
                            fontWeight: "bold",
                            marginBottom: "5px",
                          }}
                        >
                          Total capital remboursé
                        </div>
                        <div
                          style={{
                            fontSize: "11pt",
                            fontWeight: "bold",
                            color: "#198754",
                          }}
                        >
                          {formatCurrency(
                            dossier.amortissement.reduce(
                              (sum, row) => sum + row.capitalRembourse,
                              0
                            )
                          )}
                        </div>
                      </td>
                      <td
                        style={{
                          width: "33%",
                          padding: "10px",
                          textAlign: "center",
                          border: "1px solid #dee2e6",
                          backgroundColor: "#f8f9fa",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "9pt",
                            fontWeight: "bold",
                            marginBottom: "5px",
                          }}
                        >
                          Total intérêts
                        </div>
                        <div
                          style={{
                            fontSize: "11pt",
                            fontWeight: "bold",
                            color: "#dc3545",
                          }}
                        >
                          {formatCurrency(
                            dossier.amortissement.reduce(
                              (sum, row) => sum + row.interets,
                              0
                            )
                          )}
                        </div>
                      </td>
                      <td
                        style={{
                          width: "33%",
                          padding: "10px",
                          textAlign: "center",
                          border: "1px solid #dee2e6",
                          backgroundColor: "#f8f9fa",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "9pt",
                            fontWeight: "bold",
                            marginBottom: "5px",
                          }}
                        >
                          Total à payer
                        </div>
                        <div
                          style={{
                            fontSize: "11pt",
                            fontWeight: "bold",
                            color: "#0d6efd",
                          }}
                        >
                          {formatCurrency(
                            dossier.amortissement.reduce(
                              (sum, row) => sum + row.montantEcheance,
                              0
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </>
            )}

          {/* Tableau 6: Notes et signatures */}
          {/* <table
            className="notes-table"
            style={{
              width: "100%",
              borderCollapse: "collapse",
              marginTop: "30px",
              fontSize: "8pt",
            }}
          >
            <thead>
              <tr>
                <th
                  colSpan={2}
                  style={{
                    textAlign: "left",
                    fontSize: "10pt",
                    padding: "8px",
                    backgroundColor: "#f8f9fa",
                  }}
                >
                  OBSERVATIONS ET SIGNATURES
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  style={{
                    padding: "10px",
                    border: "1px solid #dee2e6",
                    verticalAlign: "top",
                  }}
                >
                  <div style={{ marginBottom: "10px", fontStyle: "italic" }}>
                    Ce document est généré automatiquement et contient les
                    informations détaillées du dossier de prêt. Il fait foi
                    entre les parties pour le suivi du remboursement.
                  </div>
                </td>
                <td
                  style={{
                    width: "60%",
                    padding: "10px",
                    border: "1px solid #dee2e6",
                    verticalAlign: "top",
                  }}
                >
                  <div style={{ marginBottom: "20px" }}>
                    <div style={{ marginBottom: "25px" }}>
                      <div
                        style={{
                          borderBottom: "1px solid #333",
                          marginBottom: "5px",
                          height: "1px",
                        }}
                      ></div>
                      <div
                        style={{
                          fontSize: "8pt",
                          textAlign: "center",
                          color: "#666",
                        }}
                      >
                        Signature de l'adhérent
                      </div>
                    </div>
                    <div>
                      <div
                        style={{
                          borderBottom: "1px solid #333",
                          marginBottom: "5px",
                          height: "1px",
                        }}
                      ></div>
                      <div
                        style={{
                          fontSize: "8pt",
                          textAlign: "center",
                          color: "#666",
                        }}
                      >
                        Signature du responsable
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Pied de page */}
          {/* <div
            style={{
              marginTop: "30px",
              paddingTop: "10px",
              borderTop: "1px solid #ccc",
              textAlign: "center",
              fontSize: "7pt",
              color: "#666",
            }}
          >
            <div>Document confidentiel - Réservé à l'usage interne</div>
            <div style={{ fontWeight: "bold", marginTop: "2px" }}>
              Page 1/1 - Dossier: {dossier.numeroDossier}
            </div>
          </div>  */}
        </div>
      </div>
    </div>
  );
};

export default PrintDossierDetails;
