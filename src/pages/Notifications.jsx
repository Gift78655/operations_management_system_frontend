import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  createNotification,
  getNotificationCase,
  getNotificationLookups,
  searchNotificationCases
} from "../services/notificationService";

const initialForm = {
  case_id: "",
  notification_type_id: "",
  notification_method_id: "",
  notification_status_id: "",
  message: "",
  customer_response: "",
  sent_by_user_id: "",
  sent_at: "",
  new_status_id: "",
  status_remarks: "",
  communication_action: "log_only",
  email_subject: "",
  include_technical_advice_pdf: false,
  technical_advice: {
    title: "",
    diagnosis_summary: "",
    advice_points: "",
    precautions: "",
    next_steps: ""
  }
};

function nowForDatetimeLocal() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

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

function fallback(value, emptyText = "—") {
  if (value === undefined || value === null || value === "") return emptyText;
  return value;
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

function getNotificationStatusClass(status) {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "sent" || normalized === "customer responded") {
    return "notification-status-pill success";
  }

  if (normalized === "failed" || normalized === "no answer") {
    return "notification-status-pill danger";
  }

  return "notification-status-pill neutral";
}

function buildDeviceLabel(notificationCase) {
  return [notificationCase?.product_type_name, notificationCase?.model_name]
    .filter(Boolean)
    .join(" ");
}

function buildTemplate(templateKey, notificationCase) {
  const customerName = notificationCase?.customer_name || "Customer";
  const caseNumber = notificationCase?.case_number || "your case";
  const productType = notificationCase?.product_type_name || "device";
  const model = notificationCase?.model_name ? ` ${notificationCase.model_name}` : "";
  const serial = notificationCase?.serial_number || "N/A";
  const status = notificationCase?.current_status || "in progress";

  if (templateKey === "received") {
    return `Hi ${customerName}, your Felicity Solar ${productType}${model} has been received. Case reference: ${caseNumber}. Serial number: ${serial}. We will update you once the device has been assessed.`;
  }

  if (templateKey === "diagnosis") {
    return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is currently being assessed by our technical team. We will notify you once diagnosis is complete.`;
  }

  if (templateKey === "repair_update") {
    return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is currently marked as "${status}". Serial number: ${serial}. We will keep you updated on the next step.`;
  }

  if (templateKey === "awaiting_parts") {
    return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is waiting for required parts or technical confirmation. We will update you once repair can continue.`;
  }

  if (templateKey === "qc") {
    return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is undergoing testing and quality checks. We will notify you once it is approved for collection or release.`;
  }

  if (templateKey === "ready") {
    return `Hi ${customerName}, your Felicity Solar ${productType}${model} with serial number ${serial} is ready for collection. Case reference: ${caseNumber}. Please bring proof of identity or collection authorization when collecting.`;
  }

  if (templateKey === "collection_reminder") {
    return `Hi ${customerName}, this is a reminder that your Felicity Solar ${productType}${model} is ready for collection. Case reference: ${caseNumber}. Please arrange collection as soon as possible.`;
  }

  if (templateKey === "quotation") {
    return `Hi ${customerName}, quotation approval is required before we continue with the repair for case ${caseNumber}. Please contact Felicity Solar after-sales for the next step.`;
  }

  if (templateKey === "delay") {
    return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is still being processed. We will update you again once the next step is completed.`;
  }

  if (templateKey === "warranty") {
    return `Hi ${customerName}, warranty verification update for case ${caseNumber}: your device warranty status is currently being reviewed. We will confirm once verification is complete.`;
  }

  if (templateKey === "technical_advice") {
    return `Hi ${customerName}, technical advice has been prepared for your Felicity Solar ${productType}${model} with serial number ${serial}. Case reference: ${caseNumber}. Please review the advice carefully to help prevent the same issue from happening again.`;
  }

  return `Hi ${customerName}, update on case ${caseNumber}: your Felicity Solar ${productType}${model} is currently marked as "${status}".`;
}

function getSmartTemplateOptions(notificationCase) {
  if (!notificationCase) return [];

  const status = normalizeText(notificationCase.current_status);
  const group = normalizeText(notificationCase.status_group);
  const overdue = isTrue(notificationCase.is_overdue);

  const suggestions = [];

  if (status.includes("received") || status.includes("intake")) {
    suggestions.push({
      key: "received",
      label: "Received"
    });
  }

  if (
    status.includes("diagnos") ||
    status.includes("inspection") ||
    status.includes("assessment") ||
    group.includes("diagnos")
  ) {
    suggestions.push({
      key: "diagnosis",
      label: "Diagnosis"
    });
  }

  if (
    status.includes("repair") ||
    status.includes("technician") ||
    group.includes("repair")
  ) {
    suggestions.push({
      key: "repair_update",
      label: "Repair Update"
    });
  }

  if (
    status.includes("part") ||
    status.includes("waiting") ||
    status.includes("awaiting")
  ) {
    suggestions.push({
      key: "awaiting_parts",
      label: "Awaiting Parts"
    });
  }

  if (
    status.includes("qc") ||
    status.includes("quality") ||
    status.includes("test")
  ) {
    suggestions.push({
      key: "qc",
      label: "QC / Testing"
    });
  }

  if (
    status.includes("ready") ||
    status.includes("collection") ||
    status.includes("release")
  ) {
    suggestions.push({
      key: "ready",
      label: "Ready"
    });
    suggestions.push({
      key: "collection_reminder",
      label: "Reminder"
    });
  }

  if (status.includes("warranty")) {
    suggestions.push({
      key: "warranty",
      label: "Warranty"
    });
  }

  if (overdue) {
    suggestions.unshift({
      key: "delay",
      label: "Delay"
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      key: "repair_update",
      label: "Repair Update"
    });
  }

  suggestions.push({
    key: "technical_advice",
    label: "Technical Advice"
  });

  const uniqueSuggestions = [];
  const seen = new Set();

  suggestions.forEach((item) => {
    if (!seen.has(item.key)) {
      seen.add(item.key);
      uniqueSuggestions.push(item);
    }
  });

  return uniqueSuggestions.slice(0, 5);
}

function CaseSearchResult({ item, onOpen }) {
  return (
    <article className="notification-case-result">
      <div>
        <div className="notification-case-result-top">
          <strong>{item.case_number}</strong>
          <span>{item.current_status}</span>
        </div>

        <p>
          {item.customer_name} · {item.serial_number}
        </p>

        <small>
          {item.product_type_name}
          {item.model_name ? ` • ${item.model_name}` : ""} ·{" "}
          {item.customer_phone || "No phone"} ·{" "}
          {item.customer_email || "No email"}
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
    <section className={`notification-collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="notification-collapsible-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="notification-collapsible-title">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="notification-collapsible-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="notification-collapsible-body">{children}</div>}
    </section>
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

export default function Notifications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState([]);
  const [caseSearchMessage, setCaseSearchMessage] = useState("");
  const [searchingCases, setSearchingCases] = useState(false);

  const [lookups, setLookups] = useState({
    notificationTypes: [],
    notificationMethods: [],
    notificationStatuses: [],
    users: [],
    caseStatuses: []
  });

  const [notificationCase, setNotificationCase] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const [form, setForm] = useState({
    ...initialForm,
    case_id: queryCaseId,
    sent_at: nowForDatetimeLocal()
  });

  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingCase, setLoadingCase] = useState(false);
  const [saving, setSaving] = useState(false);

  const [copySuccess, setCopySuccess] = useState("");
  const [lastDelivery, setLastDelivery] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadLookups() {
    try {
      setLoadingLookups(true);
      setError("");

      const data = await getNotificationLookups();
      setLookups(data);

      const sentStatus = data.notificationStatuses.find(
        (status) => status.notification_status_name === "Sent"
      );

      const phoneMethod = data.notificationMethods.find(
        (method) => method.notification_method_name === "Phone Call"
      );

      const repairUpdateType = data.notificationTypes.find(
        (type) => type.notification_type_name === "Repair Update"
      );

      setForm((prev) => ({
        ...prev,
        notification_status_id:
          prev.notification_status_id || sentStatus?.notification_status_id || "",
        notification_method_id:
          prev.notification_method_id || phoneMethod?.notification_method_id || "",
        notification_type_id:
          prev.notification_type_id || repairUpdateType?.notification_type_id || ""
      }));
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not load notification lookup data."
      );
    } finally {
      setLoadingLookups(false);
    }
  }

  async function loadNotificationCase(caseId) {
    if (!caseId) return;

    try {
      setLoadingCase(true);
      setError("");
      setSuccess("");
      setLastDelivery(null);

      const data = await getNotificationCase(caseId);

      setNotificationCase(data.case);
      setNotifications(data.notifications || []);

      setForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        sent_at: nowForDatetimeLocal(),
        email_subject: `Felicity Solar update for ${data.case.case_number}`,
        message: "",
        customer_response: "",
        status_remarks: "",
        new_status_id: "",
        include_technical_advice_pdf: false,
        technical_advice: {
          title: "",
          diagnosis_summary: "",
          advice_points: "",
          precautions: "",
          next_steps: ""
        }
      }));
    } catch (err) {
      setNotificationCase(null);
      setNotifications([]);
      setError(
        err?.response?.data?.message ||
          "Could not load this case for notifications."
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
      setForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      loadNotificationCase(queryCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCaseId]);

  const selectedNotificationMethod = useMemo(() => {
    return lookups.notificationMethods.find(
      (method) =>
        Number(method.notification_method_id) ===
        Number(form.notification_method_id)
    );
  }, [lookups.notificationMethods, form.notification_method_id]);

  const selectedNotificationType = useMemo(() => {
    return lookups.notificationTypes.find(
      (type) =>
        Number(type.notification_type_id) === Number(form.notification_type_id)
    );
  }, [lookups.notificationTypes, form.notification_type_id]);

  const suggestedCustomerNotifiedStatus = useMemo(() => {
    return (
      lookups.caseStatuses.find(
        (status) => status.status_name === "Customer Notified"
      )?.status_id || ""
    );
  }, [lookups.caseStatuses]);

  const readyForCollectionStatus = useMemo(() => {
    return (
      lookups.caseStatuses.find(
        (status) => status.status_name === "Ready for Collection"
      )?.status_id || ""
    );
  }, [lookups.caseStatuses]);

  const sentStatusId = useMemo(() => {
    return (
      lookups.notificationStatuses.find(
        (status) => status.notification_status_name === "Sent"
      )?.notification_status_id || ""
    );
  }, [lookups.notificationStatuses]);

  const emailMethodId = useMemo(() => {
    return (
      lookups.notificationMethods.find(
        (method) => method.notification_method_name === "Email"
      )?.notification_method_id || ""
    );
  }, [lookups.notificationMethods]);

  const whatsappMethodId = useMemo(() => {
    return (
      lookups.notificationMethods.find(
        (method) => method.notification_method_name === "WhatsApp"
      )?.notification_method_id || ""
    );
  }, [lookups.notificationMethods]);

  const smartTemplateOptions = useMemo(() => {
    return getSmartTemplateOptions(notificationCase);
  }, [notificationCase]);

  const canSendEmail = Boolean(notificationCase?.customer_email);
  const canSendWhatsapp = Boolean(notificationCase?.customer_phone);

  const isEmailAction = form.communication_action === "send_email_log";
  const isWhatsappAction = form.communication_action === "open_whatsapp_log";
  const isLogOnlyAction = form.communication_action === "log_only";

  const submitLabel = saving
    ? "Processing..."
    : isEmailAction
      ? "Send Email"
      : isWhatsappAction
        ? "Open WhatsApp"
        : "Save Record";

  function updateForm(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateAdvice(field, value) {
    setForm((prev) => ({
      ...prev,
      technical_advice: {
        ...prev.technical_advice,
        [field]: value
      }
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

      const data = await searchNotificationCases(query);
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
          "Could not search cases. Please try again."
      );
    } finally {
      setSearchingCases(false);
    }
  }

  function openCase(caseId) {
    setSearchParams({ caseId: String(caseId) });
    setCaseSearchResults([]);
    setCaseSearchMessage("");
  }

  function setActionMode(action) {
    setLastDelivery(null);

    setForm((prev) => {
      const next = {
        ...prev,
        communication_action: action
      };

      if (action === "send_email_log") {
        next.notification_method_id = emailMethodId || prev.notification_method_id;
        next.notification_status_id = sentStatusId || prev.notification_status_id;
        next.email_subject =
          prev.email_subject ||
          (notificationCase
            ? `Felicity Solar update for ${notificationCase.case_number}`
            : "");
      }

      if (action === "open_whatsapp_log") {
        next.notification_method_id =
          whatsappMethodId || prev.notification_method_id;
        next.notification_status_id = sentStatusId || prev.notification_status_id;
        next.include_technical_advice_pdf = false;
      }

      if (action === "log_only") {
        next.include_technical_advice_pdf = false;
        next.notification_status_id = prev.notification_status_id || sentStatusId;
      }

      return next;
    });
  }

  function applyTemplate(templateKey) {
    if (!notificationCase) return;

    const template = buildTemplate(templateKey, notificationCase);

    setForm((prev) => ({
      ...prev,
      message: template
    }));

    if (templateKey === "technical_advice") {
      setForm((prev) => ({
        ...prev,
        include_technical_advice_pdf: true,
        communication_action: "send_email_log",
        notification_method_id: emailMethodId || prev.notification_method_id,
        notification_status_id: sentStatusId || prev.notification_status_id,
        email_subject: `Technical advice for ${notificationCase.case_number}`,
        technical_advice: {
          title: "Technical Advice for Your Felicity Solar Device",
          diagnosis_summary:
            notificationCase.latest_fault_found ||
            notificationCase.fault_description ||
            "Your device was assessed by the Felicity Solar after-sales team.",
          advice_points:
            "Please ensure the system is not overloaded, all settings are correct, battery/inverter communication is stable, and installation conditions follow the recommended guidelines.",
          precautions:
            "Do not bypass protection devices. Do not operate the system with loose cables, incorrect battery settings, poor ventilation, water exposure, or unsupported loads.",
          next_steps:
            "If the same issue happens again, contact Felicity Solar after-sales and quote your case reference number."
        }
      }));
    }
  }

  function suggestCustomerNotifiedStatus() {
    updateForm("new_status_id", suggestedCustomerNotifiedStatus);
  }

  function suggestReadyForCollectionStatus() {
    updateForm("new_status_id", readyForCollectionStatus);
  }

  async function copyMessage() {
    if (!form.message) return;

    try {
      await navigator.clipboard.writeText(form.message);
      setCopySuccess("Message copied.");
      setTimeout(() => setCopySuccess(""), 2000);
    } catch {
      setCopySuccess("Copy failed. Please copy manually.");
      setTimeout(() => setCopySuccess(""), 2500);
    }
  }

  function resetForm() {
    setForm((prev) => ({
      ...initialForm,
      case_id: prev.case_id,
      notification_type_id: prev.notification_type_id,
      notification_method_id: prev.notification_method_id,
      notification_status_id: prev.notification_status_id,
      sent_by_user_id: prev.sent_by_user_id,
      sent_at: nowForDatetimeLocal(),
      email_subject: notificationCase
        ? `Felicity Solar update for ${notificationCase.case_number}`
        : ""
    }));
    setLastDelivery(null);
    setSuccess("");
    setError("");
  }

  function validateForm() {
    if (!notificationCase) {
      setError("Open a case before sending or saving an update.");
      return false;
    }

    if (!form.communication_action) {
      setError("Choose Email, WhatsApp, or Save Record.");
      return false;
    }

    if (isEmailAction && !canSendEmail) {
      setError("This customer does not have an email address.");
      return false;
    }

    if (isWhatsappAction && !canSendWhatsapp) {
      setError("This customer does not have a WhatsApp/contact number.");
      return false;
    }

    if (!form.notification_type_id) {
      setError("Select a notification type.");
      return false;
    }

    if (isLogOnlyAction && !form.notification_method_id) {
      setError("Select the method used for the saved record.");
      return false;
    }

    if (isLogOnlyAction && !form.notification_status_id) {
      setError("Select the outcome for the saved record.");
      return false;
    }

    if (!form.sent_by_user_id) {
      setError("Select who is sending or recording this update.");
      return false;
    }

    if (!form.message.trim()) {
      setError("Type or generate a message first.");
      return false;
    }

    if (isEmailAction && !form.email_subject.trim()) {
      setError("Add an email subject.");
      return false;
    }

    setError("");
    return true;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!validateForm()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    setLastDelivery(null);

    try {
      const result = await createNotification(form);

      setSuccess(result.message || "Communication record saved.");
      setLastDelivery(result.data?.delivery || null);

      await loadNotificationCase(form.case_id);

      setForm((prev) => ({
        ...initialForm,
        case_id: prev.case_id,
        notification_type_id: prev.notification_type_id,
        notification_method_id: prev.notification_method_id,
        notification_status_id: prev.notification_status_id,
        sent_by_user_id: prev.sent_by_user_id,
        sent_at: nowForDatetimeLocal(),
        email_subject: notificationCase
          ? `Felicity Solar update for ${notificationCase.case_number}`
          : ""
      }));

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not save communication record."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="form-page notifications-page notification-simple-page">
      <div className="form-page-header notification-centre-hero">
        <div>
          <span className="section-kicker">Customer Communication</span>
          <h2>Customer Update Centre</h2>
          <p>Search for a case, then send or record a customer update.</p>
        </div>
      </div>

      {success && (
        <div className="alert alert-success app-alert">
          <strong>Success.</strong>
          <div>{success}</div>

          {lastDelivery?.whatsapp?.whatsapp_url && (
            <div className="mt-2">
              <a
                href={lastDelivery.whatsapp.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-success btn-sm"
              >
                Open WhatsApp
              </a>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <section className="notification-search-card">
        <div>
          <span className="section-kicker">Find Case</span>
          <h3>Search case, customer, or device</h3>
          <p>Search by reference, serial number, customer, phone, or email.</p>
        </div>

        <form onSubmit={handleSearchCases} className="notification-search-row">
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

          <Link
            to="/cases"
            className="btn btn-outline-secondary app-btn-secondary"
          >
            Cases List
          </Link>
        </form>

        {caseSearchMessage && (
          <p className="notification-search-message">{caseSearchMessage}</p>
        )}

        {caseSearchResults.length > 0 && (
          <div className="notification-case-results">
            {caseSearchResults.map((item) => (
              <CaseSearchResult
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
          {loadingLookups ? "Loading notification setup..." : "Loading case..."}
        </div>
      ) : null}

      {!notificationCase && !loadingCase && (
        <section className="notification-empty-card">
          <span className="section-kicker">No Case Selected</span>
          <h2>Search and open a case</h2>
          <p>
            Once a case is opened, you can send an email, prepare WhatsApp, or
            save a communication record.
          </p>
        </section>
      )}

      {notificationCase && (
        <>
          <section className="repair-case-summary notification-case-summary">
            <div>
              <span className="section-kicker">Selected Case</span>
              <h3>{notificationCase.case_number}</h3>

              <div className="case-detail-hero-meta">
                <span
                  className={getStatusClass(
                    notificationCase.is_open_status,
                    notificationCase.is_final_status
                  )}
                >
                  {notificationCase.current_status}
                </span>

                <span className={getPriorityClass(notificationCase.priority)}>
                  {notificationCase.priority}
                </span>

                {isTrue(notificationCase.is_repeat_return) && (
                  <span className="repeat-badge">Repeat return</span>
                )}

                {isTrue(notificationCase.is_overdue) && (
                  <span className="overdue-badge">Overdue</span>
                )}
              </div>
            </div>

            <div className="repair-summary-grid">
              <SummaryTile
                label="Customer"
                value={notificationCase.customer_name}
                helper={notificationCase.customer_phone || "No phone"}
              />

              <SummaryTile
                label="Email"
                value={fallback(notificationCase.customer_email)}
                helper={`Preferred: ${
                  notificationCase.preferred_contact_method || "Not set"
                }`}
              />

              <SummaryTile
                label="Device"
                value={notificationCase.serial_number}
                helper={buildDeviceLabel(notificationCase)}
              />

              <SummaryTile
                label="Location"
                value={fallback(notificationCase.physical_location)}
                helper={`${numberValue(notificationCase.case_age_days)} days old`}
              />
            </div>
          </section>

          <form onSubmit={handleSubmit} className="notification-simple-card">
            <div className="notification-simple-header">
              <div>
                <span className="section-kicker">Customer Update</span>
                <h3>Send or record update</h3>
                <p>Choose the channel, prepare the message, then send or save.</p>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={resetForm}
                disabled={saving}
              >
                Clear
              </button>
            </div>

            <div className="communication-action-grid notification-action-row">
              <button
                type="button"
                className={
                  isEmailAction
                    ? "communication-action-card active"
                    : "communication-action-card"
                }
                onClick={() => setActionMode("send_email_log")}
                disabled={!canSendEmail}
              >
                <strong>Email</strong>
                <span>Send customer email and save record.</span>
                {!canSendEmail && <em>No email</em>}
              </button>

              <button
                type="button"
                className={
                  isWhatsappAction
                    ? "communication-action-card active"
                    : "communication-action-card"
                }
                onClick={() => setActionMode("open_whatsapp_log")}
                disabled={!canSendWhatsapp}
              >
                <strong>WhatsApp</strong>
                <span>Open WhatsApp and save record.</span>
                {!canSendWhatsapp && <em>No phone</em>}
              </button>

              <button
                type="button"
                className={
                  isLogOnlyAction
                    ? "communication-action-card active"
                    : "communication-action-card"
                }
                onClick={() => setActionMode("log_only")}
              >
                <strong>Save Record</strong>
                <span>For calls, walk-ins, or manual updates.</span>
              </button>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Type *</label>
                <select
                  className="form-select"
                  value={form.notification_type_id}
                  onChange={(event) =>
                    updateForm("notification_type_id", event.target.value)
                  }
                  required
                >
                  <option value="">Select type</option>
                  {lookups.notificationTypes.map((type) => (
                    <option
                      key={type.notification_type_id}
                      value={type.notification_type_id}
                    >
                      {type.notification_type_name}
                    </option>
                  ))}
                </select>
              </div>

              {isLogOnlyAction && (
                <>
                  <div className="form-field">
                    <label>Method *</label>
                    <select
                      className="form-select"
                      value={form.notification_method_id}
                      onChange={(event) =>
                        updateForm("notification_method_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select method</option>
                      {lookups.notificationMethods.map((method) => (
                        <option
                          key={method.notification_method_id}
                          value={method.notification_method_id}
                        >
                          {method.notification_method_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Outcome *</label>
                    <select
                      className="form-select"
                      value={form.notification_status_id}
                      onChange={(event) =>
                        updateForm("notification_status_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select outcome</option>
                      {lookups.notificationStatuses.map((status) => (
                        <option
                          key={status.notification_status_id}
                          value={status.notification_status_id}
                        >
                          {status.notification_status_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {!isLogOnlyAction && (
                <div className="form-field">
                  <label>Channel</label>
                  <div className="action-method-pill">
                    {isEmailAction ? "Email selected" : "WhatsApp selected"}
                  </div>
                </div>
              )}

              <div className="form-field">
                <label>Sent By *</label>
                <select
                  className="form-select"
                  value={form.sent_by_user_id}
                  onChange={(event) =>
                    updateForm("sent_by_user_id", event.target.value)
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

              <div className="form-field">
                <label>Time</label>
                <input
                  type="datetime-local"
                  className="form-control"
                  value={form.sent_at}
                  onChange={(event) => updateForm("sent_at", event.target.value)}
                />
              </div>

              {isEmailAction && (
                <div className="form-field form-field-wide">
                  <label>Email Subject *</label>
                  <input
                    className="form-control"
                    value={form.email_subject}
                    onChange={(event) =>
                      updateForm("email_subject", event.target.value)
                    }
                    placeholder="Felicity Solar update for FS-..."
                    required
                  />
                </div>
              )}
            </div>

            <div className="notification-template-row">
              {smartTemplateOptions.map((template) => (
                <button
                  type="button"
                  key={template.key}
                  className="notification-template-chip"
                  onClick={() => applyTemplate(template.key)}
                >
                  {template.label}
                </button>
              ))}
            </div>

            <div className="form-field">
              <label>Message *</label>
              <textarea
                className="form-control notification-message-box"
                rows="6"
                value={form.message}
                onChange={(event) => updateForm("message", event.target.value)}
                required
                placeholder="Type or generate the customer update..."
              />
            </div>

            <div className="notification-primary-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={copyMessage}
                disabled={!form.message}
              >
                Copy Message
              </button>

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {submitLabel}
              </button>

              {copySuccess && <span className="copy-feedback">{copySuccess}</span>}
            </div>

            <div className="notification-support-stack">
              <CollapsiblePanel
                title="Advanced Options"
                subtitle="Status update, internal notes, customer response, and technical advice."
                rightLabel={
                  form.include_technical_advice_pdf && isEmailAction
                    ? "PDF Enabled"
                    : "Optional"
                }
                defaultOpen={false}
              >
                <div className="form-grid">
                  <div className="form-field">
                    <label>Update Case Status</label>
                    <select
                      className="form-select"
                      value={form.new_status_id}
                      onChange={(event) =>
                        updateForm("new_status_id", event.target.value)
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
                    <label>Quick Status</label>
                    <div className="notification-quick-actions compact-actions">
                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={suggestCustomerNotifiedStatus}
                        disabled={!suggestedCustomerNotifiedStatus}
                      >
                        Customer Notified
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={suggestReadyForCollectionStatus}
                        disabled={!readyForCollectionStatus}
                      >
                        Ready for Collection
                      </button>
                    </div>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Customer Response / Internal Note</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={form.customer_response}
                      onChange={(event) =>
                        updateForm("customer_response", event.target.value)
                      }
                      placeholder="Optional customer response or internal note..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Status Remarks</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      value={form.status_remarks}
                      onChange={(event) =>
                        updateForm("status_remarks", event.target.value)
                      }
                      placeholder="Optional remarks..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label className="technical-advice-toggle">
                      <input
                        type="checkbox"
                        className="form-check-input me-2"
                        checked={form.include_technical_advice_pdf}
                        onChange={(event) =>
                          updateForm(
                            "include_technical_advice_pdf",
                            event.target.checked
                          )
                        }
                        disabled={!isEmailAction}
                      />
                      Include technical advice PDF
                    </label>
                  </div>

                  {!isEmailAction && (
                    <div className="detail-empty-state form-field-wide">
                      Technical advice PDF is only available for email updates.
                    </div>
                  )}

                  {form.include_technical_advice_pdf && isEmailAction && (
                    <>
                      <div className="form-field form-field-wide">
                        <label>Advice Title</label>
                        <input
                          className="form-control"
                          value={form.technical_advice.title}
                          onChange={(event) =>
                            updateAdvice("title", event.target.value)
                          }
                          placeholder="Technical advice title"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Summary</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          value={form.technical_advice.diagnosis_summary}
                          onChange={(event) =>
                            updateAdvice("diagnosis_summary", event.target.value)
                          }
                          placeholder="Brief summary..."
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Advice</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          value={form.technical_advice.advice_points}
                          onChange={(event) =>
                            updateAdvice("advice_points", event.target.value)
                          }
                          placeholder="Advice..."
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Precautions</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          value={form.technical_advice.precautions}
                          onChange={(event) =>
                            updateAdvice("precautions", event.target.value)
                          }
                          placeholder="Precautions..."
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Next Steps</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          value={form.technical_advice.next_steps}
                          onChange={(event) =>
                            updateAdvice("next_steps", event.target.value)
                          }
                          placeholder="Next steps..."
                        />
                      </div>
                    </>
                  )}
                </div>
              </CollapsiblePanel>

              <CollapsiblePanel
                title="Communication Timeline"
                subtitle="Previous communication records for this case."
                count={notifications.length}
                defaultOpen={false}
              >
                {notifications.length === 0 ? (
                  <div className="detail-empty-state">
                    No customer notifications have been recorded for this case yet.
                  </div>
                ) : (
                  <div className="notification-timeline">
                    {notifications.map((item) => (
                      <article
                        className="notification-timeline-item"
                        key={item.notification_id}
                      >
                        <div className="notification-timeline-dot" />

                        <div className="notification-timeline-content">
                          <div className="notification-timeline-head">
                            <div>
                              <strong>{item.notification_type_name}</strong>
                              <span>
                                {item.notification_method_name} ·{" "}
                                {formatDateTime(item.sent_at)}
                              </span>
                            </div>

                            <span
                              className={getNotificationStatusClass(
                                item.notification_status_name
                              )}
                            >
                              {item.notification_status_name}
                            </span>
                          </div>

                          <p>{fallback(item.message)}</p>

                          {item.customer_response && (
                            <small>{item.customer_response}</small>
                          )}

                          <em>Sent by: {fallback(item.sent_by_name)}</em>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </CollapsiblePanel>
            </div>
          </form>
        </>
      )}
    </div>
  );
}