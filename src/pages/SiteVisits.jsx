import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  addSiteVisitAttachment,
  addSiteVisitEquipment,
  addSiteVisitStaff,
  createSiteVisit,
  getRecentSiteVisits,
  getSiteVisitDetails,
  getSiteVisitLookups,
  searchSiteVisits,
  sendSiteVisitReport,
  updateSiteVisit
} from "../services/siteVisitService";

const DISPLAY_COMPANY_NAME = "Lumina Solar Works";
const DISPLAY_COMPANY_AFTER_SALES = "Lumina Solar Works After-Sales";
const DISPLAY_COMPANY_INITIALS = "LS";

const initialVisitForm = {
  case_id: "",
  customer_id: "",
  device_id: "",
  plant_name: "",
  site_name: "",
  customer_name: "",
  company_name: "",
  site_address: "",
  site_location_description: "",
  gps_latitude: "",
  gps_longitude: "",
  google_maps_url: "",
  contact_person_name: "",
  contact_person_phone: "",
  contact_person_email: "",
  visit_date: new Date().toISOString().slice(0, 10),
  arrival_datetime: "",
  departure_datetime: "",
  service_request_reason: "",
  work_completed: "",
  technical_notes: "",
  issue_found: "",
  visit_outcome: "Pending Follow-up",
  was_issue_resolved: "",
  recommendations: "",
  next_action: "",
  follow_up_required: false,
  follow_up_date: "",
  customer_signature_url: "",
  report_pdf_url: "",
  internal_notes: "",
  created_by_user_id: "",
  updated_by_user_id: "",
  staff_members: [],
  equipment_items: [],
  attachments: []
};

const initialStaffForm = {
  user_id: "",
  role_on_visit: "Assistant Technician",
  is_lead: false,
  notes: ""
};

const initialEquipmentForm = {
  device_id: "",
  serial_number: "",
  product_type_name: "",
  brand_name: DISPLAY_COMPANY_NAME,
  model_name: "",
  firmware_version_before: "",
  firmware_version_after: "",
  issue_found: "",
  action_taken: "",
  technical_notes: "",
  equipment_outcome: "Pending Follow-up",
  requires_workshop_repair: false,
  requires_parts: false
};

const initialAttachmentForm = {
  uploaded_by_user_id: "",
  attachment_type: "Site Photo",
  file_name: "",
  file_url: "",
  file_type: "",
  file_size_bytes: "",
  description: "",
  include_in_report: true,
  is_customer_visible: true
};

const initialReportForm = {
  customer_email: "",
  customer_cc: "",
  internal_emails: "",
  internal_cc: "",
  send_customer_email: true,
  send_internal_email: true,
  include_internal_notes: true,
  report_photo_base64: "",
  report_photo_name: "",
  report_photo_caption: ""
};

const initialStatusForm = {
  visit_outcome: "Pending Follow-up",
  was_issue_resolved: "",
  follow_up_required: false,
  follow_up_date: "",
  next_action: "",
  recommendations: "",
  internal_notes: ""
};

const wizardSteps = [
  {
    number: 1,
    title: "Site Info",
    helper: "Customer, site, and location"
  },
  {
    number: 2,
    title: "Work Done",
    helper: "Timing, findings, and notes"
  },
  {
    number: 3,
    title: "Team & Devices",
    helper: "Staff and equipment checked"
  },
  {
    number: 4,
    title: "Links & Save",
    helper: "Proof links and final save"
  }
];

function formatDateTime(value) {
  if (!value) return "—";

  try {
    return new Date(String(value).replace(" ", "T")).toLocaleString("en-ZA", {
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

function formatDate(value) {
  if (!value) return "—";

  try {
    return new Date(String(value).replace(" ", "T")).toLocaleDateString("en-ZA", {
      year: "numeric",
      month: "short",
      day: "2-digit"
    });
  } catch {
    return value;
  }
}

function fallback(value, emptyText = "—") {
  if (value === undefined || value === null || value === "") return emptyText;
  return value;
}

function isTruthy(value) {
  return value === true || value === 1 || value === "1";
}

function getOutcomeClass(outcome) {
  const normalized = String(outcome || "").toLowerCase();

  if (normalized === "solved") return "case-status closed";
  if (normalized.includes("pending")) return "case-status neutral";
  if (
    normalized.includes("unresolved") ||
    normalized.includes("escalated") ||
    normalized.includes("requires")
  ) {
    return "case-status open";
  }

  return "case-status neutral";
}

function humanMinutes(minutes) {
  const value = Number(minutes || 0);

  if (!value) return "0 min";

  const hours = Math.floor(value / 60);
  const mins = value % 60;

  if (!hours) return `${mins} min`;

  return `${hours}h ${mins}m`;
}

function VisitCard({ visit }) {
  return (
    <article className="site-visit-card">
      <div className="site-visit-card-top">
        <div>
          <span className="section-kicker">Site Visit</span>
          <h3>{visit.visit_number || `Visit #${visit.visit_id}`}</h3>
          <p>
            {fallback(visit.customer_name)} ·{" "}
            {fallback(visit.plant_name || visit.site_name, "No plant/site name")}
          </p>
        </div>

        <span className={getOutcomeClass(visit.visit_outcome)}>
          {visit.visit_outcome}
        </span>
      </div>

      <div className="site-visit-metrics">
        <article>
          <span>Date</span>
          <strong>{formatDate(visit.visit_date)}</strong>
        </article>

        <article>
          <span>Time</span>
          <strong>{humanMinutes(visit.total_time_minutes)}</strong>
        </article>

        <article>
          <span>Equipment</span>
          <strong>{visit.equipment_count || 0}</strong>
        </article>

        <article>
          <span>Proof</span>
          <strong>{visit.attachment_count || 0}</strong>
        </article>
      </div>

      <div className="site-visit-card-details">
        <p>
          <strong>Staff:</strong> {fallback(visit.staff_attended, "Not assigned")}
        </p>
        <p>
          <strong>Linked case:</strong>{" "}
          {fallback(visit.case_number, "Standalone visit")}
        </p>
        <p>
          <strong>Serial:</strong>{" "}
          {fallback(visit.linked_device_serial_number, "No linked serial")}
        </p>
      </div>

      <div className="site-visit-card-actions">
        <Link
          to={`/site-visits/${visit.visit_id}`}
          className="btn btn-primary app-btn-primary"
        >
          Open Visit
        </Link>
      </div>
    </article>
  );
}

function InfoCard({ label, value, helper }) {
  return (
    <article className="site-info-card">
      <span>{label}</span>
      <strong>{fallback(value)}</strong>
      {helper && <small>{helper}</small>}
    </article>
  );
}

function TextBlock({ label, value }) {
  return (
    <article className="site-text-block">
      <span>{label}</span>
      <p>{fallback(value)}</p>
    </article>
  );
}

function CollapsiblePanel({
  title,
  subtitle,
  count,
  defaultOpen = false,
  children,
  rightLabel
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="collapsible-panel-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="collapsible-panel-title-wrap">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="collapsible-panel-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="collapsible-panel-body">{children}</div>}
    </section>
  );
}

function WizardNav({ currentStep, onStepChange }) {
  return (
    <div className="site-wizard-nav">
      {wizardSteps.map((step) => (
        <button
          type="button"
          key={step.number}
          className={`site-wizard-step ${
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

export default function SiteVisits() {
  const { visitId } = useParams();
  const navigate = useNavigate();

  const [lookups, setLookups] = useState({
    users: [],
    recentCustomers: [],
    recentDevices: [],
    recentCases: [],
    visitOutcomes: [],
    staffRoles: [],
    attachmentTypes: [],
    equipmentOutcomes: []
  });

  const [recentVisits, setRecentVisits] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createStep, setCreateStep] = useState(1);

  const [visitForm, setVisitForm] = useState(initialVisitForm);
  const [staffForm, setStaffForm] = useState(initialStaffForm);
  const [equipmentForm, setEquipmentForm] = useState(initialEquipmentForm);
  const [attachmentForm, setAttachmentForm] = useState(initialAttachmentForm);
  const [reportForm, setReportForm] = useState(initialReportForm);
  const [statusForm, setStatusForm] = useState(initialStatusForm);

  const [selectedVisit, setSelectedVisit] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState([]);
  const [selectedEquipment, setSelectedEquipment] = useState([]);
  const [selectedAttachments, setSelectedAttachments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingReport, setSendingReport] = useState(false);
  const [searching, setSearching] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reportDelivery, setReportDelivery] = useState(null);

  const isDetailsMode = Boolean(visitId);

  const filteredRecentVisits = useMemo(() => {
    if (activeFilter === "All") return recentVisits;

    return recentVisits.filter(
      (visit) => String(visit.visit_outcome || "") === activeFilter
    );
  }, [activeFilter, recentVisits]);

  const internalEmailSuggestions = useMemo(() => {
    return lookups.users
      .filter((user) =>
        ["Admin", "Manager", "QC", "Dispatch"].includes(user.role_name)
      )
      .map((user) => user.email)
      .filter(Boolean)
      .join(", ");
  }, [lookups.users]);

  const createSummary = useMemo(() => {
    return {
      staff: visitForm.staff_members.length,
      equipment: visitForm.equipment_items.length,
      links: visitForm.attachments.length,
      customer: visitForm.customer_name || "No customer yet",
      outcome: visitForm.visit_outcome || "Pending Follow-up"
    };
  }, [visitForm]);

  function updateVisitFormField(field, value) {
    setVisitForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateStaffForm(field, value) {
    setStaffForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateEquipmentForm(field, value) {
    setEquipmentForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateAttachmentForm(field, value) {
    setAttachmentForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateReportForm(field, value) {
    setReportForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateStatusForm(field, value) {
    setStatusForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  async function loadBaseData() {
    try {
      setLoading(true);
      setError("");

      const [lookupData, recentData] = await Promise.all([
        getSiteVisitLookups(),
        getRecentSiteVisits()
      ]);

      setLookups(lookupData);
      setRecentVisits(recentData.visits || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load site visit setup data."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadVisitDetails(id) {
    try {
      setLoadingDetails(true);
      setError("");
      setReportDelivery(null);

      const data = await getSiteVisitDetails(id);

      setSelectedVisit(data.visit);
      setSelectedStaff(data.staff || []);
      setSelectedEquipment(data.equipment || []);
      setSelectedAttachments(data.attachments || []);

      setStatusForm({
        visit_outcome: data.visit.visit_outcome || "Pending Follow-up",
        was_issue_resolved:
          data.visit.was_issue_resolved === null ||
          data.visit.was_issue_resolved === undefined
            ? ""
            : String(Boolean(data.visit.was_issue_resolved)),
        follow_up_required: isTruthy(data.visit.follow_up_required),
        follow_up_date: data.visit.follow_up_date || "",
        next_action: data.visit.next_action || "",
        recommendations: data.visit.recommendations || "",
        internal_notes: data.visit.internal_notes || ""
      });

      setReportForm((prev) => ({
        ...prev,
        customer_email: data.visit.contact_person_email || "",
        internal_emails: prev.internal_emails || internalEmailSuggestions
      }));
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load this site visit record."
      );
    } finally {
      setLoadingDetails(false);
    }
  }

  useEffect(() => {
    loadBaseData();
  }, []);

  useEffect(() => {
    if (visitId) {
      loadVisitDetails(visitId);
    } else {
      setSelectedVisit(null);
      setSelectedStaff([]);
      setSelectedEquipment([]);
      setSelectedAttachments([]);
      setReportDelivery(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitId, internalEmailSuggestions]);

  function applyCustomer(customerId) {
    const customer = lookups.recentCustomers.find(
      (item) => Number(item.customer_id) === Number(customerId)
    );

    if (!customer) {
      updateVisitFormField("customer_id", "");
      return;
    }

    setVisitForm((prev) => ({
      ...prev,
      customer_id: customer.customer_id,
      customer_name: customer.full_name || prev.customer_name,
      company_name: customer.company_name || prev.company_name,
      site_address: customer.address || prev.site_address,
      contact_person_phone: customer.phone || prev.contact_person_phone,
      contact_person_email: customer.email || prev.contact_person_email
    }));
  }

  function applyDevice(deviceId) {
    const device = lookups.recentDevices.find(
      (item) => Number(item.device_id) === Number(deviceId)
    );

    if (!device) {
      updateVisitFormField("device_id", "");
      return;
    }

    setVisitForm((prev) => ({
      ...prev,
      device_id: device.device_id
    }));

    setEquipmentForm((prev) => ({
      ...prev,
      device_id: device.device_id,
      serial_number: device.serial_number || prev.serial_number,
      product_type_name: device.product_type_name || prev.product_type_name,
      brand_name: device.brand_name || DISPLAY_COMPANY_NAME,
      model_name: device.model_name || prev.model_name
    }));
  }

  function applyCase(caseId) {
    const repairCase = lookups.recentCases.find(
      (item) => Number(item.case_id) === Number(caseId)
    );

    if (!repairCase) {
      updateVisitFormField("case_id", "");
      return;
    }

    setVisitForm((prev) => ({
      ...prev,
      case_id: repairCase.case_id,
      customer_name: repairCase.customer_name || prev.customer_name
    }));
  }

  async function handleSearch(event) {
    event.preventDefault();

    if (searchQuery.trim().length < 2) {
      setError("Enter at least 2 characters to search site visits.");
      return;
    }

    try {
      setSearching(true);
      setError("");
      setSuccess("");

      const data = await searchSiteVisits(searchQuery.trim());
      setSearchResults(data.visits || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not search site visits.");
    } finally {
      setSearching(false);
    }
  }

  function addStaffToDraft() {
    if (!staffForm.user_id) {
      setError("Select a staff member first.");
      return;
    }

    const user = lookups.users.find(
      (item) => Number(item.user_id) === Number(staffForm.user_id)
    );

    const alreadyAdded = visitForm.staff_members.some(
      (member) => Number(member.user_id) === Number(staffForm.user_id)
    );

    if (alreadyAdded) {
      setError("This staff member has already been added.");
      return;
    }

    setError("");

    setVisitForm((prev) => ({
      ...prev,
      staff_members: [
        ...prev.staff_members,
        {
          ...staffForm,
          full_name: user?.full_name || "Selected staff",
          email: user?.email || ""
        }
      ]
    }));

    setStaffForm(initialStaffForm);
  }

  function removeStaffFromDraft(userId) {
    setVisitForm((prev) => ({
      ...prev,
      staff_members: prev.staff_members.filter(
        (member) => Number(member.user_id) !== Number(userId)
      )
    }));
  }

  function addEquipmentToDraft() {
    if (!equipmentForm.device_id && !equipmentForm.serial_number.trim()) {
      setError("Add a serial number or choose an existing device.");
      return;
    }

    setError("");

    setVisitForm((prev) => ({
      ...prev,
      equipment_items: [...prev.equipment_items, equipmentForm]
    }));

    setEquipmentForm(initialEquipmentForm);
  }

  function removeEquipmentFromDraft(indexToRemove) {
    setVisitForm((prev) => ({
      ...prev,
      equipment_items: prev.equipment_items.filter(
        (_, index) => index !== indexToRemove
      )
    }));
  }

  function addAttachmentToDraft() {
    if (!attachmentForm.file_url.trim()) {
      setError("File URL is required for an attachment.");
      return;
    }

    setError("");

    setVisitForm((prev) => ({
      ...prev,
      attachments: [...prev.attachments, attachmentForm]
    }));

    setAttachmentForm(initialAttachmentForm);
  }

  function removeAttachmentFromDraft(indexToRemove) {
    setVisitForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((_, index) => index !== indexToRemove)
    }));
  }

  function closeCreateForm() {
    setShowCreateForm(false);
    setCreateStep(1);
    setError("");
  }

  async function handleCreateVisit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const result = await createSiteVisit(visitForm);

      setSuccess(
        `Site visit saved successfully. Reference: ${result.data.visit_number}`
      );

      setVisitForm({
        ...initialVisitForm,
        visit_date: new Date().toISOString().slice(0, 10)
      });

      setStaffForm(initialStaffForm);
      setEquipmentForm(initialEquipmentForm);
      setAttachmentForm(initialAttachmentForm);
      setShowCreateForm(false);
      setCreateStep(1);

      await loadBaseData();

      navigate(`/site-visits/${result.data.visit_id}`);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not save site visit record."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddStaffToSavedVisit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await addSiteVisitStaff(visitId, staffForm);

      setSuccess("Staff member added successfully.");
      setStaffForm(initialStaffForm);
      await loadVisitDetails(visitId);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add staff member.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddEquipmentToSavedVisit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await addSiteVisitEquipment(visitId, equipmentForm);

      setSuccess("Equipment record added successfully.");
      setEquipmentForm(initialEquipmentForm);
      await loadVisitDetails(visitId);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not add equipment record."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAttachmentToSavedVisit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await addSiteVisitAttachment(visitId, attachmentForm);

      setSuccess("Attachment added successfully.");
      setAttachmentForm(initialAttachmentForm);
      await loadVisitDetails(visitId);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add attachment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusUpdate(event) {
    event.preventDefault();

    if (!selectedVisit) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await updateSiteVisit(visitId, {
        ...selectedVisit,
        ...statusForm,
        was_issue_resolved:
          statusForm.was_issue_resolved === ""
            ? ""
            : statusForm.was_issue_resolved === "true",
        updated_by_user_id:
          statusForm.updated_by_user_id || selectedVisit.updated_by_user_id || ""
      });

      setSuccess("Site visit outcome updated successfully.");
      await loadVisitDetails(visitId);
      await loadBaseData();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not update site visit outcome."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleReportPhotoChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];
    const maxBytes = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      setError("Report photo must be a PNG or JPG file.");
      return;
    }

    if (file.size > maxBytes) {
      setError("Report photo is too large. Please choose an image smaller than 5MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setError("");
      setReportForm((prev) => ({
        ...prev,
        report_photo_base64: reader.result || "",
        report_photo_name: file.name
      }));
    };

    reader.onerror = () => {
      setError("Could not read the selected report photo.");
    };

    reader.readAsDataURL(file);
  }

  function removeReportPhoto() {
    setReportForm((prev) => ({
      ...prev,
      report_photo_base64: "",
      report_photo_name: "",
      report_photo_caption: ""
    }));
  }

  async function handleSendReport(event) {
    event.preventDefault();

    if (!selectedVisit) return;

    try {
      setSendingReport(true);
      setError("");
      setSuccess("");
      setReportDelivery(null);

      const result = await sendSiteVisitReport(visitId, reportForm);

      setReportDelivery(result.data?.delivery || null);
      setSuccess(result.message || "Site visit report process completed.");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not send site visit report."
      );
    } finally {
      setSendingReport(false);
    }
  }

  function buildReportHtml() {
    if (!selectedVisit) return "";

    const visibleAttachments = selectedAttachments.filter((item) =>
      isTruthy(item.include_in_report)
    );

    const staffRows =
      selectedStaff.length > 0
        ? selectedStaff
            .map(
              (item) => `
                <tr>
                  <td>${item.full_name || "—"}</td>
                  <td>${item.role_on_visit || "—"}</td>
                  <td>${item.is_lead ? "Yes" : "No"}</td>
                  <td>${item.notes || "—"}</td>
                </tr>
              `
            )
            .join("")
        : `<tr><td colspan="4">No staff records captured.</td></tr>`;

    const equipmentRows =
      selectedEquipment.length > 0
        ? selectedEquipment
            .map(
              (item) => `
                <tr>
                  <td>${item.serial_number || item.linked_device_serial_number || "—"}</td>
                  <td>${[item.product_type_name, item.model_name]
                    .filter(Boolean)
                    .join(" - ") || "—"}</td>
                  <td>${item.equipment_outcome || "—"}</td>
                  <td>${item.action_taken || item.issue_found || "—"}</td>
                </tr>
              `
            )
            .join("")
        : `<tr><td colspan="4">No equipment records captured.</td></tr>`;

    const attachmentBlocks =
      visibleAttachments.length > 0
        ? visibleAttachments
            .map(
              (item) => `
                <div class="link-card">
                  <strong>${item.attachment_type || "Attachment"}</strong>
                  <p>${item.description || item.file_name || "Supporting link"}</p>
                  <a href="${item.file_url}" target="_blank">${item.file_url}</a>
                </div>
              `
            )
            .join("")
        : `<p class="muted">No supporting links captured.</p>`;

    const photoBlock = reportForm.report_photo_base64
      ? `
        <section class="section avoid-break">
          <h2>Report Photo</h2>
          ${
            reportForm.report_photo_caption
              ? `<p>${reportForm.report_photo_caption}</p>`
              : ""
          }
          <img class="report-photo" src="${reportForm.report_photo_base64}" alt="Report proof" />
        </section>
      `
      : "";

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Site Visit Report - ${selectedVisit.visit_number}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 28px;
              font-family: Arial, Helvetica, sans-serif;
              color: #17211d;
              background: #f4f7f6;
            }
            .report {
              max-width: 860px;
              margin: 0 auto;
              background: #ffffff;
              border: 1px solid #dfe8e4;
              border-radius: 18px;
              padding: 28px;
            }
            .header {
              display: flex;
              justify-content: space-between;
              gap: 20px;
              border-bottom: 2px solid #128246;
              padding-bottom: 18px;
              margin-bottom: 18px;
            }
            .brand {
              display: flex;
              gap: 14px;
              align-items: flex-start;
            }
            .brand-mark {
              width: 58px;
              height: 58px;
              flex: 0 0 58px;
              display: grid;
              place-items: center;
              border: 1px solid #b9e2ca;
              border-radius: 16px;
              background: #e8f6ef;
              color: #0b6334;
              font-size: 21px;
              font-weight: 900;
              letter-spacing: -0.04em;
            }
            .brand h1 {
              margin: 0;
              color: #128246;
              font-size: 23px;
              line-height: 1.1;
            }
            .brand p {
              margin: 5px 0 0;
              color: #64746d;
              font-size: 12px;
            }
            .reference {
              min-width: 250px;
              text-align: right;
              border: 1px solid #128246;
              background: #e8f6ef;
              border-radius: 14px;
              padding: 14px;
            }
            .reference span {
              display: block;
              color: #64746d;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
            }
            .reference strong {
              display: block;
              margin-top: 5px;
              color: #0b6334;
              font-size: 21px;
            }
            .section {
              margin-top: 20px;
            }
            .section h2 {
              margin: 0 0 10px;
              color: #128246;
              font-size: 16px;
              border-bottom: 1px solid #dfe8e4;
              padding-bottom: 8px;
            }
            .grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 10px;
            }
            .field,
            .text-block,
            .link-card {
              border: 1px solid #dfe8e4;
              border-radius: 12px;
              background: #fbfdfc;
              padding: 12px;
            }
            .field span,
            .text-block span {
              display: block;
              color: #64746d;
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              margin-bottom: 5px;
            }
            .field strong,
            .text-block p {
              margin: 0;
              color: #17211d;
              font-size: 13px;
              line-height: 1.45;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 12px;
            }
            th,
            td {
              border: 1px solid #dfe8e4;
              padding: 9px;
              text-align: left;
              vertical-align: top;
            }
            th {
              background: #e8f6ef;
              color: #0b6334;
            }
            .link-card {
              margin-bottom: 10px;
              word-break: break-word;
            }
            .link-card strong {
              color: #17211d;
            }
            .link-card p {
              margin: 5px 0;
              color: #64746d;
            }
            .link-card a {
              color: #128246;
              font-weight: 700;
              text-decoration: none;
            }
            .report-photo {
              display: block;
              width: 100%;
              max-height: 420px;
              object-fit: contain;
              border: 1px solid #dfe8e4;
              border-radius: 12px;
              background: #ffffff;
            }
            .signatures {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 20px;
              margin-top: 40px;
            }
            .signature {
              border-top: 1px solid #17211d;
              padding-top: 8px;
              color: #64746d;
              font-size: 12px;
            }
            .muted {
              color: #64746d;
            }
            .footer {
              margin-top: 24px;
              padding-top: 14px;
              border-top: 1px solid #dfe8e4;
              color: #64746d;
              font-size: 12px;
              line-height: 1.5;
            }
            .avoid-break {
              break-inside: avoid;
            }
            @media print {
              body { background: #ffffff; padding: 0; }
              .report { border: 0; border-radius: 0; max-width: none; }
              .avoid-break { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <main class="report">
            <header class="header">
              <div class="brand">
                <div class="brand-mark" aria-label="${DISPLAY_COMPANY_NAME}">
                  ${DISPLAY_COMPANY_INITIALS}
                </div>
                <div>
                  <h1>${DISPLAY_COMPANY_NAME} Site Visit Report</h1>
                  <p>After-Sales Field Service</p>
                  <p>Date: ${formatDate(selectedVisit.visit_date)}</p>
                </div>
              </div>

              <div class="reference">
                <span>Visit Reference</span>
                <strong>${selectedVisit.visit_number}</strong>
              </div>
            </header>

            <section class="section">
              <h2>Customer / Site Information</h2>
              <div class="grid">
                <div class="field"><span>Customer / Site Owner</span><strong>${fallback(selectedVisit.customer_name)}</strong></div>
                <div class="field"><span>Company</span><strong>${fallback(selectedVisit.company_name)}</strong></div>
                <div class="field"><span>Plant / Site</span><strong>${fallback(selectedVisit.plant_name || selectedVisit.site_name)}</strong></div>
                <div class="field"><span>Contact Person</span><strong>${fallback(selectedVisit.contact_person_name)}</strong></div>
                <div class="field"><span>Contact Phone</span><strong>${fallback(selectedVisit.contact_person_phone)}</strong></div>
                <div class="field"><span>Contact Email</span><strong>${fallback(selectedVisit.contact_person_email)}</strong></div>
              </div>
              <div class="text-block" style="margin-top:10px;"><span>Site Address / Location</span><p>${fallback(selectedVisit.site_address || selectedVisit.site_location_description)}</p></div>
            </section>

            <section class="section">
              <h2>Visit Timing / Outcome</h2>
              <div class="grid">
                <div class="field"><span>Arrival</span><strong>${formatDateTime(selectedVisit.arrival_datetime)}</strong></div>
                <div class="field"><span>Departure</span><strong>${formatDateTime(selectedVisit.departure_datetime)}</strong></div>
                <div class="field"><span>Total Time</span><strong>${humanMinutes(selectedVisit.total_time_minutes)}</strong></div>
                <div class="field"><span>Outcome</span><strong>${fallback(selectedVisit.visit_outcome)}</strong></div>
              </div>
            </section>

            <section class="section">
              <h2>Staff Attended</h2>
              <table>
                <thead><tr><th>Name</th><th>Role</th><th>Lead</th><th>Notes</th></tr></thead>
                <tbody>${staffRows}</tbody>
              </table>
            </section>

            <section class="section">
              <h2>Equipment Checked</h2>
              <table>
                <thead><tr><th>Serial</th><th>Device</th><th>Outcome</th><th>Action / Finding</th></tr></thead>
                <tbody>${equipmentRows}</tbody>
              </table>
            </section>

            <section class="section">
              <h2>Work Performed / Technical Notes</h2>
              <div class="text-block"><span>Reason for Site Visit</span><p>${fallback(selectedVisit.service_request_reason)}</p></div>
              <div class="text-block" style="margin-top:10px;"><span>Issue Found</span><p>${fallback(selectedVisit.issue_found)}</p></div>
              <div class="text-block" style="margin-top:10px;"><span>Work Completed</span><p>${fallback(selectedVisit.work_completed)}</p></div>
              <div class="text-block" style="margin-top:10px;"><span>Technical Notes</span><p>${fallback(selectedVisit.technical_notes)}</p></div>
              <div class="text-block" style="margin-top:10px;"><span>Recommendations / Next Action</span><p>${fallback(selectedVisit.recommendations || selectedVisit.next_action)}</p></div>
            </section>

            <section class="section">
              <h2>Supporting Links / Attachments</h2>
              ${attachmentBlocks}
            </section>

            ${photoBlock}

            <section class="signatures avoid-break">
              <div class="signature">Customer / Site Representative</div>
              <div class="signature">${DISPLAY_COMPANY_NAME} Technician</div>
            </section>

            <footer class="footer">
              This report is linked to the visit reference above and should be kept for after-sales service records.
            </footer>
          </main>
        </body>
      </html>
    `;
  }

  function handlePrintReport() {
    if (!selectedVisit) return;

    const printWindow = window.open("", "_blank", "width=900,height=900");

    if (!printWindow) {
      setError("Could not open print window. Please allow pop-ups and try again.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(buildReportHtml());
    printWindow.document.close();
    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
    }, 500);
  }

  if (loading) {
    return (
      <div className="form-page">
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading site visits...
        </div>
      </div>
    );
  }

  return (
    <div className="form-page site-visits-page">
      <div className="form-page-header site-visit-hero">
        <div>
          <span className="section-kicker">Field Service</span>
          <h2>{isDetailsMode ? "Site Visit Details" : "Site Visits"}</h2>
          <p>
            Record client site visits, staff attendance, equipment checked,
            technical notes, outcomes, follow-ups, report emails, and proof links.
          </p>
        </div>

        <div className="form-header-badge">
          <span>Records Into</span>
          <strong>Site Visits</strong>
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

      {isDetailsMode ? (
        <>
          <div className="form-actions compact mb-3 site-sticky-actions">
            <Link
              to="/site-visits"
              className="btn btn-outline-secondary app-btn-secondary"
            >
              Back to Site Visits
            </Link>

            {selectedVisit && (
              <button
                type="button"
                className="btn btn-outline-success"
                onClick={handlePrintReport}
              >
                Print / Save Report
              </button>
            )}
          </div>

          {loadingDetails ? (
            <div className="form-loading-card">
              <span className="spinner-border spinner-border-sm me-2" />
              Loading site visit details...
            </div>
          ) : selectedVisit ? (
            <>
              <section className="site-visit-detail-hero">
                <div>
                  <span className="section-kicker">Visit Record</span>
                  <h3>{selectedVisit.visit_number}</h3>

                  <div className="case-detail-hero-meta">
                    <span className={getOutcomeClass(selectedVisit.visit_outcome)}>
                      {selectedVisit.visit_outcome}
                    </span>

                    {isTruthy(selectedVisit.follow_up_required) ? (
                      <span className="overdue-badge">Follow-up required</span>
                    ) : (
                      <span className="case-status closed">No follow-up</span>
                    )}
                  </div>
                </div>

                <div className="site-visit-detail-grid">
                  <InfoCard
                    label="Customer"
                    value={selectedVisit.customer_name}
                    helper={selectedVisit.company_name}
                  />
                  <InfoCard
                    label="Site"
                    value={selectedVisit.plant_name || selectedVisit.site_name}
                    helper={selectedVisit.site_address}
                  />
                  <InfoCard
                    label="Time on Site"
                    value={humanMinutes(selectedVisit.total_time_minutes)}
                    helper={`${formatDateTime(selectedVisit.arrival_datetime)} → ${formatDateTime(selectedVisit.departure_datetime)}`}
                  />
                  <InfoCard
                    label="Linked Records"
                    value={selectedVisit.case_number || "Standalone visit"}
                    helper={selectedVisit.linked_device_serial_number}
                  />
                </div>
              </section>

              <section className="form-card site-work-card">
                <div className="form-card-header">
                  <div>
                    <h3>Work Performed / Technical Notes</h3>
                    <p>The core visit summary stays visible for quick reading.</p>
                  </div>
                </div>

                <div className="site-text-grid">
                  <TextBlock
                    label="Reason for Visit"
                    value={selectedVisit.service_request_reason}
                  />
                  <TextBlock label="Issue Found" value={selectedVisit.issue_found} />
                  <TextBlock
                    label="Work Completed"
                    value={selectedVisit.work_completed}
                  />
                  <TextBlock
                    label="Technical Notes"
                    value={selectedVisit.technical_notes}
                  />
                  <TextBlock
                    label="Recommendations"
                    value={selectedVisit.recommendations}
                  />
                  <TextBlock label="Next Action" value={selectedVisit.next_action} />
                </div>
              </section>

              <div className="site-collapse-stack">
                <CollapsiblePanel
                  title="Staff Attended"
                  subtitle="People who went to the site."
                  count={selectedStaff.length}
                  defaultOpen={false}
                >
                  {selectedStaff.length === 0 ? (
                    <div className="detail-empty-state">No staff added yet.</div>
                  ) : (
                    <div className="table-responsive detail-table-wrap">
                      <table className="table detail-table align-middle">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Role</th>
                            <th>Lead</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedStaff.map((item) => (
                            <tr key={item.visit_staff_id}>
                              <td>{item.full_name}</td>
                              <td>{item.role_on_visit}</td>
                              <td>{item.is_lead ? "Yes" : "No"}</td>
                              <td>{fallback(item.notes)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CollapsiblePanel>

                <CollapsiblePanel
                  title="Equipment Checked"
                  subtitle="Inverters, batteries, serial numbers, and outcomes."
                  count={selectedEquipment.length}
                  defaultOpen={false}
                >
                  {selectedEquipment.length === 0 ? (
                    <div className="detail-empty-state">No equipment added yet.</div>
                  ) : (
                    <div className="table-responsive detail-table-wrap">
                      <table className="table detail-table align-middle">
                        <thead>
                          <tr>
                            <th>Serial</th>
                            <th>Device</th>
                            <th>Outcome</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedEquipment.map((item) => (
                            <tr key={item.visit_equipment_id}>
                              <td>
                                {fallback(
                                  item.serial_number ||
                                    item.linked_device_serial_number
                                )}
                              </td>
                              <td>
                                {fallback(item.product_type_name)}{" "}
                                {item.model_name ? `· ${item.model_name}` : ""}
                              </td>
                              <td>{item.equipment_outcome}</td>
                              <td>{fallback(item.action_taken)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CollapsiblePanel>

                <CollapsiblePanel
                  title="Update Visit Outcome"
                  subtitle="Use this when the team returns, follows up, or closes the visit."
                  rightLabel={selectedVisit.visit_outcome}
                  defaultOpen={false}
                >
                  <form onSubmit={handleStatusUpdate}>
                    <div className="form-grid">
                      <div className="form-field">
                        <label>Outcome</label>
                        <select
                          className="form-select"
                          value={statusForm.visit_outcome}
                          onChange={(event) =>
                            updateStatusForm("visit_outcome", event.target.value)
                          }
                        >
                          {lookups.visitOutcomes.map((outcome) => (
                            <option key={outcome} value={outcome}>
                              {outcome}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Issue Resolved?</label>
                        <select
                          className="form-select"
                          value={statusForm.was_issue_resolved}
                          onChange={(event) =>
                            updateStatusForm(
                              "was_issue_resolved",
                              event.target.value
                            )
                          }
                        >
                          <option value="">Not specified</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      </div>

                      <div className="form-field form-field-wide">
                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={statusForm.follow_up_required}
                            onChange={(event) =>
                              updateStatusForm(
                                "follow_up_required",
                                event.target.checked
                              )
                            }
                          />
                          Follow-up required
                        </label>
                      </div>

                      {statusForm.follow_up_required && (
                        <div className="form-field">
                          <label>Follow-up Date</label>
                          <input
                            type="date"
                            className="form-control"
                            value={statusForm.follow_up_date || ""}
                            onChange={(event) =>
                              updateStatusForm(
                                "follow_up_date",
                                event.target.value
                              )
                            }
                          />
                        </div>
                      )}

                      <div className="form-field form-field-wide">
                        <label>Next Action</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={statusForm.next_action || ""}
                          onChange={(event) =>
                            updateStatusForm("next_action", event.target.value)
                          }
                          placeholder="What must happen next?"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Recommendations</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={statusForm.recommendations || ""}
                          onChange={(event) =>
                            updateStatusForm("recommendations", event.target.value)
                          }
                          placeholder="Customer advice or technical recommendation"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Internal Notes</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={statusForm.internal_notes || ""}
                          onChange={(event) =>
                            updateStatusForm("internal_notes", event.target.value)
                          }
                          placeholder="Internal follow-up notes"
                        />
                      </div>
                    </div>

                    <div className="form-actions compact">
                      <button
                        type="submit"
                        className="btn btn-primary app-btn-primary"
                        disabled={saving}
                      >
                        {saving ? "Updating..." : "Update Outcome"}
                      </button>
                    </div>
                  </form>
                </CollapsiblePanel>

                <CollapsiblePanel
                  title="Add Staff / Equipment"
                  subtitle="Add more people or additional devices checked on site."
                  defaultOpen={false}
                >
                  <div className="site-visit-main-grid no-margin">
                    <form onSubmit={handleAddStaffToSavedVisit} className="form-card inner-card">
                      <div className="form-card-header">
                        <div>
                          <h3>Add Staff</h3>
                          <p>Add another person who attended this visit.</p>
                        </div>
                      </div>

                      <div className="form-grid">
                        <div className="form-field">
                          <label>Staff Member *</label>
                          <select
                            className="form-select"
                            value={staffForm.user_id}
                            onChange={(event) =>
                              updateStaffForm("user_id", event.target.value)
                            }
                            required
                          >
                            <option value="">Select staff</option>
                            {lookups.users.map((user) => (
                              <option key={user.user_id} value={user.user_id}>
                                {user.full_name} - {user.role_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field">
                          <label>Role on Visit</label>
                          <select
                            className="form-select"
                            value={staffForm.role_on_visit}
                            onChange={(event) =>
                              updateStaffForm("role_on_visit", event.target.value)
                            }
                          >
                            {lookups.staffRoles.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field form-field-wide">
                          <label>
                            <input
                              type="checkbox"
                              className="form-check-input me-2"
                              checked={staffForm.is_lead}
                              onChange={(event) =>
                                updateStaffForm("is_lead", event.target.checked)
                              }
                            />
                            Lead technician
                          </label>
                        </div>
                      </div>

                      <div className="form-actions compact">
                        <button
                          type="submit"
                          className="btn btn-primary app-btn-primary"
                          disabled={saving}
                        >
                          Add Staff
                        </button>
                      </div>
                    </form>

                    <form
                      onSubmit={handleAddEquipmentToSavedVisit}
                      className="form-card inner-card"
                    >
                      <div className="form-card-header">
                        <div>
                          <h3>Add Equipment</h3>
                          <p>Add another device or serial number checked on site.</p>
                        </div>
                      </div>

                      <div className="form-grid">
                        <div className="form-field">
                          <label>Serial Number</label>
                          <input
                            className="form-control"
                            value={equipmentForm.serial_number}
                            onChange={(event) =>
                              updateEquipmentForm(
                                "serial_number",
                                event.target.value
                              )
                            }
                            placeholder="Example: 123456789"
                          />
                        </div>

                        <div className="form-field">
                          <label>Product Type</label>
                          <input
                            className="form-control"
                            value={equipmentForm.product_type_name}
                            onChange={(event) =>
                              updateEquipmentForm(
                                "product_type_name",
                                event.target.value
                              )
                            }
                            placeholder="Inverter / Battery"
                          />
                        </div>

                        <div className="form-field">
                          <label>Model</label>
                          <input
                            className="form-control"
                            value={equipmentForm.model_name}
                            onChange={(event) =>
                              updateEquipmentForm("model_name", event.target.value)
                            }
                            placeholder="Example: IVEM5048"
                          />
                        </div>

                        <div className="form-field">
                          <label>Outcome</label>
                          <select
                            className="form-select"
                            value={equipmentForm.equipment_outcome}
                            onChange={(event) =>
                              updateEquipmentForm(
                                "equipment_outcome",
                                event.target.value
                              )
                            }
                          >
                            {lookups.equipmentOutcomes.map((outcome) => (
                              <option key={outcome} value={outcome}>
                                {outcome}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field form-field-wide">
                          <label>Action Taken</label>
                          <input
                            className="form-control"
                            value={equipmentForm.action_taken}
                            onChange={(event) =>
                              updateEquipmentForm("action_taken", event.target.value)
                            }
                            placeholder="What was done?"
                          />
                        </div>
                      </div>

                      <div className="form-actions compact">
                        <button
                          type="submit"
                          className="btn btn-primary app-btn-primary"
                          disabled={saving}
                        >
                          Add Equipment
                        </button>
                      </div>
                    </form>
                  </div>
                </CollapsiblePanel>

                <CollapsiblePanel
                  title="Attachments / Supporting Links"
                  subtitle="Photos, Drive links, reports, signatures, and proof records."
                  count={selectedAttachments.length}
                  defaultOpen={false}
                >
                  <form onSubmit={handleAddAttachmentToSavedVisit}>
                    <div className="form-grid">
                      <div className="form-field">
                        <label>Attachment Type</label>
                        <select
                          className="form-select"
                          value={attachmentForm.attachment_type}
                          onChange={(event) =>
                            updateAttachmentForm(
                              "attachment_type",
                              event.target.value
                            )
                          }
                        >
                          {lookups.attachmentTypes.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>File Name</label>
                        <input
                          className="form-control"
                          value={attachmentForm.file_name}
                          onChange={(event) =>
                            updateAttachmentForm("file_name", event.target.value)
                          }
                          placeholder="Example: site-photo.jpg"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>File URL *</label>
                        <input
                          className="form-control"
                          value={attachmentForm.file_url}
                          onChange={(event) =>
                            updateAttachmentForm("file_url", event.target.value)
                          }
                          placeholder="Paste image, PDF, Drive, or proof URL"
                          required
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Description</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          value={attachmentForm.description}
                          onChange={(event) =>
                            updateAttachmentForm("description", event.target.value)
                          }
                          placeholder="What does this link show?"
                        />
                      </div>

                      <div className="form-field form-field-wide site-check-row">
                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={attachmentForm.include_in_report}
                            onChange={(event) =>
                              updateAttachmentForm(
                                "include_in_report",
                                event.target.checked
                              )
                            }
                          />
                          Include in report
                        </label>

                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={attachmentForm.is_customer_visible}
                            onChange={(event) =>
                              updateAttachmentForm(
                                "is_customer_visible",
                                event.target.checked
                              )
                            }
                          />
                          Customer visible
                        </label>
                      </div>
                    </div>

                    <div className="form-actions compact">
                      <button
                        type="submit"
                        className="btn btn-primary app-btn-primary"
                        disabled={saving}
                      >
                        Add Attachment
                      </button>
                    </div>
                  </form>

                  {selectedAttachments.length > 0 && (
                    <div className="site-link-list">
                      {selectedAttachments.map((item) => (
                        <article key={item.site_visit_attachment_id}>
                          <span>{item.attachment_type}</span>
                          <strong>{fallback(item.file_name, "Supporting link")}</strong>
                          <p>{fallback(item.description, "No description")}</p>
                          <a
                            href={item.file_url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open link
                          </a>
                        </article>
                      ))}
                    </div>
                  )}
                </CollapsiblePanel>

                <CollapsiblePanel
                  title="Send Site Visit Report"
                  subtitle="Email branded PDF to customer and internal team."
                  rightLabel={reportDelivery ? "Last send available" : "PDF report"}
                  defaultOpen={false}
                >
                  <form onSubmit={handleSendReport}>
                    {reportDelivery && (
                      <div className="site-report-delivery">
                        <article>
                          <span>Customer Email</span>
                          <strong>{reportDelivery.customer?.status}</strong>
                          <p>{reportDelivery.customer?.message}</p>
                        </article>

                        <article>
                          <span>Internal Email</span>
                          <strong>{reportDelivery.internal?.status}</strong>
                          <p>{reportDelivery.internal?.message}</p>
                        </article>
                      </div>
                    )}

                    <div className="form-grid">
                      <div className="form-field form-field-wide site-check-row">
                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={reportForm.send_customer_email}
                            onChange={(event) =>
                              updateReportForm(
                                "send_customer_email",
                                event.target.checked
                              )
                            }
                          />
                          Send customer email
                        </label>

                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={reportForm.send_internal_email}
                            onChange={(event) =>
                              updateReportForm(
                                "send_internal_email",
                                event.target.checked
                              )
                            }
                          />
                          Send internal email
                        </label>
                      </div>

                      <div className="form-field">
                        <label>Customer Email</label>
                        <input
                          className="form-control"
                          value={reportForm.customer_email}
                          onChange={(event) =>
                            updateReportForm("customer_email", event.target.value)
                          }
                          placeholder="customer@email.com"
                        />
                      </div>

                      <div className="form-field">
                        <label>Customer CC</label>
                        <input
                          className="form-control"
                          value={reportForm.customer_cc}
                          onChange={(event) =>
                            updateReportForm("customer_cc", event.target.value)
                          }
                          placeholder="Optional CC"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Internal Recipients</label>
                        <input
                          className="form-control"
                          value={reportForm.internal_emails}
                          onChange={(event) =>
                            updateReportForm("internal_emails", event.target.value)
                          }
                          placeholder="admin@email.com, manager@email.com"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Internal CC</label>
                        <input
                          className="form-control"
                          value={reportForm.internal_cc}
                          onChange={(event) =>
                            updateReportForm("internal_cc", event.target.value)
                          }
                          placeholder="Optional internal CC"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={reportForm.include_internal_notes}
                            onChange={(event) =>
                              updateReportForm(
                                "include_internal_notes",
                                event.target.checked
                              )
                            }
                          />
                          Include internal notes in internal copy
                        </label>
                      </div>

                      <div className="form-field form-field-wide">
                        <div className="dispatch-proof-upload-card">
                          <div>
                            <span className="section-kicker">Report Photo</span>
                            <h4>Attach optional photo</h4>
                            <p>
                              This photo is included in the report PDF being sent
                              now. PNG or JPG, up to 5MB.
                            </p>
                          </div>

                          <div className="dispatch-proof-actions">
                            <label className="btn btn-outline-secondary app-btn-secondary">
                              Choose Image
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/jpg"
                                onChange={handleReportPhotoChange}
                                hidden
                              />
                            </label>

                            {reportForm.report_photo_base64 && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                onClick={removeReportPhoto}
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          {reportForm.report_photo_base64 && (
                            <div className="dispatch-proof-preview">
                              <img
                                src={reportForm.report_photo_base64}
                                alt="Report proof preview"
                              />
                              <small>
                                {reportForm.report_photo_name ||
                                  "Report photo selected"}
                              </small>
                            </div>
                          )}
                        </div>
                      </div>

                      {reportForm.report_photo_base64 && (
                        <div className="form-field form-field-wide">
                          <label>Photo Caption</label>
                          <input
                            className="form-control"
                            value={reportForm.report_photo_caption}
                            onChange={(event) =>
                              updateReportForm(
                                "report_photo_caption",
                                event.target.value
                              )
                            }
                            placeholder="Example: Inverter condition before service"
                          />
                        </div>
                      )}
                    </div>

                    <div className="form-actions compact">
                      <button
                        type="button"
                        className="btn btn-outline-success"
                        onClick={handlePrintReport}
                      >
                        Print / Save Report
                      </button>

                      <button
                        type="submit"
                        className="btn btn-primary app-btn-primary"
                        disabled={sendingReport}
                      >
                        {sendingReport ? "Sending Report..." : "Send Report"}
                      </button>
                    </div>
                  </form>
                </CollapsiblePanel>
              </div>
            </>
          ) : (
            <section className="placeholder-card">
              <span className="section-kicker">Not Found</span>
              <h2>Site visit record could not be loaded</h2>
              <p>Go back to the Site Visits page and open the record again.</p>
              <Link to="/site-visits" className="btn btn-primary app-btn-primary">
                Back to Site Visits
              </Link>
            </section>
          )}
        </>
      ) : (
        <>
          <section className="site-visit-control-card">
            <div>
              <span className="section-kicker">Site Visit Control</span>
              <h3>Find, view, or create a field service record</h3>
              <p>
                Search existing visits first, then create a new visit only when a
                new on-site job needs to be captured.
              </p>
            </div>

            <div className="site-control-actions">
              <form onSubmit={handleSearch} className="dispatch-search-row">
                <input
                  className="form-control"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search visit reference, customer, site, serial, case, or staff..."
                />

                <button
                  type="submit"
                  className="btn btn-primary app-btn-primary"
                  disabled={searching}
                >
                  {searching ? "Searching..." : "Search"}
                </button>
              </form>

              <button
                type="button"
                className={`btn ${
                  showCreateForm ? "btn-outline-secondary" : "btn-primary"
                } ${showCreateForm ? "app-btn-secondary" : "app-btn-primary"}`}
                onClick={() => {
                  setShowCreateForm((prev) => !prev);
                  setError("");
                  setSuccess("");
                }}
              >
                {showCreateForm ? "Hide Form" : "Create New Site Visit"}
              </button>
            </div>
          </section>

          {searchResults.length > 0 && (
            <section className="form-card">
              <div className="form-card-header">
                <div>
                  <h3>Search Results</h3>
                  <p>{searchResults.length} matching record(s).</p>
                </div>
              </div>

              <div className="site-visit-card-grid">
                {searchResults.map((visit) => (
                  <VisitCard key={visit.visit_id} visit={visit} />
                ))}
              </div>
            </section>
          )}

          {showCreateForm && (
            <form onSubmit={handleCreateVisit} className="site-wizard-card">
              <div className="site-wizard-header">
                <div>
                  <span className="section-kicker">New Site Visit</span>
                  <h3>Create field service record</h3>
                  <p>
                    Complete the visit record step by step. You can still add
                    more staff, equipment, photos, and reports after saving.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={closeCreateForm}
                >
                  Cancel
                </button>
              </div>

              <WizardNav currentStep={createStep} onStepChange={setCreateStep} />

              <div className="site-wizard-summary">
                <article>
                  <span>Customer</span>
                  <strong>{createSummary.customer}</strong>
                </article>
                <article>
                  <span>Outcome</span>
                  <strong>{createSummary.outcome}</strong>
                </article>
                <article>
                  <span>Staff</span>
                  <strong>{createSummary.staff}</strong>
                </article>
                <article>
                  <span>Equipment</span>
                  <strong>{createSummary.equipment}</strong>
                </article>
                <article>
                  <span>Links</span>
                  <strong>{createSummary.links}</strong>
                </article>
              </div>

              {createStep === 1 && (
                <section className="site-wizard-panel">
                  <div className="form-card-header no-padding">
                    <div>
                      <h3>Step 1 — Site and Customer Information</h3>
                      <p>Link existing records where useful, or capture a standalone visit.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label>Link Existing Customer</label>
                      <select
                        className="form-select"
                        value={visitForm.customer_id}
                        onChange={(event) => applyCustomer(event.target.value)}
                      >
                        <option value="">Standalone / not linked</option>
                        {lookups.recentCustomers.map((customer) => (
                          <option
                            key={customer.customer_id}
                            value={customer.customer_id}
                          >
                            {customer.full_name}{" "}
                            {customer.company_name ? `- ${customer.company_name}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label>Link Existing Case</label>
                      <select
                        className="form-select"
                        value={visitForm.case_id}
                        onChange={(event) => applyCase(event.target.value)}
                      >
                        <option value="">No linked case</option>
                        {lookups.recentCases.map((repairCase) => (
                          <option key={repairCase.case_id} value={repairCase.case_id}>
                            {repairCase.case_number} - {repairCase.customer_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label>Customer / Site Owner *</label>
                      <input
                        className="form-control"
                        value={visitForm.customer_name}
                        onChange={(event) =>
                          updateVisitFormField("customer_name", event.target.value)
                        }
                        placeholder="Customer or site owner name"
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label>Company</label>
                      <input
                        className="form-control"
                        value={visitForm.company_name}
                        onChange={(event) =>
                          updateVisitFormField("company_name", event.target.value)
                        }
                        placeholder="Company name if applicable"
                      />
                    </div>

                    <div className="form-field">
                      <label>Plant Name</label>
                      <input
                        className="form-control"
                        value={visitForm.plant_name}
                        onChange={(event) =>
                          updateVisitFormField("plant_name", event.target.value)
                        }
                        placeholder="Example: Main Plant"
                      />
                    </div>

                    <div className="form-field">
                      <label>Site Name</label>
                      <input
                        className="form-control"
                        value={visitForm.site_name}
                        onChange={(event) =>
                          updateVisitFormField("site_name", event.target.value)
                        }
                        placeholder="Site nickname or area"
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Site Address</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={visitForm.site_address}
                        onChange={(event) =>
                          updateVisitFormField("site_address", event.target.value)
                        }
                        placeholder="Full site address"
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Google Maps / Location Link</label>
                      <input
                        className="form-control"
                        value={visitForm.google_maps_url}
                        onChange={(event) =>
                          updateVisitFormField("google_maps_url", event.target.value)
                        }
                        placeholder="Paste Google Maps link if available"
                      />
                    </div>

                    <div className="form-field">
                      <label>Contact Person</label>
                      <input
                        className="form-control"
                        value={visitForm.contact_person_name}
                        onChange={(event) =>
                          updateVisitFormField(
                            "contact_person_name",
                            event.target.value
                          )
                        }
                        placeholder="Person met on site"
                      />
                    </div>

                    <div className="form-field">
                      <label>Contact Phone</label>
                      <input
                        className="form-control"
                        value={visitForm.contact_person_phone}
                        onChange={(event) =>
                          updateVisitFormField(
                            "contact_person_phone",
                            event.target.value
                          )
                        }
                        placeholder="Phone number"
                      />
                    </div>

                    <div className="form-field">
                      <label>Contact Email</label>
                      <input
                        className="form-control"
                        value={visitForm.contact_person_email}
                        onChange={(event) =>
                          updateVisitFormField(
                            "contact_person_email",
                            event.target.value
                          )
                        }
                        placeholder="customer@email.com"
                      />
                    </div>
                  </div>
                </section>
              )}

              {createStep === 2 && (
                <section className="site-wizard-panel">
                  <div className="form-card-header no-padding">
                    <div>
                      <h3>Step 2 — Visit Timing and Work Performed</h3>
                      <p>Capture when the team arrived, what they found, and the outcome.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label>Visit Date *</label>
                      <input
                        type="date"
                        className="form-control"
                        value={visitForm.visit_date}
                        onChange={(event) =>
                          updateVisitFormField("visit_date", event.target.value)
                        }
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label>Outcome</label>
                      <select
                        className="form-select"
                        value={visitForm.visit_outcome}
                        onChange={(event) =>
                          updateVisitFormField("visit_outcome", event.target.value)
                        }
                      >
                        {lookups.visitOutcomes.map((outcome) => (
                          <option key={outcome} value={outcome}>
                            {outcome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label>Arrival Time</label>
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={visitForm.arrival_datetime}
                        onChange={(event) =>
                          updateVisitFormField("arrival_datetime", event.target.value)
                        }
                      />
                    </div>

                    <div className="form-field">
                      <label>Departure Time</label>
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={visitForm.departure_datetime}
                        onChange={(event) =>
                          updateVisitFormField(
                            "departure_datetime",
                            event.target.value
                          )
                        }
                      />
                    </div>

                    <div className="form-field">
                      <label>Issue Resolved?</label>
                      <select
                        className="form-select"
                        value={visitForm.was_issue_resolved}
                        onChange={(event) =>
                          updateVisitFormField("was_issue_resolved", event.target.value)
                        }
                      >
                        <option value="">Not specified</option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    </div>

                    <div className="form-field form-field-wide">
                      <label>
                        <input
                          type="checkbox"
                          className="form-check-input me-2"
                          checked={visitForm.follow_up_required}
                          onChange={(event) =>
                            updateVisitFormField(
                              "follow_up_required",
                              event.target.checked
                            )
                          }
                        />
                        Follow-up required
                      </label>
                    </div>

                    {visitForm.follow_up_required && (
                      <div className="form-field">
                        <label>Follow-up Date</label>
                        <input
                          type="date"
                          className="form-control"
                          value={visitForm.follow_up_date}
                          onChange={(event) =>
                            updateVisitFormField("follow_up_date", event.target.value)
                          }
                        />
                      </div>
                    )}

                    <div className="form-field form-field-wide">
                      <label>Reason for Site Visit *</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={visitForm.service_request_reason}
                        onChange={(event) =>
                          updateVisitFormField(
                            "service_request_reason",
                            event.target.value
                          )
                        }
                        placeholder="Reason for site visitation / service request"
                        required
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Issue Found</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={visitForm.issue_found}
                        onChange={(event) =>
                          updateVisitFormField("issue_found", event.target.value)
                        }
                        placeholder="What was found on site?"
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Work Completed</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={visitForm.work_completed}
                        onChange={(event) =>
                          updateVisitFormField("work_completed", event.target.value)
                        }
                        placeholder="Description of work completed"
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Technical Notes</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={visitForm.technical_notes}
                        onChange={(event) =>
                          updateVisitFormField("technical_notes", event.target.value)
                        }
                        placeholder="Technical notes, tests performed, readings, observations"
                      />
                    </div>

                    <div className="form-field form-field-wide">
                      <label>Recommendations / Next Action</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={visitForm.next_action}
                        onChange={(event) =>
                          updateVisitFormField("next_action", event.target.value)
                        }
                        placeholder="Follow-up action, parts required, customer advice"
                      />
                    </div>
                  </div>
                </section>
              )}

              {createStep === 3 && (
                <section className="site-wizard-panel">
                  <div className="form-card-header no-padding">
                    <div>
                      <h3>Step 3 — Staff and Equipment</h3>
                      <p>Add who attended and which inverter or battery was checked.</p>
                    </div>
                  </div>

                  <div className="site-wizard-two-column">
                    <div className="site-mini-form-card">
                      <div className="form-card-header no-padding">
                        <div>
                          <span className="section-kicker">Staff Attended</span>
                          <h3>Add staff</h3>
                        </div>
                        <span className="setup-count">
                          {visitForm.staff_members.length}
                        </span>
                      </div>

                      <div className="form-grid">
                        <div className="form-field">
                          <label>Staff Member</label>
                          <select
                            className="form-select"
                            value={staffForm.user_id}
                            onChange={(event) =>
                              updateStaffForm("user_id", event.target.value)
                            }
                          >
                            <option value="">Select staff</option>
                            {lookups.users.map((user) => (
                              <option key={user.user_id} value={user.user_id}>
                                {user.full_name} - {user.role_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field">
                          <label>Role</label>
                          <select
                            className="form-select"
                            value={staffForm.role_on_visit}
                            onChange={(event) =>
                              updateStaffForm("role_on_visit", event.target.value)
                            }
                          >
                            {lookups.staffRoles.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field form-field-wide">
                          <button
                            type="button"
                            className="btn btn-outline-secondary app-btn-secondary"
                            onClick={addStaffToDraft}
                          >
                            Add Staff
                          </button>
                        </div>
                      </div>

                      {visitForm.staff_members.length > 0 && (
                        <div className="site-chip-list">
                          {visitForm.staff_members.map((member) => (
                            <span key={member.user_id}>
                              <strong>{member.full_name}</strong>
                              <small>{member.role_on_visit}</small>
                              <button
                                type="button"
                                onClick={() => removeStaffFromDraft(member.user_id)}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="site-mini-form-card">
                      <div className="form-card-header no-padding">
                        <div>
                          <span className="section-kicker">Equipment Checked</span>
                          <h3>Add device / serial</h3>
                        </div>
                        <span className="setup-count">
                          {visitForm.equipment_items.length}
                        </span>
                      </div>

                      <div className="form-grid">
                        <div className="form-field">
                          <label>Link Existing Device</label>
                          <select
                            className="form-select"
                            value={equipmentForm.device_id}
                            onChange={(event) => applyDevice(event.target.value)}
                          >
                            <option value="">Manual serial</option>
                            {lookups.recentDevices.map((device) => (
                              <option key={device.device_id} value={device.device_id}>
                                {device.serial_number} -{" "}
                                {device.model_name || device.product_type_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field">
                          <label>Serial Number</label>
                          <input
                            className="form-control"
                            value={equipmentForm.serial_number}
                            onChange={(event) =>
                              updateEquipmentForm("serial_number", event.target.value)
                            }
                            placeholder="Serial number"
                          />
                        </div>

                        <div className="form-field">
                          <label>Product Type</label>
                          <input
                            className="form-control"
                            value={equipmentForm.product_type_name}
                            onChange={(event) =>
                              updateEquipmentForm("product_type_name", event.target.value)
                            }
                            placeholder="Inverter / Battery"
                          />
                        </div>

                        <div className="form-field">
                          <label>Model</label>
                          <input
                            className="form-control"
                            value={equipmentForm.model_name}
                            onChange={(event) =>
                              updateEquipmentForm("model_name", event.target.value)
                            }
                            placeholder="Model name"
                          />
                        </div>

                        <div className="form-field form-field-wide">
                          <button
                            type="button"
                            className="btn btn-outline-secondary app-btn-secondary"
                            onClick={addEquipmentToDraft}
                          >
                            Add Equipment
                          </button>
                        </div>
                      </div>

                      {visitForm.equipment_items.length > 0 && (
                        <div className="site-chip-list">
                          {visitForm.equipment_items.map((item, index) => (
                            <span key={`${item.serial_number}-${index}`}>
                              <strong>{item.serial_number || "Linked device"}</strong>
                              <small>
                                {item.model_name ||
                                  item.product_type_name ||
                                  "Equipment"}
                              </small>
                              <button
                                type="button"
                                onClick={() => removeEquipmentFromDraft(index)}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {createStep === 4 && (
                <section className="site-wizard-panel">
                  <div className="form-card-header no-padding">
                    <div>
                      <h3>Step 4 — Supporting Links and Save</h3>
                      <p>Add optional proof links, then save the site visit record.</p>
                    </div>
                  </div>

                  <div className="site-mini-form-card">
                    <div className="form-card-header no-padding">
                      <div>
                        <span className="section-kicker">Supporting Links</span>
                        <h3>Add optional link</h3>
                      </div>
                      <span className="setup-count">{visitForm.attachments.length}</span>
                    </div>

                    <div className="form-grid">
                      <div className="form-field">
                        <label>Attachment Type</label>
                        <select
                          className="form-select"
                          value={attachmentForm.attachment_type}
                          onChange={(event) =>
                            updateAttachmentForm("attachment_type", event.target.value)
                          }
                        >
                          {lookups.attachmentTypes.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>File Name</label>
                        <input
                          className="form-control"
                          value={attachmentForm.file_name}
                          onChange={(event) =>
                            updateAttachmentForm("file_name", event.target.value)
                          }
                          placeholder="Optional"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>File URL</label>
                        <input
                          className="form-control"
                          value={attachmentForm.file_url}
                          onChange={(event) =>
                            updateAttachmentForm("file_url", event.target.value)
                          }
                          placeholder="Paste photo, PDF, Google Drive, or proof link"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <label>Description</label>
                        <input
                          className="form-control"
                          value={attachmentForm.description}
                          onChange={(event) =>
                            updateAttachmentForm("description", event.target.value)
                          }
                          placeholder="What does this link show?"
                        />
                      </div>

                      <div className="form-field form-field-wide">
                        <button
                          type="button"
                          className="btn btn-outline-secondary app-btn-secondary"
                          onClick={addAttachmentToDraft}
                        >
                          Add Link
                        </button>
                      </div>
                    </div>

                    {visitForm.attachments.length > 0 && (
                      <div className="site-chip-list">
                        {visitForm.attachments.map((item, index) => (
                          <span key={`${item.file_url}-${index}`}>
                            <strong>{item.attachment_type}</strong>
                            <small>{item.file_name || item.file_url}</small>
                            <button
                              type="button"
                              onClick={() => removeAttachmentFromDraft(index)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="site-save-review">
                    <article>
                      <span>Customer</span>
                      <strong>{createSummary.customer}</strong>
                    </article>
                    <article>
                      <span>Visit Date</span>
                      <strong>{formatDate(visitForm.visit_date)}</strong>
                    </article>
                    <article>
                      <span>Outcome</span>
                      <strong>{createSummary.outcome}</strong>
                    </article>
                    <article>
                      <span>Records Added</span>
                      <strong>
                        {createSummary.staff} staff · {createSummary.equipment} equipment ·{" "}
                        {createSummary.links} link(s)
                      </strong>
                    </article>
                  </div>
                </section>
              )}

              <div className="site-wizard-actions">
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={() => setCreateStep((prev) => Math.max(1, prev - 1))}
                  disabled={createStep === 1 || saving}
                >
                  Back
                </button>

                {createStep < 4 ? (
                  <button
                    type="button"
                    className="btn btn-primary app-btn-primary"
                    onClick={() => setCreateStep((prev) => Math.min(4, prev + 1))}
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
                    {saving ? "Saving Site Visit..." : "Save Site Visit"}
                  </button>
                )}
              </div>
            </form>
          )}

          <section className="site-list-drawer">
            <CollapsiblePanel
              title="View Site Visits"
              subtitle="Latest field service records captured in the system."
              count={recentVisits.length}
              rightLabel="Records"
              defaultOpen={false}
            >
              <div className="site-filter-row">
                {[
                  "All",
                  "Solved",
                  "Pending Follow-up",
                  "Requires Parts",
                  "Requires Workshop Repair",
                  "Unresolved"
                ].map((filter) => (
                  <button
                    type="button"
                    key={filter}
                    className={`site-filter-pill ${
                      activeFilter === filter ? "active" : ""
                    }`}
                    onClick={() => setActiveFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {filteredRecentVisits.length === 0 ? (
                <div className="detail-empty-state">
                  No site visits match this view.
                </div>
              ) : (
                <div className="site-visit-card-grid">
                  {filteredRecentVisits.map((visit) => (
                    <VisitCard key={visit.visit_id} visit={visit} />
                  ))}
                </div>
              )}
            </CollapsiblePanel>
          </section>
        </>
      )}
    </div>
  );
}