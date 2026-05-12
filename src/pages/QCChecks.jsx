import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  createQcCheck,
  getQcCase,
  getQcLookups,
  searchQcCases
} from "../services/qcService";

const initialQcForm = {
  case_id: "",
  qc_by_user_id: "",
  qc_date: "",
  visual_inspection_passed: false,
  safety_check_passed: false,
  load_test_passed: false,
  firmware_verified: false,
  charging_test_passed: "",
  discharging_test_passed: "",
  output_test_passed: "",
  overall_result: "Pending",
  approved_for_release: false,
  qc_notes: "",
  new_status_id: "",
  status_remarks: ""
};

const qcSteps = [
  {
    number: 1,
    title: "QC Details",
    helper: "Inspector, date, and result"
  },
  {
    number: 2,
    title: "Core Tests",
    helper: "Visual, safety, load, firmware"
  },
  {
    number: 3,
    title: "Device Tests",
    helper: "Battery or inverter tests"
  },
  {
    number: 4,
    title: "Notes & Save",
    helper: "Remarks, status, and submit"
  }
];

function nowForDatetimeLocal() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function isTrue(value) {
  return value === true || value === 1 || value === "1";
}

function fallback(value, emptyText = "—") {
  if (value === undefined || value === null || value === "") return emptyText;
  return value;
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

function getQcResultClass(result) {
  const normalized = normalizeText(result);

  if (normalized === "pass") return "qc-result-pill pass";
  if (normalized === "fail") return "qc-result-pill fail";

  return "qc-result-pill pending";
}

function buildDeviceLabel(qcCase) {
  return [qcCase?.product_type_name, qcCase?.model_name]
    .filter(Boolean)
    .join(" ");
}

function isBatteryCase(qcCase) {
  const text = normalizeText(
    `${qcCase?.product_type_name || ""} ${qcCase?.model_name || ""}`
  );

  return text.includes("battery") || text.includes("bess");
}

function isInverterCase(qcCase) {
  const text = normalizeText(
    `${qcCase?.product_type_name || ""} ${qcCase?.model_name || ""}`
  );

  return text.includes("inverter") || text.includes("ivem") || text.includes("solar");
}

function toNullableBool(value) {
  if (value === "" || value === undefined || value === null) return null;
  if (value === true || value === "true" || value === "1" || value === 1) {
    return true;
  }
  if (value === false || value === "false" || value === "0" || value === 0) {
    return false;
  }
  return null;
}

function QcSearchResult({ item, onOpen }) {
  return (
    <article className="qc-search-result">
      <div>
        <div className="qc-search-result-top">
          <strong>{item.case_number}</strong>
          <span>{item.current_status}</span>
          {item.latest_qc_result && <em>{item.latest_qc_result}</em>}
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
          Location: {item.physical_location || "Not set"} · QC checks:{" "}
          {item.qc_count || 0}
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

function TestToggle({ label, checked, onChange, helper }) {
  return (
    <label className={`qc-test-toggle ${checked ? "passed" : ""}`}>
      <input
        type="checkbox"
        className="form-check-input"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{checked ? "✓" : "•"}</span>
      <strong>{label}</strong>
      {helper && <small>{helper}</small>}
    </label>
  );
}

function NullableTestSelect({ label, value, onChange, helper }) {
  return (
    <div className="form-field">
      <label>{label}</label>
      <select
        className="form-select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Not applicable</option>
        <option value="true">Pass</option>
        <option value="false">Fail</option>
      </select>
      {helper && <small className="field-helper">{helper}</small>}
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
    <section className={`qc-collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="qc-collapsible-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="qc-collapsible-title">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="qc-collapsible-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="qc-collapsible-body">{children}</div>}
    </section>
  );
}

function QcStepNav({ currentStep, onStepChange }) {
  return (
    <div className="qc-wizard-nav">
      {qcSteps.map((step) => (
        <button
          type="button"
          key={step.number}
          className={`qc-wizard-step ${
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

export default function QCChecks() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState([]);
  const [caseSearchMessage, setCaseSearchMessage] = useState("");
  const [searchingCases, setSearchingCases] = useState(false);

  const [lookups, setLookups] = useState({
    qcUsers: [],
    caseStatuses: [],
    overallResults: ["Pending", "Pass", "Fail"],
    suggestedStatuses: {
      qcPending: "",
      qcPassed: "",
      qcFailed: "",
      readyForCollection: ""
    }
  });

  const [qcCase, setQcCase] = useState(null);
  const [qcChecks, setQcChecks] = useState([]);

  const [qcForm, setQcForm] = useState({
    ...initialQcForm,
    case_id: queryCaseId,
    qc_date: nowForDatetimeLocal()
  });

  const [qcStep, setQcStep] = useState(1);

  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingCase, setLoadingCase] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isBattery = isBatteryCase(qcCase);
  const isInverter = isInverterCase(qcCase);

  const selectedStatus = useMemo(() => {
    return lookups.caseStatuses.find(
      (status) => Number(status.status_id) === Number(qcForm.new_status_id)
    );
  }, [lookups.caseStatuses, qcForm.new_status_id]);

  const selectedQcUser = useMemo(() => {
    return lookups.qcUsers.find(
      (user) => Number(user.user_id) === Number(qcForm.qc_by_user_id)
    );
  }, [lookups.qcUsers, qcForm.qc_by_user_id]);

  const qcProgress = useMemo(() => {
    const coreTests = [
      qcForm.visual_inspection_passed,
      qcForm.safety_check_passed,
      qcForm.load_test_passed,
      qcForm.firmware_verified
    ];

    const deviceTests = [
      toNullableBool(qcForm.charging_test_passed),
      toNullableBool(qcForm.discharging_test_passed),
      toNullableBool(qcForm.output_test_passed)
    ].filter((value) => value !== null);

    const completedCore = coreTests.filter(Boolean).length;
    const completedDevice = deviceTests.filter(Boolean).length;
    const deviceTotal = deviceTests.length;

    return {
      coreCompleted: completedCore,
      coreTotal: coreTests.length,
      deviceCompleted: completedDevice,
      deviceTotal,
      totalCompleted: completedCore + completedDevice,
      total: coreTests.length + deviceTotal
    };
  }, [qcForm]);

  async function loadLookups() {
    try {
      setLoadingLookups(true);
      setError("");

      const data = await getQcLookups();
      setLookups(data);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load QC setup data.");
    } finally {
      setLoadingLookups(false);
    }
  }

  async function loadQcCase(caseId) {
    if (!caseId) return;

    try {
      setLoadingCase(true);
      setError("");
      setSuccess("");

      const data = await getQcCase(caseId);

      setQcCase(data.case);
      setQcChecks(data.qcChecks || []);

      setQcForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        qc_date: nowForDatetimeLocal()
      }));
    } catch (err) {
      setQcCase(null);
      setQcChecks([]);
      setError(
        err?.response?.data?.message ||
          "Could not load this case for QC checks."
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
      setQcForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      loadQcCase(queryCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCaseId]);

  function updateQcForm(field, value) {
    setQcForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function getSuggestedStatusId(result, approved) {
    if (result === "Pass" && approved) {
      return lookups.suggestedStatuses.readyForCollection || "";
    }

    if (result === "Pass") {
      return lookups.suggestedStatuses.qcPassed || "";
    }

    if (result === "Fail") {
      return lookups.suggestedStatuses.qcFailed || "";
    }

    return lookups.suggestedStatuses.qcPending || "";
  }

  function updateOverallResult(result) {
    const approved = result === "Pass" ? qcForm.approved_for_release : false;

    setQcForm((prev) => ({
      ...prev,
      overall_result: result,
      approved_for_release: approved,
      new_status_id: getSuggestedStatusId(result, approved)
    }));
  }

  function updateApprovedForRelease(approved) {
    setQcForm((prev) => ({
      ...prev,
      approved_for_release: approved,
      overall_result: approved ? "Pass" : prev.overall_result,
      new_status_id: getSuggestedStatusId(
        approved ? "Pass" : prev.overall_result,
        approved
      )
    }));
  }

  function applySmartStatus() {
    setQcForm((prev) => ({
      ...prev,
      new_status_id: getSuggestedStatusId(
        prev.overall_result,
        prev.approved_for_release
      )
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

      const data = await searchQcCases(query);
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
          "Could not search QC cases. Please try again."
      );
    } finally {
      setSearchingCases(false);
    }
  }

  function openCase(caseId) {
    setSearchParams({ caseId: String(caseId) });
    setCaseSearchResults([]);
    setCaseSearchMessage("");
    setQcStep(1);
  }

  function resetQcForm() {
    setQcForm((prev) => ({
      ...initialQcForm,
      case_id: prev.case_id,
      qc_by_user_id: prev.qc_by_user_id,
      qc_date: nowForDatetimeLocal()
    }));

    setQcStep(1);
    setSuccess("");
    setError("");
  }

  function validateStep(step) {
    if (!qcCase) {
      setError("Open a case before continuing.");
      return false;
    }

    if (step === 1) {
      if (!qcForm.qc_by_user_id) {
        setError("Select the QC user.");
        return false;
      }

      if (!qcForm.qc_date) {
        setError("Select the QC date.");
        return false;
      }

      if (!qcForm.overall_result) {
        setError("Select the overall QC result.");
        return false;
      }

      if (qcForm.approved_for_release && qcForm.overall_result !== "Pass") {
        setError("Only a passed QC result can be approved for release.");
        return false;
      }
    }

    setError("");
    return true;
  }

  function goToNextStep() {
    if (!validateStep(qcStep)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setQcStep((prev) => Math.min(4, prev + 1));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!validateStep(1)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        ...qcForm,
        charging_test_passed: toNullableBool(qcForm.charging_test_passed),
        discharging_test_passed: toNullableBool(qcForm.discharging_test_passed),
        output_test_passed: toNullableBool(qcForm.output_test_passed)
      };

      const result = await createQcCheck(payload);

      setSuccess(result.message || "QC check recorded successfully.");

      await loadQcCase(qcForm.case_id);

      setQcForm((prev) => ({
        ...initialQcForm,
        case_id: prev.case_id,
        qc_by_user_id: prev.qc_by_user_id,
        qc_date: nowForDatetimeLocal()
      }));

      setQcStep(1);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not save QC check."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="form-page qc-page">
      <div className="form-page-header qc-hero">
        <div>
          <span className="section-kicker">Quality Control</span>
          <h2>QC Checks</h2>
          <p>Search for a case and complete the final technical inspection.</p>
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

      <section className="qc-search-card">
        <div>
          <span className="section-kicker">Find Case</span>
          <h3>Search case, customer, or device</h3>
          <p>Search by reference, serial number, customer, phone, email, or case ID.</p>
        </div>

        <form onSubmit={handleSearchCases} className="qc-search-row">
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

        {caseSearchMessage && <p className="qc-search-message">{caseSearchMessage}</p>}

        {caseSearchResults.length > 0 && (
          <div className="qc-search-results">
            {caseSearchResults.map((item) => (
              <QcSearchResult key={item.case_id} item={item} onOpen={openCase} />
            ))}
          </div>
        )}
      </section>

      {loadingLookups || loadingCase ? (
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          {loadingLookups ? "Loading QC setup..." : "Loading case..."}
        </div>
      ) : null}

      {!qcCase && !loadingCase && (
        <section className="qc-empty-card">
          <span className="section-kicker">No Case Selected</span>
          <h2>Search and open a case</h2>
          <p>
            Once a case is opened, you can record QC checks, update status, and
            review previous QC history.
          </p>
        </section>
      )}

      {qcCase && (
        <>
          <section className="repair-case-summary qc-case-summary">
            <div>
              <span className="section-kicker">Selected Case</span>
              <h3>{qcCase.case_number}</h3>

              <div className="case-detail-hero-meta">
                <span
                  className={getStatusClass(
                    qcCase.is_open_status,
                    qcCase.is_final_status
                  )}
                >
                  {qcCase.current_status}
                </span>

                <span className={getPriorityClass(qcCase.priority)}>
                  {qcCase.priority}
                </span>

                {isTrue(qcCase.is_repeat_return) && (
                  <span className="repeat-badge">Repeat return</span>
                )}

                {isTrue(qcCase.is_overdue) && (
                  <span className="overdue-badge">Overdue</span>
                )}
              </div>
            </div>

            <div className="repair-summary-grid">
              <SummaryTile
                label="Customer"
                value={qcCase.customer_name}
                helper={qcCase.customer_phone || "No phone"}
              />

              <SummaryTile
                label="Device"
                value={qcCase.serial_number}
                helper={buildDeviceLabel(qcCase)}
              />

              <SummaryTile
                label="Technician"
                value={fallback(qcCase.assigned_technician_name)}
                helper={qcCase.latest_repair_result || "No repair result yet"}
              />

              <SummaryTile
                label="QC History"
                value={`${qcCase.qc_count || 0} check(s)`}
                helper={
                  qcCase.latest_qc_result
                    ? `Latest: ${qcCase.latest_qc_result}`
                    : "No previous QC"
                }
              />
            </div>
          </section>

          <form onSubmit={handleSubmit} className="qc-wizard-card">
            <div className="qc-wizard-header">
              <div>
                <span className="section-kicker">QC Inspection</span>
                <h3>Complete QC check</h3>
                <p>Work through the inspection in four simple steps.</p>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={resetQcForm}
                disabled={saving}
              >
                Clear
              </button>
            </div>

            <QcStepNav currentStep={qcStep} onStepChange={setQcStep} />

            <div className="qc-wizard-summary">
              <SummaryTile
                label="QC By"
                value={selectedQcUser?.full_name || "Not selected"}
                helper={selectedQcUser?.role_name || ""}
              />

              <SummaryTile
                label="Result"
                value={qcForm.overall_result}
                helper={qcForm.approved_for_release ? "Approved for release" : "Not approved yet"}
              />

              <SummaryTile
                label="Progress"
                value={`${qcProgress.totalCompleted}/${qcProgress.total}`}
                helper="Passed / selected checks"
              />

              <SummaryTile
                label="New Status"
                value={selectedStatus?.status_name || "Keep current"}
                helper="Optional status update"
              />
            </div>

            {qcStep === 1 && (
              <section className="qc-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 1 — QC Details</h3>
                    <p>Select the QC inspector, date, and overall result.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>QC By *</label>
                    <select
                      className="form-select"
                      value={qcForm.qc_by_user_id}
                      onChange={(event) =>
                        updateQcForm("qc_by_user_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select QC user</option>
                      {lookups.qcUsers.map((user) => (
                        <option key={user.user_id} value={user.user_id}>
                          {user.full_name} - {user.role_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>QC Date *</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={qcForm.qc_date}
                      onChange={(event) => updateQcForm("qc_date", event.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Overall Result *</label>
                    <select
                      className="form-select"
                      value={qcForm.overall_result}
                      onChange={(event) => updateOverallResult(event.target.value)}
                      required
                    >
                      {lookups.overallResults.map((result) => (
                        <option key={result} value={result}>
                          {result}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Release Decision</label>
                    <label className="qc-release-toggle">
                      <input
                        type="checkbox"
                        className="form-check-input me-2"
                        checked={qcForm.approved_for_release}
                        onChange={(event) =>
                          updateApprovedForRelease(event.target.checked)
                        }
                        disabled={qcForm.overall_result === "Fail"}
                      />
                      Approved for release
                    </label>
                  </div>
                </div>
              </section>
            )}

            {qcStep === 2 && (
              <section className="qc-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 2 — Core QC Tests</h3>
                    <p>Confirm the main checks before release decision.</p>
                  </div>
                </div>

                <div className="qc-test-grid">
                  <TestToggle
                    label="Visual Inspection"
                    helper="No visible damage or loose parts."
                    checked={qcForm.visual_inspection_passed}
                    onChange={(value) =>
                      updateQcForm("visual_inspection_passed", value)
                    }
                  />

                  <TestToggle
                    label="Safety Check"
                    helper="Safe to operate or release."
                    checked={qcForm.safety_check_passed}
                    onChange={(value) => updateQcForm("safety_check_passed", value)}
                  />

                  <TestToggle
                    label="Load Test"
                    helper="Device tested under load."
                    checked={qcForm.load_test_passed}
                    onChange={(value) => updateQcForm("load_test_passed", value)}
                  />

                  <TestToggle
                    label="Firmware Verified"
                    helper="Firmware/version checked where applicable."
                    checked={qcForm.firmware_verified}
                    onChange={(value) => updateQcForm("firmware_verified", value)}
                  />
                </div>
              </section>
            )}

            {qcStep === 3 && (
              <section className="qc-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 3 — Device-Specific Tests</h3>
                    <p>Use only the checks that apply to this device.</p>
                  </div>
                </div>

                <div className="qc-device-context">
                  <span>{qcCase.product_type_name}</span>
                  <strong>{buildDeviceLabel(qcCase) || "Device tests"}</strong>
                  <small>
                    {isBattery
                      ? "Battery checks are likely applicable."
                      : isInverter
                        ? "Inverter checks are likely applicable."
                        : "Select only the tests that apply."}
                  </small>
                </div>

                <div className="form-grid">
                  <NullableTestSelect
                    label="Charging Test"
                    helper="Mainly for batteries or battery-related faults."
                    value={qcForm.charging_test_passed}
                    onChange={(value) =>
                      updateQcForm("charging_test_passed", value)
                    }
                  />

                  <NullableTestSelect
                    label="Discharging Test"
                    helper="Mainly for batteries or backup systems."
                    value={qcForm.discharging_test_passed}
                    onChange={(value) =>
                      updateQcForm("discharging_test_passed", value)
                    }
                  />

                  <NullableTestSelect
                    label="Output Test"
                    helper="Mainly for inverters and output-related faults."
                    value={qcForm.output_test_passed}
                    onChange={(value) => updateQcForm("output_test_passed", value)}
                  />
                </div>
              </section>
            )}

            {qcStep === 4 && (
              <section className="qc-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 4 — Notes, Status, and Save</h3>
                    <p>Add final notes and optionally update the case status.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Update Case Status</label>
                    <select
                      className="form-select"
                      value={qcForm.new_status_id}
                      onChange={(event) =>
                        updateQcForm("new_status_id", event.target.value)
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

                  <div className="form-field">
                    <label>Smart Suggestion</label>
                    <button
                      type="button"
                      className="btn btn-outline-secondary app-btn-secondary qc-status-suggestion"
                      onClick={applySmartStatus}
                    >
                      Suggest Status
                    </button>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>QC Notes</label>
                    <textarea
                      className="form-control"
                      rows="4"
                      value={qcForm.qc_notes}
                      onChange={(event) => updateQcForm("qc_notes", event.target.value)}
                      placeholder="Final QC findings, test observations, release concerns..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Status Remarks</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      value={qcForm.status_remarks}
                      onChange={(event) =>
                        updateQcForm("status_remarks", event.target.value)
                      }
                      placeholder="Optional remarks if changing case status..."
                    />
                  </div>
                </div>
              </section>
            )}

            <div className="qc-wizard-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={() => setQcStep((prev) => Math.max(1, prev - 1))}
                disabled={qcStep === 1 || saving}
              >
                Back
              </button>

              {qcStep < 4 ? (
                <button
                  type="button"
                  className="btn btn-primary app-btn-primary"
                  onClick={goToNextStep}
                  disabled={saving}
                >
                  Next
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary app-btn-primary"
                  disabled={saving}
                >
                  {saving ? "Saving QC..." : "Save QC Check"}
                </button>
              )}
            </div>
          </form>

          <section className="qc-support-stack">
            <CollapsiblePanel
              title="Repair Context"
              subtitle="Latest repair notes before QC."
              rightLabel={qcCase.latest_repair_result || "Context"}
              defaultOpen={false}
            >
              <div className="qc-context-grid">
                <SummaryTile
                  label="Fault Found"
                  value={fallback(qcCase.latest_fault_found)}
                />

                <SummaryTile
                  label="Work Done"
                  value={fallback(qcCase.latest_work_done)}
                />

                <SummaryTile
                  label="Repair Result"
                  value={fallback(qcCase.latest_repair_result)}
                />

                <SummaryTile
                  label="Completed At"
                  value={formatDateTime(qcCase.latest_repair_completed_at)}
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="QC History"
              subtitle="Previous QC checks for this case."
              count={qcChecks.length}
              defaultOpen={false}
            >
              {qcChecks.length === 0 ? (
                <div className="detail-empty-state">
                  No QC checks have been recorded for this case yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>QC By</th>
                        <th>Result</th>
                        <th>Release</th>
                        <th>Notes</th>
                      </tr>
                    </thead>

                    <tbody>
                      {qcChecks.map((check) => (
                        <tr key={check.qc_id}>
                          <td>{formatDateTime(check.qc_date)}</td>
                          <td>{fallback(check.qc_by_name)}</td>
                          <td>
                            <span className={getQcResultClass(check.overall_result)}>
                              {check.overall_result}
                            </span>
                          </td>
                          <td>
                            {isTrue(check.approved_for_release)
                              ? "Approved"
                              : "Not approved"}
                          </td>
                          <td>{fallback(check.qc_notes)}</td>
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