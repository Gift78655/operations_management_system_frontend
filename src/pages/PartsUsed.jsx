import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  createPartCatalogItem,
  getPartsCase,
  getPartsLookups,
  recordPartUsed,
  searchPartsCases,
  updatePartCatalogItem,
  updatePartCatalogStatus
} from "../services/partsService";

const initialUsedForm = {
  case_id: "",
  part_id: "",
  quantity_used: 1,
  used_by_user_id: "",
  usage_reason: "",
  covered_by_warranty: false,
  new_status_id: "",
  status_remarks: ""
};

const initialCatalogForm = {
  part_category_id: "",
  part_name: "",
  part_code: "",
  compatible_product_type_id: "",
  compatible_model_id: "",
  unit_cost: "0.00",
  current_stock_qty: 0,
  minimum_stock_qty: 0
};

const partsSteps = [
  {
    number: 1,
    title: "Select Part",
    helper: "Find compatible stock"
  },
  {
    number: 2,
    title: "Quantity",
    helper: "Qty, staff, warranty"
  },
  {
    number: 3,
    title: "Reason",
    helper: "Why and status"
  },
  {
    number: 4,
    title: "Review",
    helper: "Check and save"
  }
];

function isTrue(value) {
  return value === true || value === 1 || value === "1";
}

function numberValue(value) {
  const result = Number(value || 0);
  return Number.isNaN(result) ? 0 : result;
}

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

function formatDateTime(value) {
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

function formatMoney(value) {
  const amount = Number(value || 0);

  return amount.toLocaleString("en-ZA", {
    style: "currency",
    currency: "ZAR"
  });
}

function fallback(value, emptyText = "—") {
  if (value === undefined || value === null || value === "") return emptyText;
  return value;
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

function stockClass(part) {
  const current = numberValue(part.current_stock_qty);
  const minimum = numberValue(part.minimum_stock_qty);

  if (current <= 0) return "stock-pill danger";
  if (minimum > 0 && current <= minimum) return "stock-pill warning";

  return "stock-pill good";
}

function getStockWarning(part, quantityUsed) {
  if (!part) return "";

  const current = numberValue(part.current_stock_qty);
  const minimum = numberValue(part.minimum_stock_qty);
  const quantity = numberValue(quantityUsed);
  const after = current - quantity;

  if (after < 0) {
    return "Not enough stock available.";
  }

  if (after === 0) {
    return "This will reduce stock to zero.";
  }

  if (minimum > 0 && after <= minimum) {
    return "This will place the part at or below minimum stock.";
  }

  return "Stock level looks okay.";
}

function buildDeviceLabel(partsCase) {
  return [partsCase?.product_type_name, partsCase?.model_name]
    .filter(Boolean)
    .join(" ");
}

function PartsCaseSearchResult({ item, onOpen }) {
  return (
    <article className="parts-search-result">
      <div>
        <div className="parts-search-result-top">
          <strong>{item.case_number}</strong>
          <span>{item.current_status}</span>
          {Number(item.parts_used_count || 0) > 0 && (
            <em>{item.parts_used_count} part record(s)</em>
          )}
        </div>

        <p>
          {item.customer_name} · {item.serial_number}
        </p>

        <small>
          {item.product_type_name}
          {item.model_name ? ` • ${item.model_name}` : ""} ·{" "}
          {item.customer_phone || "No phone"} · {item.customer_email || "No email"}
        </small>

        <small>
          Location: {item.physical_location || "Not set"} · Latest part:{" "}
          {item.latest_part_used || "None"}
        </small>
      </div>

      <button
        type="button"
        className="btn btn-outline-success btn-sm"
        onClick={() => onOpen(item.case_id)}
      >
        Open
      </button>
    </article>
  );
}

function SummaryTile({ label, value, helper }) {
  return (
    <article>
      <span>{label}</span>
      <strong>{fallback(value)}</strong>
      {helper && <small>{helper}</small>}
    </article>
  );
}

function PartsStepNav({ currentStep, onStepChange }) {
  return (
    <div className="parts-wizard-nav">
      {partsSteps.map((step) => (
        <button
          type="button"
          key={step.number}
          className={`parts-wizard-step ${
            currentStep === step.number ? "active" : ""
          } ${currentStep > step.number ? "done" : ""}`}
          onClick={() => onStepChange(step.number)}
        >
          <span>{step.number}</span>
          <strong>{step.title}</strong>
          <small>{step.helper}</small>
        </button>
      ))}
    </div>
  );
}

function CollapsiblePanel({
  title,
  subtitle,
  count,
  rightLabel,
  defaultOpen = false,
  children
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`parts-collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="parts-collapsible-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="parts-collapsible-title">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="parts-collapsible-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="parts-collapsible-body">{children}</div>}
    </section>
  );
}

export default function PartsUsed() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState([]);
  const [caseSearchMessage, setCaseSearchMessage] = useState("");
  const [searchingCases, setSearchingCases] = useState(false);

  const [lookups, setLookups] = useState({
    partCategories: [],
    productTypes: [],
    deviceModels: [],
    partsCatalog: [],
    users: [],
    caseStatuses: []
  });

  const [partsCase, setPartsCase] = useState(null);
  const [partsUsed, setPartsUsed] = useState([]);
  const [stockTransactions, setStockTransactions] = useState([]);

  const [usedForm, setUsedForm] = useState({
    ...initialUsedForm,
    case_id: queryCaseId
  });

  const [catalogForm, setCatalogForm] = useState(initialCatalogForm);
  const [editingPartId, setEditingPartId] = useState(null);

  const [partSearch, setPartSearch] = useState("");
  const [showCompatibleOnly, setShowCompatibleOnly] = useState(true);
  const [partsStep, setPartsStep] = useState(1);

  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingCase, setLoadingCase] = useState(false);
  const [savingUsed, setSavingUsed] = useState(false);
  const [savingCatalog, setSavingCatalog] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadLookups() {
    try {
      setLoadingLookups(true);
      setError("");

      const data = await getPartsLookups();
      setLookups(data);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load parts lookup data."
      );
    } finally {
      setLoadingLookups(false);
    }
  }

  async function loadPartsCase(caseId) {
    if (!caseId) return;

    try {
      setLoadingCase(true);
      setError("");
      setSuccess("");

      const data = await getPartsCase(caseId);

      setPartsCase(data.case);
      setPartsUsed(data.partsUsed || []);
      setStockTransactions(data.stockTransactions || []);

      setUsedForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        used_by_user_id:
          prev.used_by_user_id || data.case.assigned_technician_id || ""
      }));

      setCatalogForm((prev) => ({
        ...prev,
        compatible_product_type_id:
          prev.compatible_product_type_id || data.case.product_type_id || "",
        compatible_model_id: prev.compatible_model_id || data.case.model_id || ""
      }));
    } catch (err) {
      setPartsCase(null);
      setPartsUsed([]);
      setStockTransactions([]);
      setError(
        err?.response?.data?.message ||
          "Could not load this case for parts usage."
      );
    } finally {
      setLoadingCase(false);
    }
  }

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (queryCaseId) {
      setUsedForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      loadPartsCase(queryCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCaseId]);

  const activeParts = useMemo(() => {
    return lookups.partsCatalog.filter((part) => isTrue(part.is_active));
  }, [lookups.partsCatalog]);

  const filteredParts = useMemo(() => {
    return activeParts.filter((part) => {
      const search = normalizeText(partSearch);

      const matchesSearch =
        !search ||
        normalizeText(part.part_name).includes(search) ||
        normalizeText(part.part_code).includes(search) ||
        normalizeText(part.part_category_name).includes(search);

      if (!matchesSearch) return false;

      if (!showCompatibleOnly || !partsCase) return true;

      const productTypeCompatible =
        !part.compatible_product_type_id ||
        Number(part.compatible_product_type_id) ===
          Number(partsCase.product_type_id);

      const modelCompatible =
        !part.compatible_model_id ||
        Number(part.compatible_model_id) === Number(partsCase.model_id);

      return productTypeCompatible && modelCompatible;
    });
  }, [activeParts, partSearch, showCompatibleOnly, partsCase]);

  const selectedPart = useMemo(() => {
    return lookups.partsCatalog.find(
      (part) => Number(part.part_id) === Number(usedForm.part_id)
    );
  }, [lookups.partsCatalog, usedForm.part_id]);

  const compatibleModelsForCatalog = useMemo(() => {
    return lookups.deviceModels.filter((model) => {
      if (!catalogForm.compatible_product_type_id) return true;

      return (
        Number(model.product_type_id) ===
        Number(catalogForm.compatible_product_type_id)
      );
    });
  }, [lookups.deviceModels, catalogForm.compatible_product_type_id]);

  const suggestedStatuses = useMemo(() => {
    return lookups.caseStatuses.filter((status) => {
      const name = normalizeText(status.status_name);
      const group = normalizeText(status.status_group);

      return (
        group === "repair" ||
        group === "qc" ||
        name.includes("parts") ||
        name.includes("repair") ||
        name.includes("qc")
      );
    });
  }, [lookups.caseStatuses]);

  const selectedStatus = useMemo(() => {
    return lookups.caseStatuses.find(
      (status) => Number(status.status_id) === Number(usedForm.new_status_id)
    );
  }, [lookups.caseStatuses, usedForm.new_status_id]);

  const selectedUser = useMemo(() => {
    return lookups.users.find(
      (user) => Number(user.user_id) === Number(usedForm.used_by_user_id)
    );
  }, [lookups.users, usedForm.used_by_user_id]);

  const stockPreview = useMemo(() => {
    if (!selectedPart) {
      return {
        current: 0,
        quantity: numberValue(usedForm.quantity_used),
        after: 0,
        warning: ""
      };
    }

    const current = numberValue(selectedPart.current_stock_qty);
    const quantity = numberValue(usedForm.quantity_used);
    const after = current - quantity;

    return {
      current,
      quantity,
      after,
      warning: getStockWarning(selectedPart, usedForm.quantity_used)
    };
  }, [selectedPart, usedForm.quantity_used]);

  function updateUsedForm(field, value) {
    setUsedForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateCatalogForm(field, value) {
    setCatalogForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  async function handleSearchCases(event) {
    event.preventDefault();

    const query = caseSearch.trim();

    if (query.length < 2) {
      setCaseSearchResults([]);
      setCaseSearchMessage("Enter at least 2 characters to search.");
      return;
    }

    try {
      setSearchingCases(true);
      setCaseSearchMessage("");
      setError("");

      const data = await searchPartsCases(query);
      const results = data?.cases || [];

      setCaseSearchResults(results);

      if (results.length === 0) {
        setCaseSearchMessage("No matching cases found.");
      }
    } catch (err) {
      setCaseSearchResults([]);
      setCaseSearchMessage("");
      setError(
        err?.response?.data?.message ||
          "Could not search parts cases. Please try again."
      );
    } finally {
      setSearchingCases(false);
    }
  }

  function openCase(caseId) {
    setSearchParams({ caseId: String(caseId) });
    setCaseSearchResults([]);
    setCaseSearchMessage("");
    setPartsStep(1);
  }

  function resetUsedForm() {
    setUsedForm((prev) => ({
      ...initialUsedForm,
      case_id: prev.case_id,
      used_by_user_id:
        partsCase?.assigned_technician_id || prev.used_by_user_id || ""
    }));

    setPartsStep(1);
  }

  function resetCatalogForm() {
    setCatalogForm({
      ...initialCatalogForm,
      compatible_product_type_id: partsCase?.product_type_id || "",
      compatible_model_id: partsCase?.model_id || ""
    });
    setEditingPartId(null);
  }

  function startEditPart(part) {
    setCatalogForm({
      part_category_id: part.part_category_id || "",
      part_name: part.part_name || "",
      part_code: part.part_code || "",
      compatible_product_type_id: part.compatible_product_type_id || "",
      compatible_model_id: part.compatible_model_id || "",
      unit_cost: part.unit_cost || "0.00",
      current_stock_qty: part.current_stock_qty || 0,
      minimum_stock_qty: part.minimum_stock_qty || 0
    });

    setEditingPartId(part.part_id);
  }

  function validateStep(step) {
    if (!partsCase) {
      setError("Open a case before recording parts used.");
      return false;
    }

    if (step === 1) {
      if (!usedForm.part_id) {
        setError("Select the part used.");
        return false;
      }
    }

    if (step === 2) {
      if (!usedForm.quantity_used || Number(usedForm.quantity_used) <= 0) {
        setError("Quantity used must be greater than zero.");
        return false;
      }

      if (!usedForm.used_by_user_id) {
        setError("Select who used the part.");
        return false;
      }

      if (selectedPart && stockPreview.after < 0) {
        setError(
          `Not enough stock for ${selectedPart.part_name}. Available stock: ${selectedPart.current_stock_qty}.`
        );
        return false;
      }
    }

    setError("");
    return true;
  }

  function goToNextStep() {
    if (!validateStep(partsStep)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setPartsStep((prev) => Math.min(4, prev + 1));
  }

  async function handleCatalogSubmit(event) {
    event.preventDefault();

    try {
      setSavingCatalog(true);
      setError("");
      setSuccess("");

      if (editingPartId) {
        await updatePartCatalogItem(editingPartId, catalogForm);
        setSuccess("Part updated successfully.");
      } else {
        await createPartCatalogItem(catalogForm);
        setSuccess("Part added to catalog successfully.");
      }

      resetCatalogForm();
      await loadLookups();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not save part catalog item."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingCatalog(false);
    }
  }

  async function handleTogglePartStatus(part) {
    const nextActive = !isTrue(part.is_active);

    const confirmed = window.confirm(
      nextActive
        ? `Activate ${part.part_name}? It will be available for future parts usage.`
        : `Deactivate ${part.part_name}? Existing case history will remain safe, but it will no longer appear in active part selections.`
    );

    if (!confirmed) return;

    try {
      setSavingCatalog(true);
      setError("");
      setSuccess("");

      await updatePartCatalogStatus(part.part_id, nextActive);
      await loadLookups();

      setSuccess(
        nextActive
          ? "Part activated successfully."
          : "Part deactivated successfully."
      );
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update part status.");
    } finally {
      setSavingCatalog(false);
    }
  }

  async function handleUsedSubmit(event) {
    event.preventDefault();

    if (!validateStep(1) || !validateStep(2)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      setSavingUsed(true);
      setError("");
      setSuccess("");

      const result = await recordPartUsed(usedForm);
      setSuccess(result.message || "Part usage recorded successfully.");

      resetUsedForm();

      await loadLookups();
      await loadPartsCase(usedForm.case_id);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not record part usage."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingUsed(false);
    }
  }

  return (
    <div className="form-page parts-page">
      <div className="form-page-header parts-hero">
        <div>
          <span className="section-kicker">Parts Audit Trail</span>
          <h2>Parts Used</h2>
          <p>Search for a case and record spare parts used during repair.</p>
        </div>
      </div>

      {success && (
        <div className="alert alert-success app-alert">
          <strong>Success.</strong>
          <div>{success}</div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <section className="parts-search-card">
        <div>
          <span className="section-kicker">Find Case</span>
          <h3>Search case, customer, or device</h3>
          <p>Search by reference, serial number, customer, phone, email, or case ID.</p>
        </div>

        <form onSubmit={handleSearchCases} className="parts-search-row">
          <input
            className="form-control"
            value={caseSearch}
            onChange={(event) => setCaseSearch(event.target.value)}
            placeholder="Search reference, serial, customer, phone, email..."
          />

          <button
            type="submit"
            className="btn btn-primary app-btn-primary"
            disabled={searchingCases}
          >
            {searchingCases ? "Searching..." : "Search"}
          </button>

          <Link to="/cases" className="btn btn-outline-secondary app-btn-secondary">
            Cases List
          </Link>
        </form>

        {caseSearchMessage && (
          <p className="parts-search-message">{caseSearchMessage}</p>
        )}

        {caseSearchResults.length > 0 && (
          <div className="parts-search-results">
            {caseSearchResults.map((item) => (
              <PartsCaseSearchResult
                key={item.case_id}
                item={item}
                onOpen={openCase}
              />
            ))}
          </div>
        )}
      </section>

      {loadingLookups || loadingCase ? (
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          {loadingLookups ? "Loading parts setup..." : "Loading case..."}
        </div>
      ) : null}

      {!partsCase && !loadingCase && (
        <section className="parts-empty-card">
          <span className="section-kicker">No Case Selected</span>
          <h2>Search and open a case</h2>
          <p>
            Once a case is opened, you can select a compatible part, record stock
            usage, and review previous parts used.
          </p>
        </section>
      )}

      {partsCase && (
        <>
          <section className="repair-case-summary parts-case-summary">
            <div>
              <span className="section-kicker">Selected Case</span>
              <h3>{partsCase.case_number}</h3>

              <div className="case-detail-hero-meta">
                <span
                  className={getStatusClass(
                    partsCase.is_open_status,
                    partsCase.is_final_status
                  )}
                >
                  {partsCase.current_status}
                </span>

                <span className={getPriorityClass(partsCase.priority)}>
                  {partsCase.priority}
                </span>

                {isTrue(partsCase.is_repeat_return) && (
                  <span className="repeat-badge">Repeat return</span>
                )}

                {isTrue(partsCase.is_overdue) && (
                  <span className="overdue-badge">Overdue</span>
                )}
              </div>
            </div>

            <div className="repair-summary-grid">
              <SummaryTile
                label="Customer"
                value={partsCase.customer_name}
                helper={partsCase.customer_phone || "No phone"}
              />

              <SummaryTile
                label="Device"
                value={partsCase.serial_number}
                helper={buildDeviceLabel(partsCase)}
              />

              <SummaryTile
                label="Technician"
                value={fallback(partsCase.assigned_technician_name, "Not assigned")}
                helper="Current assignment"
              />

              <SummaryTile
                label="Parts Used"
                value={`${partsCase.parts_used_count || 0} record(s)`}
                helper={
                  partsCase.latest_part_used
                    ? `Latest: ${partsCase.latest_part_used}`
                    : "No parts yet"
                }
              />
            </div>
          </section>

          <form onSubmit={handleUsedSubmit} className="parts-wizard-card">
            <div className="parts-wizard-header">
              <div>
                <span className="section-kicker">Record Part Used</span>
                <h3>Capture stock used on this case</h3>
                <p>Select the part, confirm stock impact, then save the record.</p>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={resetUsedForm}
                disabled={savingUsed}
              >
                Clear
              </button>
            </div>

            <PartsStepNav currentStep={partsStep} onStepChange={setPartsStep} />

            <div className="parts-wizard-summary">
              <SummaryTile
                label="Selected Part"
                value={selectedPart?.part_name || "Not selected"}
                helper={selectedPart?.part_code || selectedPart?.part_category_name || ""}
              />

              <SummaryTile
                label="Quantity"
                value={usedForm.quantity_used}
                helper={selectedPart ? `Stock after: ${stockPreview.after}` : "No part selected"}
              />

              <SummaryTile
                label="Used By"
                value={selectedUser?.full_name || "Not selected"}
                helper={selectedUser?.role_name || ""}
              />

              <SummaryTile
                label="Status"
                value={selectedStatus?.status_name || "Keep current"}
                helper={usedForm.covered_by_warranty ? "Warranty covered" : "Not warranty marked"}
              />
            </div>

            {partsStep === 1 && (
              <section className="parts-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 1 — Select Part</h3>
                    <p>Search active parts and choose the correct component.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field form-field-wide">
                    <label>Search Parts</label>
                    <input
                      className="form-control"
                      value={partSearch}
                      onChange={(event) => setPartSearch(event.target.value)}
                      placeholder="Search by part name, code, or category..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label className="parts-compatible-toggle">
                      <input
                        type="checkbox"
                        className="form-check-input me-2"
                        checked={showCompatibleOnly}
                        onChange={(event) =>
                          setShowCompatibleOnly(event.target.checked)
                        }
                      />
                      Show compatible parts only
                    </label>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Part *</label>
                    <select
                      className="form-select"
                      value={usedForm.part_id}
                      onChange={(event) =>
                        updateUsedForm("part_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select part</option>
                      {filteredParts.map((part) => (
                        <option key={part.part_id} value={part.part_id}>
                          {part.part_name}
                          {part.part_code ? ` (${part.part_code})` : ""}
                          {` • Stock: ${part.current_stock_qty}`}
                        </option>
                      ))}
                    </select>

                    {filteredParts.length === 0 && (
                      <small className="field-helper">
                        No matching active parts found. Open the catalog section
                        below to add or activate a part.
                      </small>
                    )}
                  </div>
                </div>

                {selectedPart && (
                  <div className="parts-selected-card">
                    <SummaryTile
                      label="Selected Part"
                      value={selectedPart.part_name}
                      helper={`${selectedPart.part_category_name}${
                        selectedPart.part_code ? ` • ${selectedPart.part_code}` : ""
                      }`}
                    />

                    <SummaryTile
                      label="Stock"
                      value={selectedPart.current_stock_qty}
                      helper={`Minimum: ${selectedPart.minimum_stock_qty}`}
                    />

                    <SummaryTile
                      label="Unit Cost"
                      value={formatMoney(selectedPart.unit_cost)}
                      helper="For audit only"
                    />

                    <SummaryTile
                      label="Compatibility"
                      value={
                        selectedPart.compatible_product_type_name ||
                        "Any product type"
                      }
                      helper={
                        selectedPart.compatible_model_name ||
                        "Any Felicity model"
                      }
                    />
                  </div>
                )}
              </section>
            )}

            {partsStep === 2 && (
              <section className="parts-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 2 — Quantity and Staff</h3>
                    <p>Confirm quantity, stock impact, staff member, and warranty.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Quantity Used *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={usedForm.quantity_used}
                      onChange={(event) =>
                        updateUsedForm("quantity_used", event.target.value)
                      }
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Used By *</label>
                    <select
                      className="form-select"
                      value={usedForm.used_by_user_id}
                      onChange={(event) =>
                        updateUsedForm("used_by_user_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select user</option>
                      {lookups.users.map((user) => (
                        <option key={user.user_id} value={user.user_id}>
                          {user.full_name} - {user.role_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field form-field-wide">
                    <label className="parts-compatible-toggle">
                      <input
                        type="checkbox"
                        className="form-check-input me-2"
                        checked={usedForm.covered_by_warranty}
                        onChange={(event) =>
                          updateUsedForm(
                            "covered_by_warranty",
                            event.target.checked
                          )
                        }
                      />
                      Covered by warranty
                    </label>
                  </div>
                </div>

                {selectedPart && (
                  <div
                    className={`parts-stock-preview ${
                      stockPreview.after < 0
                        ? "danger"
                        : stockPreview.after <=
                            numberValue(selectedPart.minimum_stock_qty)
                          ? "warning"
                          : "good"
                    }`}
                  >
                    <SummaryTile
                      label="Current Stock"
                      value={stockPreview.current}
                      helper={selectedPart.part_name}
                    />

                    <SummaryTile
                      label="Quantity Used"
                      value={stockPreview.quantity}
                      helper="Will be deducted"
                    />

                    <SummaryTile
                      label="Stock After Save"
                      value={stockPreview.after}
                      helper={stockPreview.warning}
                    />
                  </div>
                )}
              </section>
            )}

            {partsStep === 3 && (
              <section className="parts-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 3 — Reason and Status</h3>
                    <p>Add the reason and optionally update the case status.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Update Case Status</label>
                    <select
                      className="form-select"
                      value={usedForm.new_status_id}
                      onChange={(event) =>
                        updateUsedForm("new_status_id", event.target.value)
                      }
                    >
                      <option value="">Keep current status</option>
                      {suggestedStatuses.map((status) => (
                        <option key={status.status_id} value={status.status_id}>
                          {status.status_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Usage Reason</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={usedForm.usage_reason}
                      onChange={(event) =>
                        updateUsedForm("usage_reason", event.target.value)
                      }
                      placeholder="Why was this part used? e.g. blown fuse, damaged BMS, failed control card..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Status Remarks</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      value={usedForm.status_remarks}
                      onChange={(event) =>
                        updateUsedForm("status_remarks", event.target.value)
                      }
                      placeholder="Optional remarks if changing the case status..."
                    />
                  </div>
                </div>
              </section>
            )}

            {partsStep === 4 && (
              <section className="parts-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 4 — Review and Save</h3>
                    <p>Confirm the stock movement before recording the part used.</p>
                  </div>
                </div>

                <div className="parts-review-grid">
                  <SummaryTile
                    label="Case"
                    value={partsCase.case_number}
                    helper={partsCase.customer_name}
                  />

                  <SummaryTile
                    label="Part"
                    value={selectedPart?.part_name || "Not selected"}
                    helper={selectedPart?.part_code || selectedPart?.part_category_name}
                  />

                  <SummaryTile
                    label="Quantity"
                    value={usedForm.quantity_used}
                    helper={`Stock after: ${selectedPart ? stockPreview.after : "—"}`}
                  />

                  <SummaryTile
                    label="Used By"
                    value={selectedUser?.full_name || "Not selected"}
                    helper={usedForm.covered_by_warranty ? "Warranty covered" : "Not warranty marked"}
                  />

                  <SummaryTile
                    label="Status"
                    value={selectedStatus?.status_name || "Keep current"}
                    helper="Optional update"
                  />

                  <SummaryTile
                    label="Reason"
                    value={usedForm.usage_reason || "No reason added"}
                    helper="Audit note"
                  />
                </div>
              </section>
            )}

            <div className="parts-wizard-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={() => setPartsStep((prev) => Math.max(1, prev - 1))}
                disabled={partsStep === 1 || savingUsed}
              >
                Back
              </button>

              {partsStep < 4 ? (
                <button
                  type="button"
                  className="btn btn-primary app-btn-primary"
                  onClick={goToNextStep}
                  disabled={savingUsed}
                >
                  Next
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary app-btn-primary"
                  disabled={savingUsed}
                >
                  {savingUsed ? "Saving Part Usage..." : "Record Part Used"}
                </button>
              )}
            </div>
          </form>

          <section className="parts-support-stack">
            <CollapsiblePanel
              title="Parts Used on This Case"
              subtitle="Parts already recorded against the selected case."
              count={partsUsed.length}
              defaultOpen={false}
            >
              {partsUsed.length === 0 ? (
                <div className="detail-empty-state">
                  No parts have been recorded for this case yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Part</th>
                        <th>Qty</th>
                        <th>Used By</th>
                        <th>Warranty</th>
                        <th>Reason</th>
                      </tr>
                    </thead>

                    <tbody>
                      {partsUsed.map((item) => (
                        <tr key={item.case_part_id}>
                          <td>{formatDateTime(item.created_at)}</td>
                          <td>
                            <strong>{item.part_name}</strong>
                            <div className="muted-small">
                              {item.part_category_name}
                              {item.part_code ? ` • ${item.part_code}` : ""}
                            </div>
                          </td>
                          <td>{item.quantity_used}</td>
                          <td>{fallback(item.used_by_name)}</td>
                          <td>
                            <span
                              className={
                                isTrue(item.covered_by_warranty)
                                  ? "warranty-yes"
                                  : "warranty-no"
                              }
                            >
                              {isTrue(item.covered_by_warranty) ? "Yes" : "No"}
                            </span>
                          </td>
                          <td>{fallback(item.usage_reason)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Stock Transactions"
              subtitle="Stock movements created from this case."
              count={stockTransactions.length}
              defaultOpen={false}
            >
              {stockTransactions.length === 0 ? (
                <div className="detail-empty-state">
                  No stock transactions recorded for this case yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Part</th>
                        <th>Type</th>
                        <th>Qty</th>
                        <th>By</th>
                      </tr>
                    </thead>

                    <tbody>
                      {stockTransactions.map((item) => (
                        <tr key={item.transaction_id}>
                          <td>{formatDateTime(item.created_at)}</td>
                          <td>
                            <strong>{item.part_name}</strong>
                            <div className="muted-small">
                              {item.part_code || "No code"}
                            </div>
                          </td>
                          <td>{item.transaction_type}</td>
                          <td>{item.quantity}</td>
                          <td>{fallback(item.performed_by_name)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Parts Catalog / Manage Parts"
              subtitle="Add, edit, activate, or deactivate spare parts."
              count={lookups.partsCatalog.length}
              defaultOpen={false}
            >
              <form onSubmit={handleCatalogSubmit} className="parts-catalog-form">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>{editingPartId ? "Edit Part" : "Add Part to Catalog"}</h3>
                    <p>
                      Maintain spare parts that can later be selected for repair cases.
                    </p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Part Category *</label>
                    <select
                      className="form-select"
                      value={catalogForm.part_category_id}
                      onChange={(event) =>
                        updateCatalogForm("part_category_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select category</option>
                      {lookups.partCategories.map((category) => (
                        <option
                          key={category.part_category_id}
                          value={category.part_category_id}
                        >
                          {category.part_category_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Part Name *</label>
                    <input
                      className="form-control"
                      value={catalogForm.part_name}
                      onChange={(event) =>
                        updateCatalogForm("part_name", event.target.value)
                      }
                      placeholder="e.g. BMS Board 16S"
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Part Code</label>
                    <input
                      className="form-control"
                      value={catalogForm.part_code}
                      onChange={(event) =>
                        updateCatalogForm("part_code", event.target.value)
                      }
                      placeholder="Optional unique part code"
                    />
                  </div>

                  <div className="form-field">
                    <label>Unit Cost</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-control"
                      value={catalogForm.unit_cost}
                      onChange={(event) =>
                        updateCatalogForm("unit_cost", event.target.value)
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label>Current Stock Qty</label>
                    <input
                      type="number"
                      className="form-control"
                      value={catalogForm.current_stock_qty}
                      onChange={(event) =>
                        updateCatalogForm("current_stock_qty", event.target.value)
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label>Minimum Stock Qty</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      value={catalogForm.minimum_stock_qty}
                      onChange={(event) =>
                        updateCatalogForm("minimum_stock_qty", event.target.value)
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label>Compatible Product Type</label>
                    <select
                      className="form-select"
                      value={catalogForm.compatible_product_type_id}
                      onChange={(event) => {
                        updateCatalogForm(
                          "compatible_product_type_id",
                          event.target.value
                        );
                        updateCatalogForm("compatible_model_id", "");
                      }}
                    >
                      <option value="">Any product type</option>
                      {lookups.productTypes.map((type) => (
                        <option
                          key={type.product_type_id}
                          value={type.product_type_id}
                        >
                          {type.product_type_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Compatible Model</label>
                    <select
                      className="form-select"
                      value={catalogForm.compatible_model_id}
                      onChange={(event) =>
                        updateCatalogForm("compatible_model_id", event.target.value)
                      }
                    >
                      <option value="">Any Felicity model</option>
                      {compatibleModelsForCatalog.map((model) => (
                        <option key={model.model_id} value={model.model_id}>
                          {model.model_name}
                          {model.capacity_rating ? ` - ${model.capacity_rating}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-actions compact">
                  {editingPartId && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary app-btn-secondary"
                      onClick={resetCatalogForm}
                      disabled={savingCatalog}
                    >
                      Cancel Edit
                    </button>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary app-btn-primary"
                    disabled={savingCatalog}
                  >
                    {savingCatalog
                      ? "Saving Part..."
                      : editingPartId
                        ? "Save Part"
                        : "Add Part"}
                  </button>
                </div>
              </form>

              <div className="parts-catalog-divider" />

              {lookups.partsCatalog.length === 0 ? (
                <div className="detail-empty-state">
                  No parts have been added to the catalog yet.
                </div>
              ) : (
                <div className="table-responsive parts-catalog-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>Category</th>
                        <th>Compatibility</th>
                        <th>Cost</th>
                        <th>Stock</th>
                        <th>Status</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {lookups.partsCatalog.map((part) => (
                        <tr key={part.part_id}>
                          <td>
                            <strong>{part.part_name}</strong>
                            <div className="muted-small">
                              {part.part_code || "No code"}
                            </div>
                          </td>

                          <td>{part.part_category_name}</td>

                          <td>
                            <div>
                              {part.compatible_product_type_name ||
                                "Any product type"}
                            </div>
                            <div className="muted-small">
                              {part.compatible_model_name || "Any Felicity model"}
                            </div>
                          </td>

                          <td>{formatMoney(part.unit_cost)}</td>

                          <td>
                            <span className={stockClass(part)}>
                              {part.current_stock_qty}
                            </span>
                            <div className="muted-small">
                              Minimum: {part.minimum_stock_qty}
                            </div>
                          </td>

                          <td>
                            <span
                              className={`status-pill ${
                                isTrue(part.is_active) ? "active" : "inactive"
                              }`}
                            >
                              {isTrue(part.is_active) ? "Active" : "Inactive"}
                            </span>
                          </td>

                          <td className="text-end">
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => startEditPart(part)}
                                disabled={savingCatalog}
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => handleTogglePartStatus(part)}
                                disabled={savingCatalog}
                              >
                                {isTrue(part.is_active)
                                  ? "Deactivate"
                                  : "Activate"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsiblePanel>
          </section>
        </>
      )}
    </div>
  );
}