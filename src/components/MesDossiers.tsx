import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DossierApi from "../api/DossierApi";
import * as XLSX from "xlsx";
import saveAs from "file-saver";
import { Dossier } from "../model/Dossier";

const MesDossiers: React.FC = () => {
  const navigate = useNavigate();
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [filteredDossiers, setFilteredDossiers] = useState<Dossier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldValue, setFieldValue] = useState("");

  // États pour la recherche
  const [searchTerm, setSearchTerm] = useState("");
  const [searchField, setSearchField] = useState<string>("all"); // "all" pour tous les champs

  // Options pour les champs de recherche avec les types correspondants
  const searchFieldOptions = [
    { value: "all", label: "Tous les champs", type: "text", icon: "bi-search" },
    {
      value: "numeroDossier",
      label: "Numéro de dossier",
      type: "text",
      icon: "bi-hash",
    },
    {
      value: "type",
      label: "Type",
      type: "select",
      options: ["Prêt", "Don"],
      icon: "bi-tag",
    },
    {
      value: "statut",
      label: "Statut",
      type: "select",
      options: ["Envoyé", "En cours", "Viré", "Annulé", "Rejeté"],
      icon: "bi-circle-fill",
    },
    {
      value: "montant",
      label: "Montant",
      type: "number",
      icon: "bi-currency-dollar",
    },
    {
      value: "date",
      label: "Date",
      type: "date",
      icon: "bi-calendar",
    },
  ];

  // Fonction pour convertir les dates
  const formatDateToInput = (dateStr: any) => {
    if (!dateStr) return "";
    // Convertir de "dd/MM/yyyy" vers "yyyy-MM-dd"
    const parts = dateStr.split("/");
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(
        2,
        "0"
      )}`;
    }
    return "";
  };

  const formatDateFromInput = (dateStr: any) => {
    if (!dateStr) return "";
    // Convertir de "yyyy-MM-dd" vers "dd/MM/yyyy"
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return "";
  };

  const commonStyles = {
    height: "38px",
  };
  // Composant pour le champ de recherche amélioré
  const SearchFieldInput = () => {
    const selectedOption = searchFieldOptions.find(
      (opt) => opt.value === searchField
    );

    if (!selectedOption) return null;

    switch (selectedOption.type) {
      case "date":
        return (
          <div className="position-relative">
            <input
              type="date"
              className="form-control"
              value={formatDateToInput(fieldValue)}
              onChange={(e) => {
                const frenchDate = formatDateFromInput(e.target.value);
                setFieldValue(frenchDate);
              }}
              style={commonStyles}
            />
            {fieldValue && (
              <span className="position-absolute top-50 start-10 translate-middle-y ms-3 ps-1 bg-white px-1">
                {fieldValue}
              </span>
            )}
          </div>
        );
      case "text":
        return (
          <input
            type="text"
            className="form-control"
            placeholder={`Rechercher par ${selectedOption.label.toLowerCase()}...`}
            value={fieldValue}
            onChange={(e) => setFieldValue(e.target.value)}
          />
        );

      case "number":
        return (
          <div className="position-relative">
            <input
              type="number"
              className="form-control"
              placeholder="Montant..."
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
              min="0"
              step="0.01"
            />
            <div className="position-absolute top-50 end-0 translate-middle-y me-3">
              <span className="text-muted">Dhs</span>
            </div>
          </div>
        );

      case "select":
        return (
          <select
            className="form-select"
            value={fieldValue}
            onChange={(e) => setFieldValue(e.target.value)}
          >
            <option value="">
              Tous les {selectedOption.label.toLowerCase()}s
            </option>
            {selectedOption.options?.map((option, index) => (
              <option key={index} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      default:
        return (
          <input
            type="text"
            className="form-control"
            placeholder="Rechercher dans tous les champs..."
            value={fieldValue}
            onChange={(e) => setFieldValue(e.target.value)}
          />
        );
    }
  };

  // Fonction pour réinitialiser
  const handleReset = () => {
    setSearchField("all");
    setFieldValue("");
    setSearchTerm("");
    setCurrentPage(1);
  };

  // États pour la pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  // Options pour le nombre d'éléments par page
  const pageSizeOptions = [5, 10, 25, 50, 100];

  // Fonction pour récupérer les dossiers
  const fetchDossiers = async () => {
    try {
      setLoading(true);
      const response = await DossierApi.getAllDossiers();
      const allDossiers = response.data;

      // Trier par date (du plus récent au plus ancien)
      const sortedDossiers = allDossiers.sort(
        (a: Dossier, b: Dossier) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      setDossiers(sortedDossiers);
      setFilteredDossiers(sortedDossiers);
      setError(null);
    } catch (err) {
      setError("Erreur lors du chargement des dossiers");
      console.error("Error fetching dossiers"
        // , err
      );
    } finally {
      setLoading(false);
    }
  };

  // Fonction de recherche améliorée
  const handleSearch = (term: string, field: string = searchField) => {
    setSearchTerm(term);

    if (term.trim() === "") {
      setFilteredDossiers(dossiers);
      setCurrentPage(1);
      return;
    }

    const lowercasedTerm = term.toLowerCase();

    const filtered = dossiers.filter((dossier) => {
      if (field === "all") {
        // Recherche dans tous les champs
        return (
          dossier.numeroDossier?.toLowerCase().includes(lowercasedTerm) ||
          dossier.pret?.type?.toLowerCase().includes(lowercasedTerm) ||
          dossier.statut?.toLowerCase().includes(lowercasedTerm) ||
          dossier.montant?.toString().includes(term) ||
          new Date(dossier.date).toLocaleDateString("fr-FR").includes(term)
        );
      } else {
        // Recherche dans un champ spécifique
        switch (field) {
          case "numeroDossier":
            return dossier.numeroDossier
              ?.toLowerCase()
              .includes(lowercasedTerm);
          case "type":
            return dossier.pret?.type?.toLowerCase().includes(lowercasedTerm);
          case "statut":
            return dossier.statut?.toLowerCase().includes(lowercasedTerm);
          case "montant":
            return dossier.montant?.toString().includes(term);
          case "date":
            return new Date(dossier.date)
              .toLocaleDateString("fr-FR")
              .includes(term);
          default:
            return true;
        }
      }
    });

    setFilteredDossiers(filtered);
    setCurrentPage(1);
  };

  // Effet pour filtrer les dossiers
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(fieldValue, searchField);
    }, 300); // Debounce de 300ms

    return () => clearTimeout(timeoutId);
  }, [fieldValue, searchField, dossiers]);

  // Calculer les dossiers à afficher pour la page actuelle
  const paginatedDossiers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredDossiers.slice(startIndex, endIndex);
  }, [filteredDossiers, currentPage, itemsPerPage]);

  // Calculer le nombre total de pages
  useEffect(() => {
    const total = Math.ceil(filteredDossiers.length / itemsPerPage);
    setTotalPages(total);

    if (currentPage > total && total > 0) {
      setCurrentPage(1);
    }
  }, [filteredDossiers, itemsPerPage, currentPage]);

  // Gestionnaire pour changer de page
  const handlePageChange = (pageNumber: number) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  // Gestionnaire pour changer le nombre d'éléments par page
  const handleItemsPerPageChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const newItemsPerPage = parseInt(e.target.value);
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  // Générer les numéros de page à afficher
  const getPageNumbers = () => {
    const pageNumbers = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pageNumbers.push(i);
      }
    } else {
      let start = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
      let end = Math.min(totalPages, start + maxVisiblePages - 1);

      if (end - start + 1 < maxVisiblePages) {
        start = Math.max(1, end - maxVisiblePages + 1);
      }

      if (start > 1) {
        pageNumbers.push(1);
        if (start > 2) pageNumbers.push("...");
      }

      for (let i = start; i <= end; i++) {
        pageNumbers.push(i);
      }

      if (end < totalPages) {
        if (end < totalPages - 1) pageNumbers.push("...");
        pageNumbers.push(totalPages);
      }
    }

    return pageNumbers;
  };

  const handleViewRequest = (id: number) => {
    const selectedDossier = dossiers.find((d) => d.id === id);
    if (!selectedDossier) return;

    navigate(`/details-dossier`, { state: { dossier: selectedDossier } });
  };

  // Calcul des indices pour afficher "X à Y sur Z"
  const getDisplayRange = () => {
    const startIndex = (currentPage - 1) * itemsPerPage + 1;
    const endIndex = Math.min(
      currentPage * itemsPerPage,
      filteredDossiers.length
    );
    return { startIndex, endIndex };
  };

  // Fonction pour formater les dates
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("fr-FR");
  };

  // Fonction pour les badges de statut
  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "Envoyé":
        return "bg-warning";
      case "En cours":
        return "bg-info";
      case "Viré":
      case "Approuvé":
        return "bg-success";
      case "Rejeté":
        return "bg-danger";
      case "Annulé":
        return "bg-secondary";
      default:
        return "bg-light text-dark";
    }
  };

  // Chargement initial
  useEffect(() => {
    fetchDossiers();
  }, []);

  const exportToExcel = () => {
    const data = dossiers.map((d) => ({
      Numero: d.numeroDossier,
      Prestation: d.pret?.titre,
      Statut: d.statut,
      Type: d.pret?.type,
      Montant: d.montant,
      DateCreation: new Date(d.date).toLocaleDateString("fr-FR"),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Dossiers");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    saveAs(
      new Blob([excelBuffer], { type: "application/octet-stream" }),
      `dossiers_${new Date()
        .toLocaleDateString("fr-FR")
        .replace(/\//g, "-")}.xlsx`
    );
  };

  const exportToCSV = () => {
    const data = dossiers.map((d) => ({
      Numero: d.numeroDossier,
      Nom: d.pret?.titre,
      Statut: d.statut,
      Type: d.pret?.type,
      Montant: d.montant,
      Date: new Date(d.date).toLocaleDateString("fr-FR"),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    saveAs(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      `dossiers_${new Date()
        .toLocaleDateString("fr-FR")
        .replace(/\//g, "-")}.csv`
    );
  };

  if (loading) {
    return (
      <div className="container py-5">
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
          </div>
          <p className="mt-3">Chargement de vos dossiers...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger">
          <i className="bi bi-exclamation-triangle me-2"></i>
          {error}
          <button
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={fetchDossiers}
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { startIndex, endIndex } = getDisplayRange();
  const selectedOption = searchFieldOptions.find(
    (opt) => opt.value === searchField
  );

  return (
    <div className="container py-4">
      <div className="card border-0 shadow-lg">
        <div className="card-header bg-white border-0 pt-4 pb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h3 className="mb-0">
              <i className="bi bi-folder me-2 text-primary"></i>
              Mes demandes de prêt
            </h3>
            <div className="d-flex gap-2">
              <button
                className="btn btn-outline-secondary"
                onClick={exportToCSV}
                title="Exporter en CSV"
              >
                <i className="bi bi-file-earmark-text me-1"></i> CSV
              </button>
              <button
                className="btn btn-outline-success"
                onClick={exportToExcel}
                title="Exporter en Excel"
              >
                <i className="bi bi-file-earmark-excel me-1"></i> Excel
              </button>
            </div>
          </div>

          {/* Barre de recherche simplifiée et mieux alignée */}
          <div className="row g-3 mb-4">
            <div className="col-xl-8">
              <div className="bg-white rounded border p-3">
                <div className="row g-2 align-items-center">
                  {/* Champ de sélection */}
                  <div className="col-md-4">
                    <div className="input-group">
                      <span className="input-group-text bg-light">
                        <i
                          className={`bi ${selectedOption?.icon || "bi-search"
                            }`}
                        ></i>
                      </span>
                      <select
                        className="form-select"
                        value={searchField}
                        onChange={(e) => {
                          setSearchField(e.target.value);
                          setFieldValue("");
                        }}
                      >
                        {searchFieldOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Champ de recherche */}
                  <div className="col-md-6">
                    <div className="input-group">
                      <SearchFieldInput />
                      {fieldValue && (
                        <button
                          className="btn btn-outline-secondary"
                          type="button"
                          onClick={() => setFieldValue("")}
                          title="Effacer"
                        >
                          <i className="bi bi-x"></i>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Statistiques */}
            <div className="col-xl-4">
              <div className="bg-white rounded border p-3 h-100">
                <div className="row">
                  <div className="col-6">
                    <div className="text-muted small mb-1">
                      Dossiers trouvés
                    </div>
                    <div className="h4 mb-0 text-primary">
                      {filteredDossiers.length}
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="text-muted small mb-1">Par page</div>
                    <select
                      className="form-select form-select-sm"
                      value={itemsPerPage}
                      onChange={handleItemsPerPageChange}
                    >
                      {pageSizeOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Indicateur de recherche active */}
          {fieldValue && (
            <div className="alert alert-light border d-flex justify-content-between align-items-center py-2">
              <div>
                <i className="bi bi-funnel me-2"></i>
                Filtre actif :
                <span className="fw-bold ms-1">{selectedOption?.label}</span>
                {fieldValue && (
                  <span className="ms-2">
                    = <span className="badge bg-primary">{fieldValue}</span>
                  </span>
                )}
              </div>
              <button
                className="btn btn-sm btn-link text-danger"
                onClick={handleReset}
              >
                <i className="bi bi-x-circle me-1"></i>Effacer le filtre
              </button>
            </div>
          )}
        </div>

        <div className="card-body px-0">
          {/* Tableau */}
          <div className="table-responsive text-center">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">N° Dossier</th>
                  <th>Type</th>
                  <th>Prestation</th>
                  <th>Montant demandé</th>
                  <th>Date de demande</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedDossiers.length > 0 ? (
                  paginatedDossiers.map((dossier) => (
                    <tr key={dossier.id} className="border-top">
                      <td className="ps-4">
                        <div className="fw-semibold">
                          {dossier.numeroDossier}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${dossier.pret?.type === "Prêt"
                              ? "bg-primary bg-opacity-10 text-primary"
                              : "bg-success bg-opacity-10 text-success"
                            } px-3 py-2`}
                        >
                          <i
                            className={`bi ${dossier.pret?.type === "Prêt"
                                ? "bi-cash-stack"
                                : "bi-gift"
                              } me-2`}
                          ></i>
                          {dossier.pret?.type}
                        </span>
                      </td>
                      <td>
                        <div className="fw-semibold">{dossier.pret?.titre}</div>
                      </td>
                      <td>
                        <div className="fw-bold">
                          {dossier?.montant!.toFixed(2)} Dhs
                        </div>
                      </td>
                      <td>
                        <div>
                          {/* <i className="bi bi-calendar3 me-2 text-muted"></i> */}
                          {formatDate(dossier.date)}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${getStatusBadgeClass(
                            dossier.statut
                          )} px-3 py-2`}
                        >
                          {dossier.statut}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary rounded-circle"
                          onClick={() => handleViewRequest(dossier.id!)}
                          title="Voir les détails"
                        >
                          <i className="bi bi-eye"></i>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-5">
                      <div className="py-4">
                        <i
                          className="bi bi-search display-1 text-light mb-3"
                          style={{ fontSize: "4rem", color: "#e9ecef" }}
                        ></i>
                        <h5 className="text-muted mb-3">
                          {fieldValue
                            ? "Aucun dossier ne correspond à votre recherche"
                            : "Aucun dossier disponible"}
                        </h5>
                        {fieldValue && (
                          <button
                            className="btn btn-primary"
                            onClick={handleReset}
                          >
                            <i className="bi bi-arrow-counterclockwise me-2"></i>
                            Réinitialiser les filtres
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination améliorée */}
          {filteredDossiers.length > 0 && (
            <div className="border-top pt-3 px-4">
              <div className="d-flex justify-content-between align-items-center">
                <div className="text-muted">
                  Affichage de <strong>{startIndex}</strong> à{" "}
                  <strong>{endIndex}</strong> sur{" "}
                  <strong>{filteredDossiers.length}</strong> dossiers
                </div>

                <nav aria-label="Pagination">
                  <ul className="pagination mb-0">
                    <li
                      className={`page-item ${currentPage === 1 ? "disabled" : ""
                        }`}
                    >
                      <button
                        className="page-link"
                        onClick={() => handlePageChange(1)}
                        disabled={currentPage === 1}
                      >
                        <i className="bi bi-chevron-double-left"></i>
                      </button>
                    </li>

                    <li
                      className={`page-item ${currentPage === 1 ? "disabled" : ""
                        }`}
                    >
                      <button
                        className="page-link"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                      >
                        <i className="bi bi-chevron-left"></i>
                      </button>
                    </li>
                    {getPageNumbers().map((pageNumber, index) => (
                      <li
                        key={index}
                        className={`page-item ${pageNumber === currentPage ? "active" : ""
                          } ${pageNumber === "..." ? "disabled" : ""}`}
                      >
                        {pageNumber === "..." ? (
                          <span className="page-link">...</span>
                        ) : (
                          <button
                            className="page-link"
                            onClick={() => handlePageChange(Number(pageNumber))}
                          >
                            {pageNumber}
                          </button>
                        )}
                      </li>
                    ))}
                    <li
                      className={`page-item ${currentPage === totalPages ? "disabled" : ""
                        }`}
                    >
                      <button
                        className="page-link"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                      >
                        <i className="bi bi-chevron-right"></i>
                      </button>
                    </li>

                    <li
                      className={`page-item ${currentPage === totalPages ? "disabled" : ""
                        }`}
                    >
                      <button
                        className="page-link"
                        onClick={() => handlePageChange(totalPages)}
                        disabled={currentPage === totalPages}
                      >
                        <i className="bi bi-chevron-double-right"></i>
                      </button>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MesDossiers;
