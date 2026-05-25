import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getDispatchCase,
  getDispatchLookups,
  saveDispatchCollection,
  searchDispatchCases,
  updateCaseLocation
} from "../services/dispatchService";

const initialDispatchForm = {
  case_id: "",
  release_type_id: "",
  released_by_user_id: "",
  collected_by_name: "",
  collected_by_phone: "",
  collection_date: "",
  courier_name: "",
  tracking_number: "",
  proof_of_collection_url: "",
  proof_image_base64: "",
  proof_image_name: "",
  remarks: "",
  new_status_id: "",
  status_remarks: "",
  physical_location_id: "",
  location_remarks: "",
  send_email_confirmation: true,
  prepare_whatsapp_confirmation: true,
  courier_instruction_required: false
};

const initialLocationForm = {
  case_id: "",
  to_location_id: "",
  moved_by_user_id: "",
  remarks: ""
};

const releaseSteps = [
  {
    number: 1,
    title: "Release",
    helper: "Type, user, and date"
  },
  {
    number: 2,
    title: "Collector",
    helper: "Customer or courier details"
  },
  {
    number: 3,
    title: "Confirm",
    helper: "Email, WhatsApp, and slip"
  },
  {
    number: 4,
    title: "Location",
    helper: "Status, movement, and save"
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

function isCourierReleaseName(value) {
  return String(value || "").toLowerCase().includes("courier");
}

function DispatchSearchResult({ item, onOpen }) {
  return (
    <article className="dispatch-search-result">
      <div>
        <div className="dispatch-search-result-top">
          <strong>{item.case_number}</strong>
          <span>{item.current_status}</span>
          {item.dispatch_id && <em>Release recorded</em>}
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

        <small>Location: {item.physical_location || "Not set"}</small>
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

function ReleaseChecklistItem({ done, label }) {
  return (
    <div className={`release-check-item ${done ? "done" : ""}`}>
      <span>{done ? "✓" : "•"}</span>
      <strong>{label}</strong>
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
    <section className={`dispatch-collapsible-panel ${open ? "open" : ""}`}>
      <button
        type="button"
        className="dispatch-collapsible-header"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="dispatch-collapsible-title">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>

        <span className="dispatch-collapsible-meta">
          {rightLabel && <em>{rightLabel}</em>}
          {count !== undefined && <em>{count}</em>}
          <b>{open ? "−" : "+"}</b>
        </span>
      </button>

      {open && <div className="dispatch-collapsible-body">{children}</div>}
    </section>
  );
}

function ReleaseStepNav({ currentStep, onStepChange }) {
  return (
    <div className="dispatch-wizard-nav">
      {releaseSteps.map((step) => (
        <button
          type="button"
          key={step.number}
          className={`dispatch-wizard-step ${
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

function SummaryTile({ label, value, helper }) {
  return (
    <article>
      <span>{label}</span>
      <strong>{fallback(value)}</strong>
      {helper && <small>{helper}</small>}
    </article>
  );
}

export default function DispatchCollection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCaseId = searchParams.get("caseId") || "";

  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState([]);
  const [caseSearchMessage, setCaseSearchMessage] = useState("");
  const [searchingCases, setSearchingCases] = useState(false);

  const [lookups, setLookups] = useState({
    releaseTypes: [],
    users: [],
    physicalLocations: [],
    caseStatuses: []
  });

  const [dispatchCase, setDispatchCase] = useState(null);
  const [dispatch, setDispatch] = useState(null);
  const [locationHistory, setLocationHistory] = useState([]);

  const [dispatchForm, setDispatchForm] = useState({
    ...initialDispatchForm,
    case_id: queryCaseId,
    collection_date: nowForDatetimeLocal()
  });

  const [locationForm, setLocationForm] = useState({
    ...initialLocationForm,
    case_id: queryCaseId
  });

  const [releaseStep, setReleaseStep] = useState(1);

  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingCase, setLoadingCase] = useState(false);
  const [savingDispatch, setSavingDispatch] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);

  const [lastDelivery, setLastDelivery] = useState(null);
  const [releaseSaved, setReleaseSaved] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadLookups() {
    try {
      setLoadingLookups(true);
      setError("");

      const data = await getDispatchLookups();
      setLookups(data);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not load dispatch lookup data."
      );
    } finally {
      setLoadingLookups(false);
    }
  }

  async function loadDispatchCase(caseId) {
    if (!caseId) return;

    try {
      setLoadingCase(true);
      setError("");

      const data = await getDispatchCase(caseId);

      setDispatchCase(data.case);
      setDispatch(data.dispatch);
      setLocationHistory(data.locationHistory || []);

      setDispatchForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        release_type_id:
          data.dispatch?.release_type_id || prev.release_type_id || "",
        released_by_user_id:
          data.dispatch?.released_by_user_id || prev.released_by_user_id || "",
        collected_by_name:
          data.dispatch?.collected_by_name ||
          prev.collected_by_name ||
          data.case.customer_name ||
          "",
        collected_by_phone:
          data.dispatch?.collected_by_phone ||
          prev.collected_by_phone ||
          data.case.customer_phone ||
          "",
        collection_date: data.dispatch?.collection_date
          ? String(data.dispatch.collection_date).replace(" ", "T").slice(0, 16)
          : prev.collection_date || nowForDatetimeLocal(),
        courier_name: data.dispatch?.courier_name || prev.courier_name || "",
        tracking_number:
          data.dispatch?.tracking_number || prev.tracking_number || "",
        proof_of_collection_url:
          data.dispatch?.proof_of_collection_url ||
          prev.proof_of_collection_url ||
          "",
        remarks: data.dispatch?.remarks || prev.remarks || "",
        physical_location_id:
          prev.physical_location_id || data.case.physical_location_id || "",
        courier_instruction_required:
          prev.courier_instruction_required ||
          isCourierReleaseName(data.dispatch?.release_type_name) ||
          String(data.dispatch?.remarks || "").includes(
            "Courier / third-party release instructions were included"
          )
      }));

      setLocationForm((prev) => ({
        ...prev,
        case_id: data.case.case_id,
        to_location_id: prev.to_location_id || data.case.physical_location_id || "",
        moved_by_user_id: prev.moved_by_user_id || ""
      }));
    } catch (err) {
      setDispatchCase(null);
      setDispatch(null);
      setLocationHistory([]);
      setError(
        err?.response?.data?.message ||
          "Could not load this case for dispatch / collection."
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
      setDispatchForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      setLocationForm((prev) => ({
        ...prev,
        case_id: queryCaseId
      }));

      loadDispatchCase(queryCaseId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCaseId]);

  const selectedReleaseType = useMemo(() => {
    return lookups.releaseTypes.find(
      (releaseType) =>
        Number(releaseType.release_type_id) ===
        Number(dispatchForm.release_type_id)
    );
  }, [lookups.releaseTypes, dispatchForm.release_type_id]);

  const isCourierRelease = isCourierReleaseName(
    selectedReleaseType?.release_type_name
  );

  const includeSpecialInstructions =
    isCourierRelease || dispatchForm.courier_instruction_required;

  const collectedStatusId = useMemo(() => {
    return (
      lookups.caseStatuses.find((status) => status.status_name === "Collected")
        ?.status_id || ""
    );
  }, [lookups.caseStatuses]);

  const dispatchedStatusId = useMemo(() => {
    return (
      lookups.caseStatuses.find((status) => status.status_name === "Dispatched")
        ?.status_id || ""
    );
  }, [lookups.caseStatuses]);

  const readyLocationId = useMemo(() => {
    return (
      lookups.physicalLocations.find(
        (location) => location.location_name === "Ready for Collection Area"
      )?.location_id || ""
    );
  }, [lookups.physicalLocations]);

  const dispatchAreaLocationId = useMemo(() => {
    return (
      lookups.physicalLocations.find(
        (location) => location.location_name === "Dispatch Area"
      )?.location_id || ""
    );
  }, [lookups.physicalLocations]);

  const releaseChecklist = {
    caseSelected: Boolean(dispatchCase),
    releaseType: Boolean(dispatchForm.release_type_id),
    releasedBy: Boolean(dispatchForm.released_by_user_id),
    dateCaptured: Boolean(dispatchForm.collection_date),
    collectorDetails: isCourierRelease
      ? Boolean(dispatchForm.courier_name && dispatchForm.tracking_number)
      : Boolean(dispatchForm.collected_by_name),
    specialInstructions: includeSpecialInstructions,
    proofImage:
      !includeSpecialInstructions || Boolean(dispatchForm.proof_image_base64),
    emailReady:
      !dispatchForm.send_email_confirmation || Boolean(dispatchCase?.customer_email),
    whatsappReady:
      !dispatchForm.prepare_whatsapp_confirmation ||
      Boolean(dispatchCase?.customer_phone)
  };

  const readinessComplete = Object.values(releaseChecklist).filter(Boolean).length;
  const readinessTotal = Object.values(releaseChecklist).length;

  function updateDispatchForm(field, value) {
    setDispatchForm((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  function updateLocationForm(field, value) {
    setLocationForm((prev) => ({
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

      const data = await searchDispatchCases(query);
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
          "Could not search dispatch cases. Please try again."
      );
    } finally {
      setSearchingCases(false);
    }
  }

  function openCase(caseId) {
    setSearchParams({ caseId: String(caseId) });
    setCaseSearchResults([]);
    setCaseSearchMessage("");
    setLastDelivery(null);
    setReleaseSaved(false);
    setReleaseStep(1);
  }

  function suggestCollected() {
    updateDispatchForm("new_status_id", collectedStatusId);
  }

  function suggestDispatched() {
    updateDispatchForm("new_status_id", dispatchedStatusId);
  }

  function moveToReadyArea() {
    if (!readyLocationId) return;

    setLocationForm((prev) => ({
      ...prev,
      to_location_id: readyLocationId,
      remarks: "Moved to Ready for Collection Area."
    }));
  }

  function moveToDispatchArea() {
    if (!dispatchAreaLocationId) return;

    setLocationForm((prev) => ({
      ...prev,
      to_location_id: dispatchAreaLocationId,
      remarks: "Moved to Dispatch Area."
    }));

    setDispatchForm((prev) => ({
      ...prev,
      physical_location_id: dispatchAreaLocationId,
      location_remarks: "Moved to Dispatch Area during dispatch / collection."
    }));
  }

  function resetDispatchForm() {
    setDispatchForm((prev) => ({
      ...initialDispatchForm,
      case_id: prev.case_id,
      released_by_user_id: prev.released_by_user_id,
      collected_by_name: dispatchCase?.customer_name || "",
      collected_by_phone: dispatchCase?.customer_phone || "",
      collection_date: nowForDatetimeLocal(),
      physical_location_id: dispatchCase?.physical_location_id || "",
      send_email_confirmation: true,
      prepare_whatsapp_confirmation: true,
      courier_instruction_required: false
    }));
    setLastDelivery(null);
    setReleaseSaved(false);
    setReleaseStep(1);
  }

  function handleProofImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];
    const maxBytes = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      setError("Proof image must be a PNG or JPG file.");
      return;
    }

    if (file.size > maxBytes) {
      setError("Proof image is too large. Please choose an image smaller than 5MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setError("");
      setDispatchForm((prev) => ({
        ...prev,
        proof_image_base64: reader.result || "",
        proof_image_name: file.name
      }));
    };

    reader.onerror = () => {
      setError("Could not read the selected proof image.");
    };

    reader.readAsDataURL(file);
  }

  function removeProofImage() {
    setDispatchForm((prev) => ({
      ...prev,
      proof_image_base64: "",
      proof_image_name: ""
    }));
  }

  function validateReleaseStep(step) {
    if (!dispatchCase) {
      setError("Open a case before continuing.");
      return false;
    }

    if (step === 1) {
      if (!dispatchForm.release_type_id) {
        setError("Select a release type first.");
        return false;
      }

      if (!dispatchForm.released_by_user_id) {
        setError("Select who released the device.");
        return false;
      }

      if (!dispatchForm.collection_date) {
        setError("Select the release date and time.");
        return false;
      }
    }

    if (step === 2) {
      if (
        isCourierRelease &&
        (!dispatchForm.courier_name || !dispatchForm.tracking_number)
      ) {
        setError("Courier release requires courier name and tracking number.");
        return false;
      }

      if (!isCourierRelease && !dispatchForm.collected_by_name) {
        setError("Collection release requires the collected-by name.");
        return false;
      }
    }

    setError("");
    return true;
  }

  function goToNextStep() {
    if (!validateReleaseStep(releaseStep)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setReleaseStep((prev) => Math.min(4, prev + 1));
  }

  async function handleLocationSubmit(event) {
    event.preventDefault();

    try {
      setSavingLocation(true);
      setError("");
      setSuccess("");
      setReleaseSaved(false);

      const result = await updateCaseLocation(locationForm);

      setSuccess(result.message || "Physical location updated successfully.");

      await loadDispatchCase(locationForm.case_id);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not update physical location."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingLocation(false);
    }
  }

  async function handleDispatchSubmit(event) {
    event.preventDefault();

    if (!validateReleaseStep(1) || !validateReleaseStep(2)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      setSavingDispatch(true);
      setError("");
      setSuccess("");
      setLastDelivery(null);
      setReleaseSaved(false);

      const result = await saveDispatchCollection({
        ...dispatchForm,
        courier_instruction_required: includeSpecialInstructions
      });

      setSuccess(result.message || "Dispatch / collection saved successfully.");
      setLastDelivery(result.data?.delivery || null);
      setReleaseSaved(true);

      await loadDispatchCase(dispatchForm.case_id);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not save dispatch / collection record."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingDispatch(false);
    }
  }

  async function copyReleaseSummary() {
    const activeDispatch = dispatch || {
      release_type_name: selectedReleaseType?.release_type_name,
      collected_by_name: dispatchForm.collected_by_name,
      collected_by_phone: dispatchForm.collected_by_phone,
      collection_date: dispatchForm.collection_date,
      courier_name: dispatchForm.courier_name,
      tracking_number: dispatchForm.tracking_number,
      remarks: dispatchForm.remarks
    };

    if (!dispatchCase) return;

    const text = [
      "Lumina Solar Works After-Sales",
      `Release confirmation: ${dispatchCase.case_number}`,
      `Customer: ${dispatchCase.customer_name}`,
      `Serial number: ${dispatchCase.serial_number}`,
      `Device: ${dispatchCase.product_type_name}${
        dispatchCase.model_name ? ` - ${dispatchCase.model_name}` : ""
      }`,
      `Release type: ${activeDispatch.release_type_name || "Not selected"}`,
      activeDispatch.collected_by_name
        ? `Collected by: ${activeDispatch.collected_by_name}`
        : null,
      activeDispatch.courier_name ? `Courier: ${activeDispatch.courier_name}` : null,
      activeDispatch.tracking_number
        ? `Tracking: ${activeDispatch.tracking_number}`
        : null,
      includeSpecialInstructions
        ? "Courier / third-party release instructions included."
        : null,
      dispatchForm.proof_image_base64
        ? "Courier proof image included in current slip/PDF."
        : null
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("Copied.");
    } catch {
      setCopyStatus("Copy failed.");
    }

    setTimeout(() => setCopyStatus(""), 2200);
  }

  function buildSlipHtml() {
    const activeDispatch = dispatch || {
      release_type_name: selectedReleaseType?.release_type_name || "Not selected",
      released_by_name:
        lookups.users.find(
          (user) =>
            Number(user.user_id) === Number(dispatchForm.released_by_user_id)
        )?.full_name || "Dispatch staff",
      collected_by_name: dispatchForm.collected_by_name,
      collected_by_phone: dispatchForm.collected_by_phone,
      collection_date: dispatchForm.collection_date,
      courier_name: dispatchForm.courier_name,
      tracking_number: dispatchForm.tracking_number,
      proof_of_collection_url: dispatchForm.proof_of_collection_url,
      remarks: dispatchForm.remarks
    };

    const specialInstructions =
      isCourierReleaseName(activeDispatch.release_type_name) ||
      includeSpecialInstructions;

    const courierNote = specialInstructions
      ? `
        <div class="courier-note">
          <strong>Courier / Third-Party Release Instructions:</strong>
          This device was released through courier, dealer, installer, driver,
          or another third-party collection channel. Keep this document and the
          case reference for any follow-up. If the package appears damaged on
          arrival, report it immediately before operating the device.
        </div>
      `
      : `
        <div class="standard-note">
          <strong>Collection Note:</strong>
          This confirms that the device was released or collected.
          Keep this confirmation for future reference.
        </div>
      `;

    const proofImageBlock =
      specialInstructions && dispatchForm.proof_image_base64
        ? `
          <div class="proof-image-section">
            <span>Courier / Collection Proof Image</span>
            <img src="${dispatchForm.proof_image_base64}" alt="Courier collection proof" />
          </div>
        `
        : "";

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Lumina Solar Works Release Confirmation - ${dispatchCase.case_number}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 28px;
              font-family: Arial, Helvetica, sans-serif;
              color: #17211d;
              background: #f4f7f6;
            }
            .slip {
              max-width: 790px;
              margin: 0 auto;
              background: #ffffff;
              border: 1px solid #dfe8e4;
              border-radius: 18px;
              padding: 28px;
            }
            .header {
              display: flex;
              justify-content: space-between;
              gap: 18px;
              border-bottom: 2px solid #128246;
              padding-bottom: 18px;
              margin-bottom: 20px;
            }
            .brand {
              display: flex;
              gap: 14px;
              align-items: flex-start;
            }
            .brand-mark {
              width: 56px;
              height: 56px;
              flex: 0 0 56px;
              display: grid;
              place-items: center;
              border: 1px solid #b9e2ca;
              border-radius: 16px;
              background: #e8f6ef;
              color: #0b6334;
              font-size: 20px;
              font-weight: 900;
              letter-spacing: -0.04em;
            }
            .brand-copy h1 {
              margin: 0;
              color: #128246;
              font-size: 22px;
              line-height: 1.05;
            }
            .brand-copy p {
              margin: 5px 0 0;
              color: #64746d;
              font-size: 12px;
            }
            .reference-box {
              border: 1px solid #128246;
              background: #e8f6ef;
              border-radius: 14px;
              padding: 14px;
              min-width: 250px;
              text-align: right;
            }
            .reference-box span {
              display: block;
              color: #64746d;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
            }
            .reference-box strong {
              display: block;
              margin-top: 5px;
              font-size: 22px;
              color: #0b6334;
            }
            .grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 12px;
              margin-top: 18px;
            }
            .field {
              border: 1px solid #dfe8e4;
              border-radius: 12px;
              padding: 12px;
              background: #fbfdfc;
            }
            .field.full { grid-column: 1 / -1; }
            .field span,
            .proof-image-section span {
              display: block;
              color: #64746d;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              margin-bottom: 5px;
            }
            .field strong,
            .field p {
              margin: 0;
              color: #17211d;
              font-size: 14px;
              line-height: 1.45;
            }
            .notice,
            .courier-note,
            .standard-note {
              margin-top: 18px;
              padding: 14px;
              border-radius: 12px;
              font-size: 13px;
              line-height: 1.55;
            }
            .notice {
              background: #eef4f1;
              border: 1px solid #dfe8e4;
            }
            .courier-note {
              background: #fff6df;
              border: 1px solid #e8c76a;
            }
            .standard-note {
              background: #e8f6ef;
              border: 1px solid #b9e2ca;
            }
            .proof-image-section {
              margin-top: 18px;
              border: 1px solid #dfe8e4;
              border-radius: 14px;
              background: #fbfdfc;
              padding: 14px;
              break-inside: avoid;
            }
            .proof-image-section img {
              display: block;
              width: 100%;
              max-height: 360px;
              object-fit: contain;
              border-radius: 10px;
              border: 1px solid #dfe8e4;
              background: #ffffff;
            }
            .signatures {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 18px;
              margin-top: 34px;
            }
            .signature-line {
              border-top: 1px solid #17211d;
              padding-top: 8px;
              font-size: 12px;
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
            @media print {
              body { background: #ffffff; padding: 0; }
              .slip { border: 0; border-radius: 0; max-width: none; }
              .proof-image-section { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <section class="slip">
            <div class="header">
              <div class="brand">
                <div class="brand-mark" aria-label="Lumina Solar Works">LS</div>
                <div class="brand-copy">
                  <h1>Lumina Solar Works After-Sales</h1>
                  <p>Release / Collection Confirmation</p>
                  <p>Date: ${formatDateTime(activeDispatch.collection_date)}</p>
                </div>
              </div>

              <div class="reference-box">
                <span>Case Reference</span>
                <strong>${dispatchCase.case_number}</strong>
              </div>
            </div>

            <div class="notice">
              This document confirms the release, collection, or courier dispatch
              of the device listed below.
            </div>

            <div class="grid">
              <div class="field">
                <span>Customer</span>
                <strong>${dispatchCase.customer_name}</strong>
              </div>

              <div class="field">
                <span>Release Type</span>
                <strong>${activeDispatch.release_type_name || "Not selected"}</strong>
              </div>

              <div class="field">
                <span>Serial Number</span>
                <strong>${dispatchCase.serial_number}</strong>
              </div>

              <div class="field">
                <span>Device</span>
                <strong>${dispatchCase.product_type_name}${
                  dispatchCase.model_name ? ` - ${dispatchCase.model_name}` : ""
                }</strong>
              </div>

              <div class="field">
                <span>Released By</span>
                <strong>${activeDispatch.released_by_name || "Dispatch staff"}</strong>
              </div>

              <div class="field">
                <span>Collection / Dispatch Date</span>
                <strong>${formatDateTime(activeDispatch.collection_date)}</strong>
              </div>

              <div class="field">
                <span>Collected By</span>
                <strong>${activeDispatch.collected_by_name || "Not captured"}</strong>
              </div>

              <div class="field">
                <span>Collector Phone</span>
                <strong>${activeDispatch.collected_by_phone || "Not captured"}</strong>
              </div>

              <div class="field">
                <span>Courier / Collector</span>
                <strong>${activeDispatch.courier_name || "Not applicable"}</strong>
              </div>

              <div class="field">
                <span>Tracking Number</span>
                <strong>${activeDispatch.tracking_number || "Not applicable"}</strong>
              </div>

              <div class="field full">
                <span>Remarks</span>
                <p>${activeDispatch.remarks || "No additional remarks captured."}</p>
              </div>
            </div>

            ${courierNote}
            ${proofImageBlock}

            <div class="signatures">
              <div class="signature-line">Customer / Courier Representative</div>
              <div class="signature-line">Lumina Solar Works Dispatch Staff</div>
            </div>

            <div class="footer">
              This release confirmation is linked to the case reference above and
              should be kept for after-sales records.
            </div>
          </section>
        </body>
      </html>
    `;
  }

  function handlePrintSlip() {
    if (!dispatchCase) return;

    const printWindow = window.open("", "_blank", "width=900,height=900");

    if (!printWindow) {
      setError("Could not open print window. Please allow pop-ups and try again.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(buildSlipHtml());
    printWindow.document.close();
    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
    }, 500);
  }

  return (
    <div className="form-page dispatch-page dispatch-centre-page">
      <div className="form-page-header dispatch-hero">
        <div>
          <span className="section-kicker">Final Release</span>
          <h2>Dispatch / Collection</h2>
          <p>Find a case and complete final release.</p>
        </div>

        <div className="form-header-badge">
          <span>Records Into</span>
          <strong>Dispatch + Notifications</strong>
        </div>
      </div>

      {success && (
        <div className="alert alert-success app-alert">
          <strong>Success.</strong>
          <div>{success}</div>

          {lastDelivery?.email?.message && (
            <small className="d-block mt-1">{lastDelivery.email.message}</small>
          )}

          {lastDelivery?.whatsapp?.message && (
            <small className="d-block mt-1">{lastDelivery.whatsapp.message}</small>
          )}
        </div>
      )}

      {releaseSaved && dispatchCase && (
        <section className="release-saved-panel">
          <div>
            <span className="section-kicker">Release Saved</span>
            <h3>{dispatchCase.case_number}</h3>
            <p>Release confirmation is ready.</p>

            <div className="release-saved-meta">
              <span>{dispatchCase.customer_name}</span>
              <span>{dispatchCase.serial_number}</span>
              <span>
                {selectedReleaseType?.release_type_name ||
                  dispatch?.release_type_name ||
                  "Release recorded"}
              </span>
              {includeSpecialInstructions && (
                <span className="special">Courier / third-party instructions</span>
              )}
              {dispatchForm.proof_image_base64 && (
                <span className="special">Proof image included</span>
              )}
            </div>
          </div>

          <div className="release-saved-actions">
            <button
              type="button"
              className="btn btn-outline-success"
              onClick={handlePrintSlip}
            >
              Print / Save Slip
            </button>

            {lastDelivery?.whatsapp?.whatsapp_url && (
              <a
                href={lastDelivery.whatsapp.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-success"
              >
                Open WhatsApp
              </a>
            )}

            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={copyReleaseSummary}
            >
              Copy Summary
            </button>

            {copyStatus && <span className="copy-feedback">{copyStatus}</span>}
          </div>
        </section>
      )}

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <section className="dispatch-search-card">
        <div>
          <span className="section-kicker">Find Case</span>
          <h3>Search case, customer, or device</h3>
          <p>Search by reference, serial, customer, phone, email, or internal case ID.</p>
        </div>

        <form onSubmit={handleSearchCases} className="dispatch-search-row">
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
          <p className="dispatch-search-message">{caseSearchMessage}</p>
        )}

        {caseSearchResults.length > 0 && (
          <div className="dispatch-search-results">
            {caseSearchResults.map((item) => (
              <DispatchSearchResult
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
          {loadingLookups ? "Loading dispatch setup..." : "Loading case..."}
        </div>
      ) : null}

      {dispatchCase && (
        <>
          <section className="repair-case-summary dispatch-case-summary">
            <div>
              <span className="section-kicker">Selected Case</span>
              <h3>{dispatchCase.case_number}</h3>

              <div className="case-detail-hero-meta">
                <span
                  className={getStatusClass(
                    dispatchCase.is_open_status,
                    dispatchCase.is_final_status
                  )}
                >
                  {dispatchCase.current_status}
                </span>

                <span className={getPriorityClass(dispatchCase.priority)}>
                  {dispatchCase.priority}
                </span>

                {isTrue(dispatchCase.is_repeat_return) && (
                  <span className="repeat-badge">Repeat return</span>
                )}

                {isTrue(dispatchCase.is_overdue) && (
                  <span className="overdue-badge">Overdue</span>
                )}
              </div>
            </div>

            <div className="repair-summary-grid">
              <SummaryTile
                label="Customer"
                value={dispatchCase.customer_name}
                helper={dispatchCase.customer_phone || "No phone"}
              />

              <SummaryTile
                label="Device"
                value={dispatchCase.serial_number}
                helper={`${dispatchCase.product_type_name}${
                  dispatchCase.model_name ? ` • ${dispatchCase.model_name}` : ""
                }`}
              />

              <SummaryTile
                label="Current Location"
                value={fallback(dispatchCase.physical_location)}
                helper={`${numberValue(dispatchCase.case_age_days)} days old`}
              />

              <SummaryTile
                label="Dispatch Record"
                value={dispatch ? "Recorded" : "Not recorded"}
                helper={dispatch?.release_type_name || "Pending release"}
              />
            </div>
          </section>

          <section className="dispatch-readiness-compact">
            <div>
              <span className="section-kicker">Release Readiness</span>
              <h3>
                {readinessComplete} / {readinessTotal} complete
              </h3>
              <p>
                Complete the release wizard below, then save and send confirmation.
              </p>
            </div>

            <div className="dispatch-readiness-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={handlePrintSlip}
                disabled={!dispatchCase}
              >
                Print / Save Slip
              </button>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={copyReleaseSummary}
                disabled={!dispatchCase}
              >
                Copy Summary
              </button>

              {copyStatus && <span className="copy-feedback">{copyStatus}</span>}
            </div>
          </section>

          <form
            onSubmit={handleDispatchSubmit}
            className="dispatch-release-wizard-card"
          >
            <div className="dispatch-wizard-header">
              <div>
                <span className="section-kicker">Release Wizard</span>
                <h3>Complete final release</h3>
                <p>Work through the release in four simple steps.</p>
              </div>

              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={resetDispatchForm}
                disabled={savingDispatch}
              >
                Clear
              </button>
            </div>

            <ReleaseStepNav
              currentStep={releaseStep}
              onStepChange={setReleaseStep}
            />

            <div className="dispatch-wizard-summary">
              <SummaryTile
                label="Release Type"
                value={
                  selectedReleaseType?.release_type_name ||
                  dispatch?.release_type_name ||
                  "Not selected"
                }
              />

              <SummaryTile
                label="Customer"
                value={dispatchCase.customer_name}
                helper={dispatchCase.customer_email || "No email"}
              />

              <SummaryTile
                label="Contact"
                value={dispatchCase.customer_phone || "No phone"}
                helper={
                  dispatchForm.prepare_whatsapp_confirmation
                    ? "WhatsApp enabled"
                    : "WhatsApp off"
                }
              />

              <SummaryTile
                label="Readiness"
                value={`${readinessComplete}/${readinessTotal}`}
                helper="Checklist progress"
              />
            </div>

            {releaseStep === 1 && (
              <section className="dispatch-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 1 — Release Details</h3>
                    <p>Choose release type, release date, and staff member.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Release Type *</label>
                    <select
                      className="form-select"
                      value={dispatchForm.release_type_id}
                      onChange={(event) => {
                        const selected = lookups.releaseTypes.find(
                          (releaseType) =>
                            Number(releaseType.release_type_id) ===
                            Number(event.target.value)
                        );

                        const selectedIsCourier = isCourierReleaseName(
                          selected?.release_type_name
                        );

                        setDispatchForm((prev) => ({
                          ...prev,
                          release_type_id: event.target.value,
                          courier_instruction_required:
                            selectedIsCourier || prev.courier_instruction_required,
                          new_status_id: selectedIsCourier
                            ? dispatchedStatusId || prev.new_status_id
                            : collectedStatusId || prev.new_status_id,
                          physical_location_id:
                            selectedIsCourier && dispatchAreaLocationId
                              ? dispatchAreaLocationId
                              : prev.physical_location_id,
                          location_remarks:
                            selectedIsCourier && dispatchAreaLocationId
                              ? "Moved to Dispatch Area during courier release."
                              : prev.location_remarks
                        }));
                      }}
                    >
                      <option value="">Select release type</option>
                      {lookups.releaseTypes.map((releaseType) => (
                        <option
                          key={releaseType.release_type_id}
                          value={releaseType.release_type_id}
                        >
                          {releaseType.release_type_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Released By *</label>
                    <select
                      className="form-select"
                      value={dispatchForm.released_by_user_id}
                      onChange={(event) =>
                        updateDispatchForm("released_by_user_id", event.target.value)
                      }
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
                    <label>Collection / Dispatch Date</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={dispatchForm.collection_date}
                      onChange={(event) =>
                        updateDispatchForm("collection_date", event.target.value)
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label>Update Case Status</label>
                    <select
                      className="form-select"
                      value={dispatchForm.new_status_id}
                      onChange={(event) =>
                        updateDispatchForm("new_status_id", event.target.value)
                      }
                    >
                      <option value="">Auto based on release type</option>
                      {lookups.caseStatuses.map((status) => (
                        <option key={status.status_id} value={status.status_id}>
                          {status.status_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="dispatch-quick-actions compact-actions">
                  <button
                    type="button"
                    className="btn btn-outline-secondary app-btn-secondary"
                    onClick={suggestCollected}
                    disabled={!collectedStatusId}
                  >
                    Mark Collected
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-secondary app-btn-secondary"
                    onClick={suggestDispatched}
                    disabled={!dispatchedStatusId}
                  >
                    Mark Dispatched
                  </button>
                </div>
              </section>
            )}

            {releaseStep === 2 && (
              <section className="dispatch-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 2 — Collector / Courier Details</h3>
                    <p>
                      Capture the person collecting or the courier handling the device.
                    </p>
                  </div>
                </div>

                <div className="form-grid">
                  {!isCourierRelease && (
                    <>
                      <div className="form-field">
                        <label>Collected By *</label>
                        <input
                          className="form-control"
                          value={dispatchForm.collected_by_name}
                          onChange={(event) =>
                            updateDispatchForm(
                              "collected_by_name",
                              event.target.value
                            )
                          }
                          placeholder="Customer or authorized person"
                        />
                      </div>

                      <div className="form-field">
                        <label>Collector Phone</label>
                        <input
                          className="form-control"
                          value={dispatchForm.collected_by_phone}
                          onChange={(event) =>
                            updateDispatchForm(
                              "collected_by_phone",
                              event.target.value
                            )
                          }
                          placeholder="Phone number"
                        />
                      </div>
                    </>
                  )}

                  {(isCourierRelease || includeSpecialInstructions) && (
                    <>
                      <div className="form-field">
                        <label>
                          {isCourierRelease ? "Courier Name *" : "Courier / Collector"}
                        </label>
                        <input
                          className="form-control"
                          value={dispatchForm.courier_name}
                          onChange={(event) =>
                            updateDispatchForm("courier_name", event.target.value)
                          }
                          placeholder="Courier, dealer, installer, driver..."
                        />
                      </div>

                      <div className="form-field">
                        <label>
                          {isCourierRelease
                            ? "Tracking Number *"
                            : "Tracking / Reference"}
                        </label>
                        <input
                          className="form-control"
                          value={dispatchForm.tracking_number}
                          onChange={(event) =>
                            updateDispatchForm("tracking_number", event.target.value)
                          }
                          placeholder="Tracking or collection reference"
                        />
                      </div>
                    </>
                  )}

                  <div className="form-field form-field-wide">
                    <label className="dispatch-instruction-toggle">
                      <input
                        type="checkbox"
                        className="form-check-input me-2"
                        checked={includeSpecialInstructions}
                        onChange={(event) =>
                          updateDispatchForm(
                            "courier_instruction_required",
                            event.target.checked
                          )
                        }
                        disabled={isCourierRelease}
                      />
                      Courier / third-party release instructions
                    </label>

                    {includeSpecialInstructions && (
                      <div className="dispatch-courier-note mt-2">
                        <strong>Special instructions enabled</strong>
                        <span>
                          Email, PDF, WhatsApp message, and slip will include
                          courier / third-party instructions.
                        </span>
                      </div>
                    )}
                  </div>

                  {includeSpecialInstructions && (
                    <div className="form-field form-field-wide">
                      <div className="dispatch-proof-upload-card">
                        <div>
                          <span className="section-kicker">Proof Image</span>
                          <h4>Courier / collection proof</h4>
                          <p>PNG or JPG, up to 5MB.</p>
                        </div>

                        <div className="dispatch-proof-actions">
                          <label className="btn btn-outline-secondary app-btn-secondary">
                            Choose Image
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/jpg"
                              onChange={handleProofImageChange}
                              hidden
                            />
                          </label>

                          {dispatchForm.proof_image_base64 && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={removeProofImage}
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {dispatchForm.proof_image_base64 && (
                          <div className="dispatch-proof-preview">
                            <img
                              src={dispatchForm.proof_image_base64}
                              alt="Courier proof preview"
                            />
                            <small>
                              {dispatchForm.proof_image_name ||
                                "Proof image selected"}
                            </small>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {releaseStep === 3 && (
              <section className="dispatch-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 3 — Confirmation</h3>
                    <p>Choose what the customer receives.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field form-field-wide">
                    <div className="dispatch-confirmation-options">
                      <label>
                        <input
                          type="checkbox"
                          className="form-check-input me-2"
                          checked={dispatchForm.send_email_confirmation}
                          onChange={(event) =>
                            updateDispatchForm(
                              "send_email_confirmation",
                              event.target.checked
                            )
                          }
                          disabled={!dispatchCase.customer_email}
                        />
                        Send email confirmation with PDF
                      </label>

                      <label>
                        <input
                          type="checkbox"
                          className="form-check-input me-2"
                          checked={dispatchForm.prepare_whatsapp_confirmation}
                          onChange={(event) =>
                            updateDispatchForm(
                              "prepare_whatsapp_confirmation",
                              event.target.checked
                            )
                          }
                          disabled={!dispatchCase.customer_phone}
                        />
                        Prepare WhatsApp confirmation
                      </label>
                    </div>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Proof of Collection URL</label>
                    <input
                      className="form-control"
                      value={dispatchForm.proof_of_collection_url}
                      onChange={(event) =>
                        updateDispatchForm(
                          "proof_of_collection_url",
                          event.target.value
                        )
                      }
                      placeholder="Optional storage link, Google Drive link, or proof URL"
                    />
                  </div>
                </div>

                <div className="dispatch-quick-actions compact-actions">
                  <button
                    type="button"
                    className="btn btn-outline-secondary app-btn-secondary"
                    onClick={handlePrintSlip}
                  >
                    Print / Save Slip
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-secondary app-btn-secondary"
                    onClick={copyReleaseSummary}
                  >
                    Copy Summary
                  </button>

                  {copyStatus && <span className="copy-feedback">{copyStatus}</span>}
                </div>
              </section>
            )}

            {releaseStep === 4 && (
              <section className="dispatch-wizard-panel">
                <div className="form-card-header no-padding">
                  <div>
                    <h3>Step 4 — Location, Notes, and Save</h3>
                    <p>Update final movement and save release.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Move Location During Release</label>
                    <select
                      className="form-select"
                      value={dispatchForm.physical_location_id}
                      onChange={(event) =>
                        updateDispatchForm(
                          "physical_location_id",
                          event.target.value
                        )
                      }
                    >
                      <option value="">Do not change location</option>
                      {lookups.physicalLocations.map((location) => (
                        <option key={location.location_id} value={location.location_id}>
                          {location.location_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Location Remarks</label>
                    <input
                      className="form-control"
                      value={dispatchForm.location_remarks}
                      onChange={(event) =>
                        updateDispatchForm("location_remarks", event.target.value)
                      }
                      placeholder="Optional"
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <div className="dispatch-quick-actions compact-actions">
                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={moveToReadyArea}
                        disabled={!readyLocationId}
                      >
                        Ready Area
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={moveToDispatchArea}
                        disabled={!dispatchAreaLocationId}
                      >
                        Dispatch Area
                      </button>
                    </div>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Release Remarks</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={dispatchForm.remarks}
                      onChange={(event) =>
                        updateDispatchForm("remarks", event.target.value)
                      }
                      placeholder="Condition on release, customer notes, handover notes..."
                    />
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Status Remarks</label>
                    <textarea
                      className="form-control"
                      rows="2"
                      value={dispatchForm.status_remarks}
                      onChange={(event) =>
                        updateDispatchForm("status_remarks", event.target.value)
                      }
                      placeholder="Optional remarks if changing case status..."
                    />
                  </div>
                </div>
              </section>
            )}

            <div className="dispatch-wizard-actions">
              <button
                type="button"
                className="btn btn-outline-secondary app-btn-secondary"
                onClick={() => setReleaseStep((prev) => Math.max(1, prev - 1))}
                disabled={releaseStep === 1 || savingDispatch}
              >
                Back
              </button>

              {releaseStep < 4 ? (
                <button
                  type="button"
                  className="btn btn-primary app-btn-primary"
                  onClick={goToNextStep}
                  disabled={savingDispatch}
                >
                  Next
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary app-btn-primary"
                  disabled={savingDispatch}
                >
                  {savingDispatch ? "Saving Release..." : "Save Release"}
                </button>
              )}
            </div>
          </form>

          <section className="dispatch-support-grid">
            <CollapsiblePanel
              title="Release Readiness Details"
              subtitle="Checklist for final release."
              rightLabel={`${readinessComplete}/${readinessTotal}`}
              defaultOpen={false}
            >
              <div className="release-check-grid">
                <ReleaseChecklistItem
                  done={releaseChecklist.caseSelected}
                  label="Case selected"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.releaseType}
                  label="Release type"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.releasedBy}
                  label="Released by"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.dateCaptured}
                  label="Release date"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.collectorDetails}
                  label={isCourierRelease ? "Courier details" : "Collector details"}
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.specialInstructions}
                  label="Special instructions"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.proofImage}
                  label="Proof image"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.emailReady}
                  label="Email ready"
                />
                <ReleaseChecklistItem
                  done={releaseChecklist.whatsappReady}
                  label="WhatsApp ready"
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Physical Location Movement"
              subtitle="Move the device without recording final release."
              defaultOpen={false}
            >
              <form onSubmit={handleLocationSubmit}>
                <div className="form-grid">
                  <div className="form-field">
                    <label>Move To *</label>
                    <select
                      className="form-select"
                      value={locationForm.to_location_id}
                      onChange={(event) =>
                        updateLocationForm("to_location_id", event.target.value)
                      }
                      required
                    >
                      <option value="">Select location</option>
                      {lookups.physicalLocations.map((location) => (
                        <option key={location.location_id} value={location.location_id}>
                          {location.location_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Moved By *</label>
                    <select
                      className="form-select"
                      value={locationForm.moved_by_user_id}
                      onChange={(event) =>
                        updateLocationForm("moved_by_user_id", event.target.value)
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
                    <div className="dispatch-quick-actions compact-actions">
                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={moveToReadyArea}
                        disabled={!readyLocationId}
                      >
                        Ready Area
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline-secondary app-btn-secondary"
                        onClick={moveToDispatchArea}
                        disabled={!dispatchAreaLocationId}
                      >
                        Dispatch Area
                      </button>
                    </div>
                  </div>

                  <div className="form-field form-field-wide">
                    <label>Movement Remarks</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={locationForm.remarks}
                      onChange={(event) =>
                        updateLocationForm("remarks", event.target.value)
                      }
                      placeholder="Example: Moved from QC Area to Ready for Collection Area."
                    />
                  </div>
                </div>

                <div className="form-actions compact">
                  <button
                    type="submit"
                    className="btn btn-primary app-btn-primary"
                    disabled={savingLocation}
                  >
                    {savingLocation ? "Updating..." : "Update Location"}
                  </button>
                </div>
              </form>
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Dispatch / Collection Record"
              subtitle="Saved final release information."
              rightLabel={dispatch ? "Recorded" : "Pending"}
              defaultOpen={false}
            >
              {!dispatch ? (
                <div className="detail-empty-state">
                  No dispatch or collection record has been saved yet.
                </div>
              ) : (
                <>
                  <div className="form-actions compact mb-3">
                    <button
                      type="button"
                      className="btn btn-outline-secondary app-btn-secondary btn-sm"
                      onClick={handlePrintSlip}
                    >
                      Reprint Slip
                    </button>
                  </div>

                  <div className="dispatch-record-card">
                    <div>
                      <span>Release Type</span>
                      <strong>{dispatch.release_type_name}</strong>
                    </div>

                    <div>
                      <span>Released By</span>
                      <strong>{fallback(dispatch.released_by_name)}</strong>
                    </div>

                    <div>
                      <span>Collected By</span>
                      <strong>{fallback(dispatch.collected_by_name)}</strong>
                    </div>

                    <div>
                      <span>Collector Phone</span>
                      <strong>{fallback(dispatch.collected_by_phone)}</strong>
                    </div>

                    <div>
                      <span>Collection Date</span>
                      <strong>{formatDateTime(dispatch.collection_date)}</strong>
                    </div>

                    <div>
                      <span>Courier / Collector</span>
                      <strong>{fallback(dispatch.courier_name)}</strong>
                    </div>

                    <div>
                      <span>Tracking</span>
                      <strong>{fallback(dispatch.tracking_number)}</strong>
                    </div>

                    <div>
                      <span>Proof URL</span>
                      <strong>{fallback(dispatch.proof_of_collection_url)}</strong>
                    </div>

                    <div className="dispatch-record-wide">
                      <span>Remarks</span>
                      <strong>{fallback(dispatch.remarks)}</strong>
                    </div>
                  </div>
                </>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel
              title="Physical Location History"
              subtitle="Every recorded movement for this machine."
              count={locationHistory.length}
              defaultOpen={false}
            >
              {locationHistory.length === 0 ? (
                <div className="detail-empty-state">
                  No location movements have been recorded yet.
                </div>
              ) : (
                <div className="table-responsive detail-table-wrap">
                  <table className="table detail-table align-middle">
                    <thead>
                      <tr>
                        <th>Moved At</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Moved By</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>

                    <tbody>
                      {locationHistory.map((item) => (
                        <tr key={item.location_history_id}>
                          <td>{formatDateTime(item.moved_at)}</td>
                          <td>{fallback(item.from_location_name, "Initial")}</td>
                          <td>
                            <strong>{item.to_location_name}</strong>
                          </td>
                          <td>{fallback(item.moved_by_name)}</td>
                          <td>{fallback(item.remarks)}</td>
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

      {!dispatchCase && !loadingLookups && !loadingCase && (
        <section className="placeholder-card repair-empty-card">
          <span className="section-kicker">No Case Selected</span>
          <h2>Search and open a case to record final release</h2>
          <p>
            Use the search box above, or go to the Cases List and open the final
            release workflow for a specific case.
          </p>

          <div className="placeholder-actions">
            <Link to="/cases" className="btn btn-primary app-btn-primary">
              Go to Cases List
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}