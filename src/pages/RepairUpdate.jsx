import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  createRepairAction,
  getRepairCase,
  getRepairLookups,
  searchRepairCases
} from "../services/repairService";

const initialRepairForm = {
  case_id: "",
  technician_id: "",
  action_type_id: "",
  fault_found: "",
  work_done: "",
  firmware_version_before: "",
  firmware_version_after: "",
  repair_result: "Pending",
  started_at: "",
  completed_at: "",
  new_status_id: "",
  status_remarks: "",
  fault_category_id: "",
  fault_notes: ""
};

const repairSteps = [
  {
    number: 1,
    title: "Technician",
    helper: "Who did the work"
  },
  {
    number: 2,
    title: "Diagnosis",
    helper: "Fault and category"
  },
  {
    number: 3,
    title: "Work Done",
    helper: "Repair notes"
  },
  {
    number: 4,
    title: "Result",
    helper: "Outcome and status"
  },
  {
    number: 5,
    title: "Review",
    helper: "Confirm and save"
  }
];

function isTrue(value) {
  return value === true || value === 1 || value === "1";
}

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

function fallback(value, emptyText = "—") {
  if (value === undefined || value === null || value === "") return emptyText;
  return value;
}

function numberValue(value) {
  const result = Number(value || 0);
  return Number.isNaN(result) ? 0 : result;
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

function toDateTimeLocal(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function getPriorityClass(priority) {
  const normalized = normalizeText(priority);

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

function buildDeviceLabel(repairCase) {
  return [
    repairCase?.product_type_name,
    repairCase?.brand_name,
    repairCase?.model_name,
    repairCase?.capacity_rating
  ]
    .filter(Boolean)
    .join(" • ");
}

function findStatusByTerms(statuses, terms) {
  return statuses.find((status) => {
    const name = normalizeText(status.status_name);
    return terms.some((term) => name.includes(normalizeText(term)));
  });
}

function getSuggestedStatus(caseStatuses, repairForm) {
  const result = normalizeText(repairForm.repair_result);
  const firmwareChanged =
    repairForm.firmware_version_before || repairForm.firmware_version_after;

  if (result === "repaired") {
    return (
      findStatusByTerms(caseStatuses, ["qc pending", "quality", "qc"]) ||
      findStatusByTerms(caseStatuses, ["ready"])
    );
  }

  if (result === "failed") {
    return (
      findStatusByTerms(caseStatuses, ["under repair"]) ||
      findStatusByTerms(caseStatuses, ["awaiting parts"])
    );
  }

  if (result === "irreparable") {
    return (
      findStatusByTerms(caseStatuses, ["irreparable"]) ||
      findStatusByTerms(caseStatuses, ["customer notified"])
    );
  }

  if (result === "swap required") {
    return (
      findStatusByTerms(caseStatuses, ["swap"]) ||
      findStatusByTerms(caseStatuses, ["awaiting parts"])
    );
  }

  if (result === "no fault found") {
    return (
      findStatusByTerms(caseStatuses, ["qc pending", "qc"]) ||
      findStatusByTerms(caseStatuses, ["ready"])
    );
  }

  if (firmwareChanged) {
    return (
      findStatusByTerms(caseStatuses, ["firmware"]) ||
      findStatusByTerms(caseStatuses, ["qc pending", "qc"])
    );
  }

  return null;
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

function RepairSearchResult({ item, onOpen }) {
  return (
    <article className="repair-search-result">
      <div>
        <div className="repair-search-result-top">
          <strong>{item.case_number}</strong>
          <span>{item.current_status}</span>

          {Number(item.repair_actions_count || 0) > 0 && (
            <em>{item.repair_actions_count} repair record(s)</em>
          )}

          {isTrue(item.is_overdue) && <em className="danger">Overdue</em>}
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
          Latest repair: {item.latest_repair_action || "None"} · Result:{" "}
          {item.latest_repair_result || "Not recorded"}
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

function RepairStepNav({ currentStep, onStepChange }) {
  return (
    <div className="repair-wizard-nav">
      {repairSteps.map((step) => (
        <button
          type="button"
          key={step.number}
          className={`repair-wizard-step ${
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
    <section className={`repair-collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="repair-collapsible-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="repair-collapsible-title">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="repair-collapsible-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="repair-collapsible-body">{children}</div>}
    </section>
  );
}

function ReadinessChecklist({ repairCase, repairForm }) {
  const checks = [
    {
      label: "Case selected",
      done: Boolean(repairCase?.case_id)
    },
    {
      label: "Technician selected",
      done: Boolean(repairForm.technician_id)
    },
    {
      label: "Action type selected",
      done: Boolean(repairForm.action_type_id)
    },
    {
      label: "Diagnosis captured",
      done: Boolean(repairForm.fault_found || repairForm.fault_category_id)
    },
    {
      label: "Work done captured",
      done: Boolean(repairForm.work_done)
    },
    {
      label: "Result selected",
      done: Boolean(repairForm.repair_result)
    }
  ];

  return (
    <section className="repair-readiness-card">
      <div>
        <span className="section-kicker">Repair Readiness</span>
        <h3>Final repair checklist</h3>
      </div>

      <div className="repair-readiness-grid">
        {checks.map((check) => (
          <span key={check.label} className={check.done ? "done" : ""}>
            {check.done ? "✓" : "○"} {check.label}
          </span>
        ))}
      </div>
    </section>
  );
}

export default function RepairUpdate() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [lookups, setLookups] = useState({
    technicians: [],
    actionTypes: [],
    faultCategories: [],
    caseStatuses: [],
    repairResults: []
  });

  const [repairCase, setRepairCase] = useState(null);
  const [repairActions, setRepairActions] = useState([]);
  const [caseFaults, setCaseFaults] = useState([]);

  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState([]);
  const [caseSearchMessage, setCaseSearchMessage] = useState("");
  const [searchingCases, setSearchingCases] = useState(false);

  const [repairForm, setRepairForm] = useState({
    ...initialRepairForm,
    case_id: queryCaseId,
    started_at: toDateTimeLocal(new Date())
  });

  const [repairStep, setRepairStep] = useState(1);
  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingCase, setLoadingCase] = useState(false);
  const [savingRepair, setSavingRepair] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadLookups() {
    try {
      setLoadingLookups(true);
      setError("");

      const data = await getRepairLookups();
      setLookups(data);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load repair lookup data."
      );
    } finally {
      setLoadingLookups(false);
    }
  }

  async function loadRepairCase(caseId) {
    if (!caseId) return;

    try {
      setLoadingCase(true);
      setError("");
      setSuccess("");

      const data = await getRepairCase(caseId);

      setRepairCase(data.case);
      setRepairActions(data.repairActions || []);
      setCaseFaults(data.caseFaults || []);

      setRepairForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        technician_id:
          prev.technician_id || data.case.assigned_technician_id || ""
      }));
    } catch (err) {
      setRepairCase(null);
      setRepairActions([]);
      setCaseFaults([]);
      setError(
        err?.response?.data?.message ||
          "Could not load this case for repair update."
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
      setRepairForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      loadRepairCase(queryCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCaseId]);

  const selectedTechnician = useMemo(() => {
    return lookups.technicians.find(
      (technician) =>
        Number(technician.user_id) === Number(repairForm.technician_id)
    );
  }, [lookups.technicians, repairForm.technician_id]);

  const selectedActionType = useMemo(() => {
    return lookups.actionTypes.find(
      (type) => Number(type.action_type_id) === Number(repairForm.action_type_id)
    );
  }, [lookups.actionTypes, repairForm.action_type_id]);

  const selectedFaultCategory = useMemo(() => {
    return lookups.faultCategories.find(
      (category) =>
        Number(category.fault_category_id) ===
        Number(repairForm.fault_category_id)
    );
  }, [lookups.faultCategories, repairForm.fault_category_id]);

  const selectedStatus = useMemo(() => {
    return lookups.caseStatuses.find(
      (status) => Number(status.status_id) === Number(repairForm.new_status_id)
    );
  }, [lookups.caseStatuses, repairForm.new_status_id]);

  const suggestedStatus = useMemo(() => {
    return getSuggestedStatus(lookups.caseStatuses, repairForm);
  }, [lookups.caseStatuses, repairForm]);

  const firmwareChanged = useMemo(() => {
    return Boolean(
      repairForm.firmware_version_before || repairForm.firmware_version_after
    );
  }, [repairForm.firmware_version_before, repairForm.firmware_version_after]);

  function updateRepairForm(field, value) {
    setRepairForm((prev) => ({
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

      const data = await searchRepairCases(query);
      const results = data?.cases || [];

      setCaseSearchResults(results);

      if (results.length === 0) {
        setCaseSearchMessage("No matching repair cases found.");
      }
    } catch (err) {
      setCaseSearchResults([]);
      setCaseSearchMessage("");
      setError(
        err?.response?.data?.message ||
          "Could not search repair cases. Please try again."
      );
    } finally {
      setSearchingCases(false);
    }
  }

  function openCase(caseId) {
    setSearchParams({ caseId: String(caseId) });
    setCaseSearchResults([]);
    setCaseSearchMessage("");
    setRepairStep(1);
  }

  function resetRepairForm() {
    setRepairForm((prev) => ({
      ...initialRepairForm,
      case_id: prev.case_id,
      technician_id:
        repairCase?.assigned_technician_id || prev.technician_id || "",
      started_at: toDateTimeLocal(new Date())
    }));

    setRepairStep(1);
  }

  function validateStep(step) {
    if (!repairCase) {
      setError("Open a case before recording repair work.");
      return false;
    }

    if (isTrue(repairCase.is_final_status)) {
      setError("This case is already final/closed. Repair updates are disabled.");
      return false;
    }

    if (step === 1) {
      if (!repairForm.technician_id) {
        setError("Select the technician who performed the repair work.");
        return false;
      }

      if (!repairForm.action_type_id) {
        setError("Select the repair action type.");
        return false;
      }
    }

    if (step === 3) {
      if (!repairForm.work_done.trim()) {
        setError("Capture the work done before continuing.");
        return false;
      }
    }

    if (step === 4) {
      if (!repairForm.repair_result) {
        setError("Select the repair result.");
        return false;
      }
    }

    setError("");
    return true;
  }

  function goToNextStep() {
    if (!validateStep(repairStep)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setRepairStep((prev) => Math.min(5, prev + 1));
  }

  async function handleRepairSubmit(event) {
    event.preventDefault();

    if (!validateStep(1) || !validateStep(3) || !validateStep(4)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      setSavingRepair(true);
      setError("");
      setSuccess("");

      const result = await createRepairAction(repairForm);
      setSuccess(result.message || "Repair action recorded successfully.");

      const caseId = repairForm.case_id;
      resetRepairForm();
      await loadRepairCase(caseId);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not record repair action."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingRepair(false);
    }
  }

  return (
    <div className="form-page repair-page">
      <div className="form-page-header repair-hero">
        <div>
          <span className="section-kicker">Technician Repair Update</span>
          <h2>Repair Update</h2>
          <p>
            Search for a case, record diagnosis, repair work, firmware updates,
            fault category, and repair outcome.
          </p>
        </div>

        <div className="record-target-card">
          <span>Records Into</span>
          <strong>Repair Actions</strong>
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

      <section className="repair-search-card">
        <div>
          <span className="section-kicker">Find Case</span>
          <h3>Search case, customer, or device</h3>
          <p>
            Search by reference, serial number, customer, phone, email, or
            internal case ID.
          </p>
        </div>

        <form onSubmit={handleSearchCases} className="repair-search-row">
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
          <p className="repair-search-message">{caseSearchMessage}</p>
        )}

        {caseSearchResults.length > 0 && (
          <div className="repair-search-results">
            {caseSearchResults.map((item) => (
              <RepairSearchResult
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
          {loadingLookups ? "Loading repair setup..." : "Loading case..."}
        </div>
      ) : null}

      {!repairCase && !loadingCase && (
        <section className="repair-empty-card">
          <span className="section-kicker">No Case Selected</span>
          <h2>Open a case to record repair work</h2>
          <p>
            Search above, or go to the Cases List and open repair update from a
            specific case.
          </p>
          <Link to="/cases" className="btn btn-primary app-btn-primary">
            Go to Cases List
          </Link>
        </section>
      )}

      {repairCase && (
        <>
          <section className="repair-case-summary">
            <div>
              <span className="section-kicker">Selected Case</span>
              <h3>{repairCase.case_number}</h3>

              <div className="case-detail-hero-meta">
                <span
                  className={getStatusClass(
                    repairCase.is_open_status,
                    repairCase.is_final_status
                  )}
                >
                  {repairCase.current_status}
                </span>

                <span className={getPriorityClass(repairCase.priority)}>
                  {repairCase.priority}
                </span>

                {isTrue(repairCase.is_repeat_return) && (
                  <span className="repeat-badge">Repeat return</span>
                )}

                {isTrue(repairCase.is_overdue) && (
                  <span className="overdue-badge">Overdue</span>
                )}
              </div>
            </div>

            <div className="repair-summary-grid">
              <SummaryTile
                label="Customer"
                value={repairCase.customer_name}
                helper={repairCase.customer_phone || "No phone"}
              />

              <SummaryTile
                label="Device"
                value={repairCase.serial_number}
                helper={buildDeviceLabel(repairCase)}
              />

              <SummaryTile
                label="Warranty"
                value={repairCase.warranty_status_name}
                helper={`${numberValue(repairCase.case_age_days)} day(s) old`}
              />

              <SummaryTile
                label="Assigned Technician"
                value={repairCase.assigned_technician_name || "Not assigned"}
                helper={repairCase.physical_location || "No location set"}
              />
            </div>
          </section>

          <ReadinessChecklist repairCase={repairCase} repairForm={repairForm} />

          <form onSubmit={handleRepairSubmit} className="repair-wizard-card">
            <div className="repair-wizard-header">
              <div>
                <span className="section-kicker">Record Repair Work</span>
                <h3>Step-by-step repair capture</h3>
                <p>
                  Capture the technician work cleanly, then review before saving.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={resetRepairForm}
                disabled={savingRepair}
              >
                Clear
              </button>
            </div>

            <RepairStepNav
              currentStep={repairStep}
              onStepChange={setRepairStep}
            />

            <div className="repair-wizard-summary">
              <SummaryTile
                label="Technician"
                value={selectedTechnician?.full_name || "Not selected"}
                helper={selectedTechnician?.role_name || ""}
              />

              <SummaryTile
                label="Action Type"
                value={selectedActionType?.action_type_name || "Not selected"}
                helper={selectedActionType?.description || ""}
              />

              <SummaryTile
                label="Fault Category"
                value={
                  selectedFaultCategory?.fault_category_name || "Not selected"
                }
                helper={firmwareChanged ? "Firmware change captured" : ""}
              />

              <SummaryTile
                label="Result"
                value={repairForm.repair_result}
                helper={selectedStatus?.status_name || "No status update"}
              />
            </div>

            {repairStep === 1 && (
              <section className="repair-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 1 — Technician and Action</h3>
                    <p>Select who worked on the device and the repair action type.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Technician *</label>
                    <select
                      className="form-select"
                      value={repairForm.technician_id}
                      onChange={(event) =>
                        updateRepairForm("technician_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select technician</option>
                      {lookups.technicians.map((technician) => (
                        <option
                          key={technician.user_id}
                          value={technician.user_id}
                        >
                          {technician.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Repair Action Type *</label>
                    <select
                      className="form-select"
                      value={repairForm.action_type_id}
                      onChange={(event) =>
                        updateRepairForm("action_type_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select action type</option>
                      {lookups.actionTypes.map((type) => (
                        <option
                          key={type.action_type_id}
                          value={type.action_type_id}
                        >
                          {type.action_type_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Started At</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={repairForm.started_at}
                      onChange={(event) =>
                        updateRepairForm("started_at", event.target.value)
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label>Completed At</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={repairForm.completed_at}
                      onChange={(event) =>
                        updateRepairForm("completed_at", event.target.value)
                      }
                    />
                  </div>
                </div>
              </section>
            )}

            {repairStep === 2 && (
              <section className="repair-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 2 — Diagnosis and Fault</h3>
                    <p>Capture what was found and optionally classify the fault.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Fault Category</label>
                    <select
                      className="form-select"
                      value={repairForm.fault_category_id}
                      onChange={(event) =>
                        updateRepairForm("fault_category_id", event.target.value)
                      }
                    >
                      <option value="">No category selected</option>
                      {lookups.faultCategories.map((category) => (
                        <option
                          key={category.fault_category_id}
                          value={category.fault_category_id}
                        >
                          {category.fault_category_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Fault Found / Diagnosis</label>
                    <textarea
                      className="form-control"
                      rows="4"
                      value={repairForm.fault_found}
                      onChange={(event) =>
                        updateRepairForm("fault_found", event.target.value)
                      }
                      placeholder="What fault was found during diagnosis?"
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Fault Notes</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={repairForm.fault_notes}
                      onChange={(event) =>
                        updateRepairForm("fault_notes", event.target.value)
                      }
                      placeholder="Optional notes for the selected fault category..."
                    />
                  </div>
                </div>
              </section>
            )}

            {repairStep === 3 && (
              <section className="repair-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 3 — Work Done and Firmware</h3>
                    <p>Record the actual repair work performed on the machine.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field form-field-wide">
                    <label>Work Done *</label>
                    <textarea
                      className="form-control"
                      rows="5"
                      value={repairForm.work_done}
                      onChange={(event) =>
                        updateRepairForm("work_done", event.target.value)
                      }
                      placeholder="What repair work was completed? Include parts fitted, board changes, cleaning, testing, firmware work, etc."
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Firmware Before</label>
                    <input
                      className="form-control"
                      value={repairForm.firmware_version_before}
                      onChange={(event) =>
                        updateRepairForm(
                          "firmware_version_before",
                          event.target.value
                        )
                      }
                      placeholder="Example: V1.0.3"
                    />
                  </div>

                  <div className="form-field">
                    <label>Firmware After</label>
                    <input
                      className="form-control"
                      value={repairForm.firmware_version_after}
                      onChange={(event) =>
                        updateRepairForm(
                          "firmware_version_after",
                          event.target.value
                        )
                      }
                      placeholder="Example: V1.0.8"
                    />
                  </div>
                </div>
              </section>
            )}

            {repairStep === 4 && (
              <section className="repair-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 4 — Result and Status</h3>
                    <p>
                      Select the repair result and optionally move the case to the
                      next workflow status.
                    </p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Repair Result *</label>
                    <select
                      className="form-select"
                      value={repairForm.repair_result}
                      onChange={(event) =>
                        updateRepairForm("repair_result", event.target.value)
                      }
                      required
                    >
                      {lookups.repairResults.map((result) => (
                        <option key={result} value={result}>
                          {result}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Update Case Status</label>
                    <select
                      className="form-select"
                      value={repairForm.new_status_id}
                      onChange={(event) =>
                        updateRepairForm("new_status_id", event.target.value)
                      }
                    >
                      <option value="">Keep current status</option>
                      {lookups.caseStatuses.map((status) => (
                        <option key={status.status_id} value={status.status_id}>
                          {status.status_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {suggestedStatus && (
                    <div className="form-field form-field-wide">
                      <div className="repair-suggestion-card">
                        <div>
                          <strong>Suggested next status</strong>
                          <p>
                            Based on this result, consider moving the case to{" "}
                            <b>{suggestedStatus.status_name}</b>.
                          </p>
                        </div>

                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm"
                          onClick={() =>
                            updateRepairForm(
                              "new_status_id",
                              suggestedStatus.status_id
                            )
                          }
                        >
                          Apply Suggestion
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="form-field form-field-wide">
                    <label>Status Remarks</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={repairForm.status_remarks}
                      onChange={(event) =>
                        updateRepairForm("status_remarks", event.target.value)
                      }
                      placeholder="Optional remarks if changing the case status..."
                    />
                  </div>
                </div>
              </section>
            )}

            {repairStep === 5 && (
              <section className="repair-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 5 — Review and Save</h3>
                    <p>Confirm the repair record before saving it.</p>
                  </div>
                </div>

                <div className="repair-review-grid">
                  <SummaryTile
                    label="Case"
                    value={repairCase.case_number}
                    helper={repairCase.customer_name}
                  />

                  <SummaryTile
                    label="Technician"
                    value={selectedTechnician?.full_name || "Not selected"}
                    helper={selectedTechnician?.email || ""}
                  />

                  <SummaryTile
                    label="Action Type"
                    value={selectedActionType?.action_type_name || "Not selected"}
                    helper={selectedActionType?.description || ""}
                  />

                  <SummaryTile
                    label="Fault Category"
                    value={
                      selectedFaultCategory?.fault_category_name ||
                      "No category selected"
                    }
                    helper="Optional classification"
                  />

                  <SummaryTile
                    label="Repair Result"
                    value={repairForm.repair_result}
                    helper={
                      firmwareChanged
                        ? "Firmware information captured"
                        : "No firmware change captured"
                    }
                  />

                  <SummaryTile
                    label="Next Status"
                    value={selectedStatus?.status_name || "Keep current status"}
                    helper="Optional workflow update"
                  />

                  <SummaryTile
                    label="Fault Found"
                    value={repairForm.fault_found || "No diagnosis added"}
                    helper="Diagnosis note"
                  />

                  <SummaryTile
                    label="Work Done"
                    value={repairForm.work_done || "No work done captured"}
                    helper="Repair note"
                  />
                </div>
              </section>
            )}

            <div className="repair-wizard-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={() => setRepairStep((prev) => Math.max(1, prev - 1))}
                disabled={repairStep === 1 || savingRepair}
              >
                Back
              </button>

              {repairStep < 5 ? (
                <button
                  type="button"
                  className="btn btn-primary app-btn-primary"
                  onClick={goToNextStep}
                  disabled={savingRepair}
                >
                  Next
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary app-btn-primary"
                  disabled={savingRepair || isTrue(repairCase.is_final_status)}
                >
                  {savingRepair ? "Saving Repair..." : "Save Repair Action"}
                </button>
              )}
            </div>
          </form>

          <section className="repair-support-stack">
            <CollapsiblePanel
              title="Previous Repair Actions"
              subtitle="Repair records already captured for this case."
              count={repairActions.length}
              defaultOpen={false}
            >
              {repairActions.length === 0 ? (
                <div className="detail-empty-state">
                  No repair actions have been recorded for this case yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Technician</th>
                        <th>Action</th>
                        <th>Result</th>
                        <th>Fault Found</th>
                        <th>Work Done</th>
                      </tr>
                    </thead>

                    <tbody>
                      {repairActions.map((item) => (
                        <tr key={item.repair_action_id}>
                          <td>{formatDateTime(item.created_at)}</td>
                          <td>{fallback(item.technician_name)}</td>
                          <td>
                            <strong>{item.action_type_name}</strong>
                            <div className="muted-small">
                              {item.started_at
                                ? `Started: ${formatDateTime(item.started_at)}`
                                : "No start time"}
                            </div>
                          </td>
                          <td>
                            <span className="repair-result-pill">
                              {item.repair_result}
                            </span>
                          </td>
                          <td>{fallback(item.fault_found)}</td>
                          <td>{fallback(item.work_done)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Fault Categories Logged"
              subtitle="Fault classification history for this case."
              count={caseFaults.length}
              defaultOpen={false}
            >
              {caseFaults.length === 0 ? (
                <div className="detail-empty-state">
                  No fault categories have been logged for this case yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Fault Category</th>
                        <th>Identified By</th>
                        <th>Notes</th>
                      </tr>
                    </thead>

                    <tbody>
                      {caseFaults.map((item) => (
                        <tr key={item.case_fault_id}>
                          <td>{formatDateTime(item.created_at)}</td>
                          <td>
                            <strong>{item.fault_category_name}</strong>
                          </td>
                          <td>{fallback(item.identified_by_name)}</td>
                          <td>{fallback(item.fault_notes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Case Summary"
              subtitle="Original fault description and customer/device details."
              rightLabel={repairCase.current_status}
              defaultOpen={false}
            >
              <div className="repair-case-notes-grid">
                <SummaryTile
                  label="Fault Description"
                  value={repairCase.fault_description}
                  helper="Original intake note"
                />

                <SummaryTile
                  label="Customer Visible Notes"
                  value={repairCase.customer_visible_notes || "No notes"}
                  helper="Notes visible to customer"
                />

                <SummaryTile
                  label="Internal Notes"
                  value={repairCase.internal_notes || "No notes"}
                  helper="Workshop only"
                />

                <SummaryTile
                  label="Expected Completion"
                  value={formatDateTime(repairCase.expected_completion_date)}
                  helper="Target date"
                />
              </div>
            </CollapsiblePanel>
          </section>
        </>
      )}
    </div>
  );
}