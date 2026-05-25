import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCaseFilters, getCases } from "../services/caseService";

const initialFilters = {
  search: "",
  status_id: "",
  technician_id: "",
  warranty_status_id: "",
  product_type_id: "",
  location_id: "",
  priority: "",
  received_method: "",
  open_status: "open",
  repeat_return: "all",
  date_from: "",
  date_to: "",
  unassigned: false,
  overdue: false
};

function isTrue(value) {
  return value === true || value === 1 || value === "1";
}

function numberValue(value) {
  const result = Number(value || 0);
  return Number.isNaN(result) ? 0 : result;
}

function formatDate(value) {
  if (!value) return "—";

  try {
    const safeValue = String(value).replace(" ", "T");
    return new Date(safeValue).toLocaleString("en-ZA", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return value;
  }
}

function formatDateOnly(value) {
  if (!value) return "—";

  try {
    const safeValue = String(value).replace(" ", "T");
    return new Date(safeValue).toLocaleDateString("en-ZA", {
      year: "numeric",
      month: "short",
      day: "2-digit"
    });
  } catch {
    return value;
  }
}

function truncateText(value, length = 80) {
  if (!value) return "No fault description";
  if (value.length <= length) return value;
  return `${value.slice(0, length)}...`;
}

function getPriorityClass(priority) {
  const normalized = String(priority || "").toLowerCase();

  if (normalized === "urgent") return "priority urgent";
  if (normalized === "high") return "priority high";
  if (normalized === "low") return "priority low";

  return "priority normal";
}

function getStatusClass(isOpenStatus, isFinalStatus) {
  if (isTrue(isFinalStatus)) return "case-status closed";
  if (isTrue(isOpenStatus)) return "case-status open";
  return "case-status neutral";
}

function escapeCsv(value) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export default function CasesList() {
  const [filters, setFilters] = useState(initialFilters);
  const [filterOptions, setFilterOptions] = useState({
    statuses: [],
    technicians: [],
    warrantyStatuses: [],
    productTypes: [],
    locations: [],
    priorities: [],
    receivedMethods: []
  });

  const [cases, setCases] = useState([]);
  const [summary, setSummary] = useState({
    total_cases: 0,
    open_cases: 0,
    closed_cases: 0,
    unassigned_cases: 0,
    awaiting_diagnosis: 0,
    under_repair: 0,
    ready_for_collection: 0,
    repeat_returns: 0,
    overdue_cases: 0
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1
  });

  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingCases, setLoadingCases] = useState(true);
  const [error, setError] = useState("");

  async function loadFilters() {
    try {
      setLoadingFilters(true);
      const data = await getCaseFilters();
      setFilterOptions(data);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not load case filter options."
      );
    } finally {
      setLoadingFilters(false);
    }
  }

  async function loadCases(page = 1, activeFilters = filters) {
    try {
      setLoadingCases(true);
      setError("");

      const data = await getCases({
        ...activeFilters,
        page,
        limit: pagination.limit
      });

      setCases(data.cases || []);
      setSummary(data.summary || {});
      setPagination(data.pagination);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load cases from backend."
      );
    } finally {
      setLoadingCases(false);
    }
  }

  useEffect(() => {
    loadFilters();
  }, []);

  useEffect(() => {
    loadCases(1, filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeFilterCount = useMemo(() => {
    return Object.entries(filters).filter(([key, value]) => {
      if (key === "open_status" && value === "open") return false;
      if (key === "repeat_return" && value === "all") return false;
      if (typeof value === "boolean") return value === true;
      return value !== "";
    }).length;
  }, [filters]);

  function updateFilter(field, value) {
    setFilters((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function handleApplyFilters(event) {
    event.preventDefault();
    loadCases(1, filters);
  }

  function handleResetFilters() {
    setFilters(initialFilters);
    loadCases(1, initialFilters);
  }

  function goToPage(page) {
    if (page < 1 || page > pagination.totalPages) return;
    loadCases(page, filters);
  }

  function exportVisibleCases() {
    if (!cases.length) return;

    const headers = [
      "Case Number",
      "Customer",
      "Phone",
      "Serial Number",
      "Product Type",
      "Model",
      "Warranty",
      "Status",
      "Location",
      "Technician",
      "Priority",
      "Received Method",
      "Repeat Return",
      "Overdue",
      "Intake Date",
      "Fault Description"
    ];

    const rows = cases.map((caseItem) => [
      caseItem.case_number,
      caseItem.customer_name,
      caseItem.customer_phone,
      caseItem.serial_number,
      caseItem.product_type_name,
      caseItem.model_name,
      caseItem.warranty_status_name,
      caseItem.current_status,
      caseItem.physical_location,
      caseItem.assigned_technician_name,
      caseItem.priority,
      caseItem.received_method,
      isTrue(caseItem.is_repeat_return) ? "Yes" : "No",
      isTrue(caseItem.is_overdue) ? "Yes" : "No",
      caseItem.intake_date,
      caseItem.fault_description
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.setAttribute(
      "download",
      `cases-list-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  function printCases() {
    window.print();
  }

  return (
    <div className="form-page cases-page">
      <div className="form-page-header">
        <div>
          <span className="section-kicker">Case Tracking</span>
          <h2>Cases List</h2>
          <p>
            View, search, filter, export, and print all intake cases recorded in
            the system.
          </p>
        </div>

        <div className="form-header-badge">
          <span>Total Records</span>
          <strong>{pagination.total}</strong>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <section className="cases-summary-grid">
        <article className="cases-summary-card">
          <span>Open Cases</span>
          <strong>{numberValue(summary.open_cases)}</strong>
          <small>Currently active</small>
        </article>

        <article className="cases-summary-card warning">
          <span>Unassigned</span>
          <strong>{numberValue(summary.unassigned_cases)}</strong>
          <small>No technician assigned</small>
        </article>

        <article className="cases-summary-card">
          <span>Awaiting Diagnosis</span>
          <strong>{numberValue(summary.awaiting_diagnosis)}</strong>
          <small>Needs initial check</small>
        </article>

        <article className="cases-summary-card">
          <span>Under Repair</span>
          <strong>{numberValue(summary.under_repair)}</strong>
          <small>With technicians</small>
        </article>

        <article className="cases-summary-card success">
          <span>Ready for Collection</span>
          <strong>{numberValue(summary.ready_for_collection)}</strong>
          <small>Waiting for release</small>
        </article>

        <article className="cases-summary-card danger">
          <span>Overdue</span>
          <strong>{numberValue(summary.overdue_cases)}</strong>
          <small>Past expected date</small>
        </article>
      </section>

      <section className="cases-toolbar-card">
        <form onSubmit={handleApplyFilters} className="cases-filter-form">
          <div className="cases-search-row">
            <div className="form-field">
              <label>Search</label>
              <input
                className="form-control"
                value={filters.search}
                onChange={(e) => updateFilter("search", e.target.value)}
                placeholder="Case number, serial number, customer, phone, model, fault..."
              />
            </div>

            <div className="form-field">
              <label>Open / Closed</label>
              <select
                className="form-select"
                value={filters.open_status}
                onChange={(e) => updateFilter("open_status", e.target.value)}
              >
                <option value="open">Open cases</option>
                <option value="closed">Closed cases</option>
                <option value="all">All cases</option>
              </select>
            </div>
          </div>

          <div className="cases-filter-grid enhanced">
            <div className="form-field">
              <label>Status</label>
              <select
                className="form-select"
                value={filters.status_id}
                onChange={(e) => updateFilter("status_id", e.target.value)}
                disabled={loadingFilters}
              >
                <option value="">All statuses</option>
                {filterOptions.statuses.map((status) => (
                  <option key={status.status_id} value={status.status_id}>
                    {status.status_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Technician</label>
              <select
                className="form-select"
                value={filters.technician_id}
                onChange={(e) =>
                  updateFilter("technician_id", e.target.value)
                }
                disabled={loadingFilters}
              >
                <option value="">All technicians</option>
                {filterOptions.technicians.map((technician) => (
                  <option key={technician.user_id} value={technician.user_id}>
                    {technician.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Warranty</label>
              <select
                className="form-select"
                value={filters.warranty_status_id}
                onChange={(e) =>
                  updateFilter("warranty_status_id", e.target.value)
                }
                disabled={loadingFilters}
              >
                <option value="">All warranty statuses</option>
                {filterOptions.warrantyStatuses.map((status) => (
                  <option
                    key={status.warranty_status_id}
                    value={status.warranty_status_id}
                  >
                    {status.warranty_status_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Product Type</label>
              <select
                className="form-select"
                value={filters.product_type_id}
                onChange={(e) =>
                  updateFilter("product_type_id", e.target.value)
                }
                disabled={loadingFilters}
              >
                <option value="">All product types</option>
                {filterOptions.productTypes.map((type) => (
                  <option key={type.product_type_id} value={type.product_type_id}>
                    {type.product_type_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Location</label>
              <select
                className="form-select"
                value={filters.location_id}
                onChange={(e) => updateFilter("location_id", e.target.value)}
                disabled={loadingFilters}
              >
                <option value="">All locations</option>
                {filterOptions.locations.map((location) => (
                  <option key={location.location_id} value={location.location_id}>
                    {location.location_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Priority</label>
              <select
                className="form-select"
                value={filters.priority}
                onChange={(e) => updateFilter("priority", e.target.value)}
                disabled={loadingFilters}
              >
                <option value="">All priorities</option>
                {filterOptions.priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Received Method</label>
              <select
                className="form-select"
                value={filters.received_method}
                onChange={(e) =>
                  updateFilter("received_method", e.target.value)
                }
                disabled={loadingFilters}
              >
                <option value="">All methods</option>
                {filterOptions.receivedMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Repeat Return</label>
              <select
                className="form-select"
                value={filters.repeat_return}
                onChange={(e) =>
                  updateFilter("repeat_return", e.target.value)
                }
              >
                <option value="all">All cases</option>
                <option value="yes">Repeat returns only</option>
                <option value="no">Non-repeat only</option>
              </select>
            </div>

            <div className="form-field">
              <label>Date From</label>
              <input
                type="date"
                className="form-control"
                value={filters.date_from}
                onChange={(e) => updateFilter("date_from", e.target.value)}
              />
            </div>

            <div className="form-field">
              <label>Date To</label>
              <input
                type="date"
                className="form-control"
                value={filters.date_to}
                onChange={(e) => updateFilter("date_to", e.target.value)}
              />
            </div>

            <div className="case-checkbox-group">
              <label className="case-filter-check">
                <input
                  type="checkbox"
                  checked={filters.unassigned}
                  onChange={(e) =>
                    updateFilter("unassigned", e.target.checked)
                  }
                />
                Unassigned only
              </label>

              <label className="case-filter-check">
                <input
                  type="checkbox"
                  checked={filters.overdue}
                  onChange={(e) => updateFilter("overdue", e.target.checked)}
                />
                Overdue only
              </label>
            </div>

            <div className="cases-filter-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={handleResetFilters}
              >
                Reset
              </button>

              <button type="submit" className="btn btn-primary app-btn-primary">
                Apply Filters
              </button>
            </div>
          </div>
        </form>

        {activeFilterCount > 0 && (
          <p className="active-filter-note">
            {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"}{" "}
            currently active.
          </p>
        )}
      </section>

      <section className="cases-list-card">
        <div className="cases-list-header">
          <div>
            <h3>Recorded Cases</h3>
            <p>
              Showing page {pagination.page} of {pagination.totalPages || 1}
            </p>
          </div>

          <div className="cases-list-actions">
            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={exportVisibleCases}
              disabled={!cases.length}
            >
              Export CSV
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={printCases}
              disabled={!cases.length}
            >
              Print
            </button>

            <Link to="/intake" className="btn btn-primary app-btn-primary">
              New Intake
            </Link>
          </div>
        </div>

        {loadingCases ? (
          <div className="cases-loading">
            <span className="spinner-border spinner-border-sm me-2" />
            Loading cases...
          </div>
        ) : (
          <>
            <div className="table-responsive cases-table-wrap">
              <table className="table cases-table align-middle">
                <thead>
                  <tr>
                    <th>Case</th>
                    <th>Customer</th>
                    <th>Device</th>
                    <th>Fault / Notes</th>
                    <th>Status</th>
                    <th>Location</th>
                    <th>Technician</th>
                    <th>Dates</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {cases.map((caseItem) => (
                    <tr
                      key={caseItem.case_id}
                      className={isTrue(caseItem.is_overdue) ? "overdue-row" : ""}
                    >
                      <td>
                        <strong className="case-number">
                          {caseItem.case_number}
                        </strong>

                        <div className={getPriorityClass(caseItem.priority)}>
                          {caseItem.priority}
                        </div>

                        {isTrue(caseItem.is_repeat_return) && (
                          <div className="repeat-badge">Repeat return</div>
                        )}

                        <div className="age-badge">
                          {numberValue(caseItem.case_age_days)} day
                          {numberValue(caseItem.case_age_days) === 1 ? "" : "s"} old
                        </div>
                      </td>

                      <td>
                        <strong>{caseItem.customer_name}</strong>
                        <div className="muted-small">
                          {caseItem.customer_phone || "No phone"}
                        </div>
                        <div className="muted-small">
                          {caseItem.customer_type}
                        </div>
                      </td>

                      <td>
                        <strong>{caseItem.serial_number}</strong>
                        <div className="muted-small">
                          {caseItem.product_type_name}
                          {caseItem.model_name
                            ? ` • ${caseItem.model_name}`
                            : ""}
                        </div>

                        <span className="warranty-badge">
                          {caseItem.warranty_status_name || "No warranty status"}
                        </span>
                      </td>

                      <td>
                        <div className="fault-preview">
                          {truncateText(caseItem.fault_description)}
                        </div>
                        <div className="muted-small">
                          Received via {caseItem.received_method}
                        </div>
                      </td>

                      <td>
                        <span
                          className={getStatusClass(
                            caseItem.is_open_status,
                            caseItem.is_final_status
                          )}
                        >
                          {caseItem.current_status}
                        </span>

                        {isTrue(caseItem.is_overdue) && (
                          <div className="overdue-badge">Overdue</div>
                        )}
                      </td>

                      <td>{caseItem.physical_location || "—"}</td>

                      <td>
                        {caseItem.assigned_technician_name || (
                          <span className="unassigned-badge">Unassigned</span>
                        )}
                      </td>

                      <td>
                        <div>
                          <strong>Intake:</strong>{" "}
                          {formatDate(caseItem.intake_date)}
                        </div>
                        <div className="muted-small">
                          Expected:{" "}
                          {formatDateOnly(caseItem.expected_completion_date)}
                        </div>
                      </td>

                      <td className="text-end">
                        <div className="case-row-actions">
                          <Link
                            to={`/case-details/${caseItem.case_id}`}
                            className="btn btn-sm btn-outline-primary"
                          >
                            Details
                          </Link>

                          <Link
                            to={`/repair?caseId=${caseItem.case_id}`}
                            className="btn btn-sm btn-outline-secondary"
                          >
                            Repair
                          </Link>

                          <Link
                            to={`/qc?caseId=${caseItem.case_id}`}
                            className="btn btn-sm btn-outline-secondary"
                          >
                            QC
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {cases.length === 0 && (
                    <tr>
                      <td colSpan="9" className="text-muted">
                        No cases found. Try changing the filters or create a new
                        intake case.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="cases-pagination">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => goToPage(pagination.page - 1)}
                disabled={pagination.page <= 1}
              >
                Previous
              </button>

              <span>
                Page <strong>{pagination.page}</strong> of{" "}
                <strong>{pagination.totalPages || 1}</strong>
              </span>

              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => goToPage(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}