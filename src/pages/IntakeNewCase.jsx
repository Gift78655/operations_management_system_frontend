import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getIntakeLookups } from "../services/lookupService";
import {
  searchCustomersForIntake,
  getCustomerForIntake,
  checkSerialNumber,
  createIntakeCase
} from "../services/intakeService";

const DISPLAY_COMPANY_NAME = "Lumina Solar Works";
const DISPLAY_COMPANY_AFTER_SALES = "Lumina Solar Works After-Sales";
const DISPLAY_PRODUCT_SCOPE = "Approved solar devices";

const initialForm = {
  customer: {
    customer_id: "",
    customer_code: "",
    preferred_contact_method: "",
    update_existing_customer: false,
    full_name: "",
    phone: "",
    email: "",
    customer_type: "Walk-in",
    company_name: "",
    address: ""
  },
  device: {
    serial_number: "",
    product_type_id: "",
    model_id: "",
    warranty_status_id: "",
    purchase_date: "",
    notes: ""
  },
  repairCase: {
    received_by_user_id: "",
    assigned_technician_id: "",
    fault_description: "",
    warranty_status_id: "",
    current_status_id: "",
    physical_location_id: "",
    priority: "Normal",
    received_method: "Walk-in",
    is_repeat_return: false,
    expected_completion_date: "",
    internal_notes: "",
    customer_visible_notes: ""
  }
};

function getNotificationLabel(status) {
  switch (status) {
    case "sent":
      return "Sent";
    case "ready_to_send":
      return "Ready to send";
    case "not_configured":
      return "Not configured";
    case "not_provided":
      return "Not provided";
    case "invalid_phone":
      return "Invalid phone";
    case "failed":
      return "Failed";
    default:
      return status || "Not available";
  }
}

function getNotificationBadgeClass(status) {
  if (status === "sent" || status === "ready_to_send") {
    return "badge bg-success";
  }

  if (status === "not_configured" || status === "not_provided") {
    return "badge bg-warning text-dark";
  }

  return "badge bg-danger";
}

function formatDateForSlip(value) {
  const date = value ? new Date(value) : new Date();

  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString("en-ZA", {
      year: "numeric",
      month: "long",
      day: "2-digit"
    });
  }

  return date.toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "long",
    day: "2-digit"
  });
}

function ChecklistItem({ done, label, helper }) {
  return (
    <div className={`intake-checklist-item ${done ? "done" : ""}`}>
      <span>{done ? "✓" : "•"}</span>
      <div>
        <strong>{label}</strong>
        {helper && <small>{helper}</small>}
      </div>
    </div>
  );
}

function CustomerResultCard({ customer, onUse }) {
  return (
    <article className="customer-result-card">
      <div>
        <div className="customer-result-topline">
          <strong>{customer.full_name}</strong>
          {customer.is_key_account ? <span>Key account</span> : null}
        </div>

        <p>
          {customer.customer_code || "No customer code"} ·{" "}
          {customer.customer_type || "Customer"}
        </p>

        <small>
          {customer.phone || "No phone"} · {customer.email || "No email"}
        </small>

        {customer.company_name && <small>{customer.company_name}</small>}

        <div className="customer-result-meta">
          <span>{Number(customer.total_cases || 0)} case(s)</span>
          <span>{Number(customer.open_cases || 0)} open</span>
          {customer.last_case_number && <span>Last: {customer.last_case_number}</span>}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-outline-success btn-sm"
        onClick={() => onUse(customer)}
      >
        Use Customer
      </button>
    </article>
  );
}

export default function IntakeNewCase() {
  const [form, setForm] = useState(initialForm);
  const [lookups, setLookups] = useState({
    productTypes: [],
    brands: [],
    deviceModels: [],
    warrantyStatuses: [],
    caseStatuses: [],
    physicalLocations: [],
    users: []
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [serialChecking, setSerialChecking] = useState(false);
  const [serialResult, setSerialResult] = useState(null);

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerSearching, setCustomerSearching] = useState(false);
  const [customerResults, setCustomerResults] = useState([]);
  const [customerSearchMessage, setCustomerSearchMessage] = useState("");
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState(null);
  const [selectedCustomerEditable, setSelectedCustomerEditable] = useState(false);

  const [error, setError] = useState("");
  const [successResult, setSuccessResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const data = await getIntakeLookups();

        const receivedStatus = data.caseStatuses.find(
          (status) => status.status_name === "Received"
        );

        const intakeLocation = data.physicalLocations.find(
          (location) => location.location_name === "Intake Area"
        );

        const pendingWarranty = data.warrantyStatuses.find(
          (status) => status.warranty_status_name === "Pending Verification"
        );

        const inverterType = data.productTypes.find(
          (type) => type.product_type_name === "Inverter"
        );

        setLookups(data);

        setForm((prev) => ({
          ...prev,
          device: {
            ...prev.device,
            product_type_id: inverterType?.product_type_id || "",
            warranty_status_id: pendingWarranty?.warranty_status_id || ""
          },
          repairCase: {
            ...prev.repairCase,
            warranty_status_id: pendingWarranty?.warranty_status_id || "",
            current_status_id: receivedStatus?.status_id || "",
            physical_location_id: intakeLocation?.location_id || ""
          }
        }));
      } catch (err) {
        setError(
          err?.response?.data?.message ||
            "Could not load intake lookup data. Please check /api/lookups/intake."
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const technicianUsers = useMemo(() => {
    return lookups.users.filter((user) => user.role_name === "Technician");
  }, [lookups.users]);

  const intakeUsers = useMemo(() => {
    return lookups.users.filter(
      (user) =>
        user.role_name === "Intake / Reception" ||
        user.role_name === "Admin" ||
        user.role_name === "Manager"
    );
  }, [lookups.users]);

  const filteredModels = useMemo(() => {
    return lookups.deviceModels.filter((model) => {
      return (
        !form.device.product_type_id ||
        Number(model.product_type_id) === Number(form.device.product_type_id)
      );
    });
  }, [lookups.deviceModels, form.device.product_type_id]);

  const selectedProductType = useMemo(() => {
    return lookups.productTypes.find(
      (type) =>
        Number(type.product_type_id) === Number(form.device.product_type_id)
    );
  }, [lookups.productTypes, form.device.product_type_id]);

  const selectedModel = useMemo(() => {
    return lookups.deviceModels.find(
      (model) => Number(model.model_id) === Number(form.device.model_id)
    );
  }, [lookups.deviceModels, form.device.model_id]);

  const selectedReceivedByUser = useMemo(() => {
    return lookups.users.find(
      (user) =>
        Number(user.user_id) === Number(form.repairCase.received_by_user_id)
    );
  }, [lookups.users, form.repairCase.received_by_user_id]);

  const selectedLocation = useMemo(() => {
    return lookups.physicalLocations.find(
      (location) =>
        Number(location.location_id) ===
        Number(form.repairCase.physical_location_id)
    );
  }, [lookups.physicalLocations, form.repairCase.physical_location_id]);

  const hasSelectedCustomer = Boolean(form.customer.customer_id);
  const customerFieldsLocked = hasSelectedCustomer && !selectedCustomerEditable;

  const hasBlockingOpenCase = Boolean(serialResult?.hasOpenCase);

  const notification = successResult?.customer_reference_notification;
  const emailNotification = notification?.email;
  const whatsappNotification = notification?.whatsapp;

  const hasCustomerName = form.customer.full_name.trim().length > 0;
  const hasCustomerContact =
    form.customer.phone.trim().length > 0 || form.customer.email.trim().length > 0;
  const hasSerialNumber = form.device.serial_number.trim().length > 0;
  const hasProductType = Boolean(form.device.product_type_id);
  const hasFaultDescription = form.repairCase.fault_description.trim().length > 0;
  const hasLocation = Boolean(form.repairCase.physical_location_id);
  const referenceReady =
    hasCustomerName &&
    hasCustomerContact &&
    hasSerialNumber &&
    hasProductType &&
    hasFaultDescription &&
    hasLocation &&
    !hasBlockingOpenCase;

  const isCourierDropOff =
    form.repairCase.received_method === "Courier" ||
    form.customer.customer_type === "Courier";

  function updateSection(section, field, value) {
    setForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  }

  function updateWarranty(value) {
    setForm((prev) => ({
      ...prev,
      device: {
        ...prev.device,
        warranty_status_id: value
      },
      repairCase: {
        ...prev.repairCase,
        warranty_status_id: value
      }
    }));
  }

  async function handleCustomerSearch() {
    const query = customerSearch.trim();

    if (query.length < 2) {
      setCustomerResults([]);
      setCustomerSearchMessage("Enter at least 2 characters to search.");
      return;
    }

    try {
      setCustomerSearching(true);
      setCustomerSearchMessage("");
      setError("");

      const data = await searchCustomersForIntake(query);
      const customers = data?.customers || [];

      setCustomerResults(customers);

      if (customers.length === 0) {
        setCustomerSearchMessage(
          "No matching customer found. You can continue by creating a new customer below."
        );
      }
    } catch (err) {
      setCustomerResults([]);
      setCustomerSearchMessage("");
      setError(
        err?.response?.data?.message ||
          "Could not search customers. Please try again."
      );
    } finally {
      setCustomerSearching(false);
    }
  }

  async function handleUseCustomer(customer) {
    try {
      setCustomerSearching(true);
      setError("");

      const details = await getCustomerForIntake(customer.customer_id);
      const selectedCustomer = details.customer;

      setSelectedCustomerDetails(details);
      setSelectedCustomerEditable(false);

      setForm((prev) => ({
        ...prev,
        customer: {
          ...prev.customer,
          customer_id: selectedCustomer.customer_id || "",
          customer_code: selectedCustomer.customer_code || "",
          preferred_contact_method:
            selectedCustomer.preferred_contact_method || "",
          update_existing_customer: false,
          full_name: selectedCustomer.full_name || "",
          phone: selectedCustomer.phone || "",
          email: selectedCustomer.email || "",
          customer_type: selectedCustomer.customer_type || "Walk-in",
          company_name: selectedCustomer.company_name || "",
          address: selectedCustomer.address || ""
        }
      }));

      setCustomerSearch("");
      setCustomerResults([]);
      setCustomerSearchMessage("");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not load the selected customer."
      );
    } finally {
      setCustomerSearching(false);
    }
  }

  function handleChangeCustomer() {
    setForm((prev) => ({
      ...prev,
      customer: {
        ...initialForm.customer
      }
    }));

    setSelectedCustomerDetails(null);
    setSelectedCustomerEditable(false);
    setCustomerResults([]);
    setCustomerSearchMessage("");
  }

  function handleEditSelectedCustomer() {
    setSelectedCustomerEditable(true);
    setForm((prev) => ({
      ...prev,
      customer: {
        ...prev.customer,
        update_existing_customer: true
      }
    }));
  }

  function handleCreateNewCustomerMode() {
    handleChangeCustomer();
    setCustomerSearch("");
    setCustomerSearchMessage("New customer mode selected. Complete the customer fields below.");
  }

  async function handleSerialCheck() {
    const serialNumber = form.device.serial_number.trim();

    if (!serialNumber) {
      setSerialResult(null);
      return;
    }

    try {
      setSerialChecking(true);
      setError("");

      const result = await checkSerialNumber(serialNumber);
      setSerialResult(result);

      if (result.exists && result.device) {
        setForm((prev) => ({
          ...prev,
          device: {
            ...prev.device,
            product_type_id: result.device.product_type_id || "",
            model_id: result.device.model_id || "",
            warranty_status_id: result.device.warranty_status_id || "",
            purchase_date: result.device.purchase_date || "",
            notes: result.device.notes || ""
          },
          repairCase: {
            ...prev.repairCase,
            warranty_status_id: result.device.warranty_status_id || ""
          }
        }));
      }
    } catch (err) {
      setSerialResult(null);
      setError(
        err?.response?.data?.message || "Could not check this serial number."
      );
    } finally {
      setSerialChecking(false);
    }
  }

  async function handleCopyReference() {
    if (!successResult?.case_number) {
      return;
    }

    const referenceText = [
      DISPLAY_COMPANY_AFTER_SALES,
      `Case reference: ${successResult.case_number}`,
      `Customer: ${successResult?.customer?.full_name || form.customer.full_name}`,
      successResult?.customer?.customer_code
        ? `Customer code: ${successResult.customer.customer_code}`
        : null,
      `Serial number: ${successResult?.device?.serial_number || "N/A"}`,
      `Device: ${
        [
          successResult?.device?.product_type_name,
          successResult?.device?.model_name
        ]
          .filter(Boolean)
          .join(" - ") || "Not specified"
      }`,
      "Please use this reference when enquiring about the device."
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(referenceText);
      setCopyStatus("Copied");
    } catch (err) {
      setCopyStatus("Copy failed");
    }

    setTimeout(() => setCopyStatus(""), 2500);
  }

  function buildSlipHtml() {
    const caseNumber = successResult?.case_number || "Not generated";
    const customerName =
      successResult?.customer?.full_name || form.customer.full_name || "Not captured";
    const customerCode =
      successResult?.customer?.customer_code ||
      form.customer.customer_code ||
      "Not available";
    const customerPhone =
      successResult?.customer?.phone || form.customer.phone || "Not captured";
    const customerEmail =
      successResult?.customer?.email || form.customer.email || "Not captured";
    const serialNumber =
      successResult?.device?.serial_number ||
      form.device.serial_number ||
      "Not captured";
    const deviceDescription =
      [
        successResult?.device?.product_type_name ||
          selectedProductType?.product_type_name,
        successResult?.device?.model_name || selectedModel?.model_name
      ]
        .filter(Boolean)
        .join(" - ") || "Not specified";
    const receivedBy =
      selectedReceivedByUser?.full_name || `${DISPLAY_COMPANY_NAME} intake staff`;
    const receivedMethod = form.repairCase.received_method || "Walk-in";
    const locationName = selectedLocation?.location_name || "Intake Area";
    const faultDescription =
      form.repairCase.fault_description || "Fault description captured in system.";

    const courierNote =
      receivedMethod === "Courier" || form.customer.customer_type === "Courier"
        ? `
          <div class="courier-note">
            <strong>Courier / Collection Note:</strong>
            This item was received through a courier or third-party drop-off.
            The final collection party must provide this reference number,
            proof of identity/company authority where required, and any courier
            or collection documentation before the device is released.
          </div>
        `
        : `
          <div class="standard-note">
            <strong>Collection Note:</strong>
            Please keep this reference number. It must be provided when enquiring
            about the device and when collecting the device after repair/QC.
          </div>
        `;

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${DISPLAY_COMPANY_NAME} Intake Slip - ${caseNumber}</title>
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
              max-width: 780px;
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
            .brand h1 {
              margin: 0;
              color: #128246;
              font-size: 26px;
            }
            .brand p {
              margin: 6px 0 0;
              color: #64746d;
              font-size: 13px;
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
            .field span {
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
              .slip {
                border: 0;
                border-radius: 0;
                max-width: none;
              }
            }
          </style>
        </head>
        <body>
          <section class="slip">
            <div class="header">
              <div class="brand">
                <h1>${DISPLAY_COMPANY_AFTER_SALES}</h1>
                <p>Device Intake Confirmation / Customer Reference Slip</p>
                <p>Date received: ${formatDateForSlip(new Date())}</p>
              </div>
              <div class="reference-box">
                <span>Case Reference</span>
                <strong>${caseNumber}</strong>
              </div>
            </div>

            <div class="notice">
              This slip confirms that the device below has been received by
              ${DISPLAY_COMPANY_AFTER_SALES}. The reference number must be used for
              enquiries, follow-ups, repair tracking, and final collection.
            </div>

            <div class="grid">
              <div class="field">
                <span>Customer Name</span>
                <strong>${customerName}</strong>
              </div>
              <div class="field">
                <span>Customer Code</span>
                <strong>${customerCode}</strong>
              </div>
              <div class="field">
                <span>Received Method</span>
                <strong>${receivedMethod}</strong>
              </div>
              <div class="field">
                <span>Customer Phone</span>
                <strong>${customerPhone}</strong>
              </div>
              <div class="field">
                <span>Customer Email</span>
                <strong>${customerEmail}</strong>
              </div>
              <div class="field">
                <span>Serial Number</span>
                <strong>${serialNumber}</strong>
              </div>
              <div class="field">
                <span>Device</span>
                <strong>${deviceDescription}</strong>
              </div>
              <div class="field">
                <span>Received By</span>
                <strong>${receivedBy}</strong>
              </div>
              <div class="field">
                <span>Initial Location</span>
                <strong>${locationName}</strong>
              </div>
              <div class="field full">
                <span>Reported Fault Description</span>
                <p>${faultDescription}</p>
              </div>
            </div>

            ${courierNote}

            <div class="signatures">
              <div class="signature-line">Customer / Courier Representative</div>
              <div class="signature-line">${DISPLAY_COMPANY_NAME} Intake Staff</div>
            </div>

            <div class="footer">
              This document is an intake acknowledgement only. Repair outcome,
              warranty approval, parts replacement, and final release are subject
              to inspection, diagnosis, QC approval, and company after-sales
              procedures.
            </div>
          </section>
        </body>
      </html>
    `;
  }

  function handlePrintSlip() {
    if (!successResult?.case_number) {
      return;
    }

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
    }, 350);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (hasBlockingOpenCase) {
      setError(
        `This device already has an open case: ${serialResult.openCase.case_number}. Please update that case instead of creating a duplicate.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const hasPhone = form.customer.phone.trim().length > 0;
    const hasEmail = form.customer.email.trim().length > 0;

    if (!hasPhone && !hasEmail) {
      setError(
        "Please provide at least the customer's phone number or email address so the case reference can be sent to them."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSaving(true);
    setError("");
    setSuccessResult(null);
    setCopyStatus("");

    try {
      const result = await createIntakeCase(form);
      setSuccessResult(result.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not create intake case."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setForm(initialForm);
    setSerialResult(null);
    setSelectedCustomerDetails(null);
    setSelectedCustomerEditable(false);
    setCustomerSearch("");
    setCustomerResults([]);
    setCustomerSearchMessage("");
    setSuccessResult(null);
    setError("");
    setCopyStatus("");
  }

  if (loading) {
    return (
      <div className="form-page">
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading intake form data...
        </div>
      </div>
    );
  }

  return (
    <div className="form-page intake-page-enhanced">
      <div className="form-page-header intake-hero-enhanced">
        <div>
          <span className="section-kicker">Reception / Intake</span>
          <h2>New Case Capture</h2>
          <p>
            Search for an existing customer first, or create a new one if the
            customer is not already in the system. After saving, the system
            generates a case reference, prepares notifications, and allows staff
            to print or save an intake slip.
          </p>
        </div>

        <div className="form-header-badge">
          <span>System Scope</span>
          <strong>{DISPLAY_PRODUCT_SCOPE}</strong>
        </div>
      </div>

      <section className="intake-reference-guide">
        <div>
          <span className="section-kicker">Customer Reference Flow</span>
          <h3>Search customer, capture device, generate reference</h3>
          <p>
            The customer receives a generated case reference after intake. They
            must use it whenever they contact the workshop or collect the device.
          </p>
        </div>

        <div className="reference-flow-grid">
          <div>
            <strong>1</strong>
            <span>Search or create customer</span>
          </div>
          <div>
            <strong>2</strong>
            <span>Case number generated</span>
          </div>
          <div>
            <strong>3</strong>
            <span>Email and PDF sent if configured</span>
          </div>
          <div>
            <strong>4</strong>
            <span>WhatsApp message prepared</span>
          </div>
        </div>
      </section>

      {successResult && (
        <div className="intake-success-card intake-success-enhanced">
          <div className="success-receipt-main">
            <span className="section-kicker">Case Created Successfully</span>
            <h3>{successResult.case_number}</h3>
            <p>
              The customer reference has been generated. The customer must use
              this reference number for enquiries, follow-ups, and final
              collection.
            </p>

            <div className="reference-receipt-grid">
              <div>
                <span>Reference Number</span>
                <strong>{successResult.case_number}</strong>
              </div>
              <div>
                <span>Customer</span>
                <strong>
                  {successResult?.customer?.full_name ||
                    form.customer.full_name ||
                    "Not available"}
                </strong>
              </div>
              <div>
                <span>Customer Code</span>
                <strong>
                  {successResult?.customer?.customer_code ||
                    form.customer.customer_code ||
                    "Not available"}
                </strong>
              </div>
              <div>
                <span>Serial Number</span>
                <strong>
                  {successResult?.device?.serial_number || "Not available"}
                </strong>
              </div>
              <div>
                <span>Device</span>
                <strong>
                  {[
                    successResult?.device?.product_type_name,
                    successResult?.device?.model_name
                  ]
                    .filter(Boolean)
                    .join(" - ") || "Not specified"}
                </strong>
              </div>
              <div>
                <span>Customer Mode</span>
                <strong>
                  {successResult?.customer_mode === "existing"
                    ? "Existing customer"
                    : "New customer"}
                </strong>
              </div>
            </div>

            {isCourierDropOff && (
              <div className="courier-slip-warning">
                <strong>Courier / third-party drop-off note:</strong>
                Ensure the final collection party provides this reference number
                and any required authority or courier documentation before
                release.
              </div>
            )}

            {notification && (
              <div className="reference-notification-panel">
                <strong>Reference notification status</strong>

                <div className="reference-notification-list">
                  <div>
                    <span
                      className={getNotificationBadgeClass(
                        emailNotification?.status
                      )}
                    >
                      Email: {getNotificationLabel(emailNotification?.status)}
                    </span>
                    <small>
                      {emailNotification?.to
                        ? `To: ${emailNotification.to}`
                        : "No customer email provided."}
                    </small>
                    <small>{emailNotification?.message}</small>
                  </div>

                  <div>
                    <span
                      className={getNotificationBadgeClass(
                        whatsappNotification?.status
                      )}
                    >
                      WhatsApp:{" "}
                      {getNotificationLabel(whatsappNotification?.status)}
                    </span>
                    <small>
                      {whatsappNotification?.to
                        ? `To: ${whatsappNotification.to}`
                        : "No customer phone provided."}
                    </small>
                    <small>{whatsappNotification?.message}</small>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="success-actions success-actions-enhanced">
            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={handleCopyReference}
            >
              {copyStatus || "Copy Reference"}
            </button>

            {whatsappNotification?.whatsapp_url && (
              <a
                href={whatsappNotification.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-success"
              >
                Send WhatsApp
              </a>
            )}

            <button
              type="button"
              className="btn btn-outline-success"
              onClick={handlePrintSlip}
            >
              Print / Save Intake Slip
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={resetForm}
            >
              Start Another Intake
            </button>

            <Link to="/cases" className="btn btn-primary app-btn-primary">
              Go to Cases List
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <div className="intake-workspace">
        <form onSubmit={handleSubmit} className="intake-form">
          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Customer Information</h3>
                <p>
                  Search the existing customer base first. If the customer is
                  not found, continue by creating a new customer below.
                </p>
              </div>
              <span className="form-step">01</span>
            </div>

            <div className="customer-search-card">
              <div>
                <span className="section-kicker">Find Existing Customer</span>
                <h4>Search customer base</h4>
                <p>
                  Search by customer name, phone, email, company, customer code,
                  external customer code, or previous device serial number.
                </p>
              </div>

              <div className="customer-search-row">
                <input
                  className="form-control"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCustomerSearch();
                    }
                  }}
                  placeholder="Search customer..."
                />

                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={handleCustomerSearch}
                  disabled={customerSearching}
                >
                  {customerSearching ? "Searching..." : "Search"}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-success"
                  onClick={handleCreateNewCustomerMode}
                >
                  New Customer
                </button>
              </div>

              {customerSearchMessage && (
                <p className="customer-search-message">{customerSearchMessage}</p>
              )}

              {customerResults.length > 0 && (
                <div className="customer-results-grid">
                  {customerResults.map((customer) => (
                    <CustomerResultCard
                      key={customer.customer_id}
                      customer={customer}
                      onUse={handleUseCustomer}
                    />
                  ))}
                </div>
              )}
            </div>

            {hasSelectedCustomer && (
              <div className="selected-customer-card">
                <div>
                  <span className="section-kicker">Selected Customer</span>
                  <h4>{form.customer.full_name}</h4>
                  <p>
                    {form.customer.customer_code || "No customer code"} ·{" "}
                    {form.customer.preferred_contact_method ||
                      "No preferred contact method"}
                  </p>

                  {selectedCustomerDetails?.stats && (
                    <div className="selected-customer-stats">
                      <span>
                        {Number(selectedCustomerDetails.stats.total_cases || 0)}{" "}
                        total case(s)
                      </span>
                      <span>
                        {Number(selectedCustomerDetails.stats.open_cases || 0)}{" "}
                        open case(s)
                      </span>
                      {selectedCustomerDetails.stats.last_intake_date && (
                        <span>
                          Last intake:{" "}
                          {formatDateForSlip(
                            selectedCustomerDetails.stats.last_intake_date
                          )}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="selected-customer-actions">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={handleChangeCustomer}
                  >
                    Change Customer
                  </button>

                  {!selectedCustomerEditable ? (
                    <button
                      type="button"
                      className="btn btn-outline-success btn-sm"
                      onClick={handleEditSelectedCustomer}
                    >
                      Edit Contact Details
                    </button>
                  ) : (
                    <span className="customer-editing-pill">
                      Editing enabled
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="contact-readiness-strip">
              <div className={form.customer.email.trim() ? "ready" : ""}>
                <strong>Email Reference</strong>
                <span>
                  {form.customer.email.trim() ? "Ready" : "Email missing"}
                </span>
              </div>
              <div className={form.customer.phone.trim() ? "ready" : ""}>
                <strong>WhatsApp Reference</strong>
                <span>
                  {form.customer.phone.trim() ? "Ready" : "Phone missing"}
                </span>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Customer Full Name *</label>
                <input
                  className="form-control"
                  value={form.customer.full_name}
                  onChange={(e) =>
                    updateSection("customer", "full_name", e.target.value)
                  }
                  required
                  disabled={customerFieldsLocked}
                  placeholder="e.g. Thabo Mokoena"
                />
              </div>

              <div className="form-field">
                <label>Customer Type</label>
                <select
                  className="form-select"
                  value={form.customer.customer_type}
                  onChange={(e) =>
                    updateSection("customer", "customer_type", e.target.value)
                  }
                  disabled={customerFieldsLocked}
                >
                  <option value="Walk-in">Walk-in</option>
                  <option value="Dealer">Dealer</option>
                  <option value="Installer">Installer</option>
                  <option value="Courier">Courier</option>
                  <option value="Company">Company</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-field">
                <label>Phone / WhatsApp *</label>
                <input
                  className="form-control"
                  value={form.customer.phone}
                  onChange={(e) =>
                    updateSection("customer", "phone", e.target.value)
                  }
                  disabled={customerFieldsLocked}
                  placeholder="e.g. 082 000 0000"
                />
                <small className="field-help">
                  Required if email is not provided.
                </small>
              </div>

              <div className="form-field">
                <label>Email *</label>
                <input
                  type="email"
                  className="form-control"
                  value={form.customer.email}
                  onChange={(e) =>
                    updateSection("customer", "email", e.target.value)
                  }
                  disabled={customerFieldsLocked}
                  placeholder="customer@email.com"
                />
                <small className="field-help">
                  Required if phone is not provided.
                </small>
              </div>

              <div className="form-field">
                <label>Company / Dealer Name</label>
                <input
                  className="form-control"
                  value={form.customer.company_name}
                  onChange={(e) =>
                    updateSection("customer", "company_name", e.target.value)
                  }
                  disabled={customerFieldsLocked}
                  placeholder="Optional"
                />
              </div>

              <div className="form-field">
                <label>Address</label>
                <input
                  className="form-control"
                  value={form.customer.address}
                  onChange={(e) =>
                    updateSection("customer", "address", e.target.value)
                  }
                  disabled={customerFieldsLocked}
                  placeholder="Optional"
                />
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Device Information</h3>
                <p>
                  Only approved solar devices are accepted. Check the serial
                  number before creating a new case.
                </p>
              </div>
              <span className="form-step">02</span>
            </div>

            <div className="serial-scan-panel">
              <div>
                <span className="section-kicker">Scan / Search Device</span>
                <h4>Serial Number</h4>
                <p>
                  This is the main tracking identity for the inverter or
                  battery.
                </p>
              </div>

              <div className="serial-check-row">
                <input
                  className="form-control"
                  value={form.device.serial_number}
                  onChange={(e) => {
                    updateSection("device", "serial_number", e.target.value);
                    setSerialResult(null);
                  }}
                  onBlur={handleSerialCheck}
                  required
                  placeholder="Scan or type serial number"
                />

                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={handleSerialCheck}
                  disabled={serialChecking || !form.device.serial_number.trim()}
                >
                  {serialChecking ? "Checking..." : "Check"}
                </button>
              </div>
            </div>

            {serialResult && (
              <div className="form-field form-field-wide">
                <div
                  className={`serial-status-card ${
                    serialResult.hasOpenCase
                      ? "blocked"
                      : serialResult.exists
                        ? "found"
                        : "new"
                  }`}
                >
                  {!serialResult.exists && (
                    <>
                      <strong>New serial number.</strong>
                      <span>
                        No previous device record was found. A new device record
                        will be created during intake.
                      </span>
                    </>
                  )}

                  {serialResult.exists && !serialResult.hasOpenCase && (
                    <>
                      <strong>Existing device found.</strong>
                      <span>
                        Device details were loaded from the existing serial
                        number record. A new case can be created because there
                        is no open case.
                      </span>
                    </>
                  )}

                  {serialResult.hasOpenCase && (
                    <>
                      <strong>Open case already exists.</strong>
                      <span>
                        {serialResult.openCase.case_number} is currently marked
                        as {serialResult.openCase.status_name}. Please update
                        the existing case instead of creating a duplicate.
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="locked-brand-box">
              <span>Accepted scope</span>
              <strong>{DISPLAY_PRODUCT_SCOPE}</strong>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Product Type *</label>
                <select
                  className="form-select"
                  value={form.device.product_type_id}
                  onChange={(e) => {
                    updateSection("device", "product_type_id", e.target.value);
                    updateSection("device", "model_id", "");
                  }}
                  required
                >
                  <option value="">Select product type</option>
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
                <label>Device Model</label>
                <select
                  className="form-select"
                  value={form.device.model_id}
                  onChange={(e) =>
                    updateSection("device", "model_id", e.target.value)
                  }
                >
                  <option value="">Select model if available</option>
                  {filteredModels.map((model) => (
                    <option key={model.model_id} value={model.model_id}>
                      {model.model_name}
                      {model.capacity_rating
                        ? ` - ${model.capacity_rating}`
                        : ""}
                    </option>
                  ))}
                </select>

                {filteredModels.length === 0 && form.device.product_type_id && (
                  <small className="field-help">
                    No active approved models found for{" "}
                    {selectedProductType?.product_type_name || "this type"}. Add
                    one in <Link to="/setup">Setup</Link>.
                  </small>
                )}
              </div>

              <div className="form-field">
                <label>Warranty Status</label>
                <select
                  className="form-select"
                  value={form.device.warranty_status_id}
                  onChange={(e) => updateWarranty(e.target.value)}
                >
                  <option value="">Select warranty status</option>
                  {lookups.warrantyStatuses.map((status) => (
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
                <label>Purchase Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.device.purchase_date}
                  onChange={(e) =>
                    updateSection("device", "purchase_date", e.target.value)
                  }
                />
              </div>

              <div className="form-field form-field-wide">
                <label>Device Notes</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={form.device.notes}
                  onChange={(e) =>
                    updateSection("device", "notes", e.target.value)
                  }
                  placeholder="Visible damage, missing cables, condition on arrival..."
                />
              </div>

              <div className="form-field form-field-wide">
                <div className="intake-device-summary">
                  <strong>Current selection:</strong>
                  <span>
                    {DISPLAY_PRODUCT_SCOPE}
                    {selectedProductType
                      ? ` • ${selectedProductType.product_type_name}`
                      : ""}
                    {selectedModel ? ` • ${selectedModel.model_name}` : ""}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Repair Case Details</h3>
                <p>
                  Record the required intake details first, then add optional
                  workshop planning information.
                </p>
              </div>
              <span className="form-step">03</span>
            </div>

            <div className="form-subsection-title">
              <span>Required intake details</span>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Received By</label>
                <select
                  className="form-select"
                  value={form.repairCase.received_by_user_id}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "received_by_user_id",
                      e.target.value
                    )
                  }
                >
                  <option value="">Select staff member</option>
                  {intakeUsers.map((user) => (
                    <option key={user.user_id} value={user.user_id}>
                      {user.full_name} - {user.role_name}
                    </option>
                  ))}
                </select>

                {intakeUsers.length === 0 && (
                  <small className="field-help">
                    No intake staff found. Add staff in{" "}
                    <Link to="/setup">Setup</Link>.
                  </small>
                )}
              </div>

              <div className="form-field">
                <label>Physical Location</label>
                <select
                  className="form-select"
                  value={form.repairCase.physical_location_id}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "physical_location_id",
                      e.target.value
                    )
                  }
                >
                  <option value="">Select location</option>
                  {lookups.physicalLocations.map((location) => (
                    <option
                      key={location.location_id}
                      value={location.location_id}
                    >
                      {location.location_name}
                    </option>
                  ))}
                </select>

                {lookups.physicalLocations.length === 0 && (
                  <small className="field-help">
                    No active locations found. Add locations in{" "}
                    <Link to="/setup">Setup</Link>.
                  </small>
                )}
              </div>

              <div className="form-field">
                <label>Current Status</label>
                <select
                  className="form-select"
                  value={form.repairCase.current_status_id}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "current_status_id",
                      e.target.value
                    )
                  }
                >
                  <option value="">Select status</option>
                  {lookups.caseStatuses.map((status) => (
                    <option key={status.status_id} value={status.status_id}>
                      {status.status_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Received Method</label>
                <select
                  className="form-select"
                  value={form.repairCase.received_method}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "received_method",
                      e.target.value
                    )
                  }
                >
                  <option value="Walk-in">Walk-in</option>
                  <option value="Courier">Courier</option>
                  <option value="Dealer Drop-off">Dealer Drop-off</option>
                  <option value="Installer Drop-off">Installer Drop-off</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-field form-field-wide">
                <label>Fault Description *</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={form.repairCase.fault_description}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "fault_description",
                      e.target.value
                    )
                  }
                  required
                  placeholder="Describe what the customer reported..."
                />
              </div>
            </div>

            <div className="form-subsection-title mt-3">
              <span>Optional workshop planning</span>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Assigned Technician</label>
                <select
                  className="form-select"
                  value={form.repairCase.assigned_technician_id}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "assigned_technician_id",
                      e.target.value
                    )
                  }
                >
                  <option value="">Not assigned yet</option>
                  {technicianUsers.map((user) => (
                    <option key={user.user_id} value={user.user_id}>
                      {user.full_name}
                    </option>
                  ))}
                </select>

                {technicianUsers.length === 0 && (
                  <small className="field-help">
                    No active technicians found. Add technicians in{" "}
                    <Link to="/setup">Setup</Link>.
                  </small>
                )}
              </div>

              <div className="form-field">
                <label>Priority</label>
                <select
                  className="form-select"
                  value={form.repairCase.priority}
                  onChange={(e) =>
                    updateSection("repairCase", "priority", e.target.value)
                  }
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div className="form-field">
                <label>Expected Completion Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.repairCase.expected_completion_date}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "expected_completion_date",
                      e.target.value
                    )
                  }
                />
              </div>

              <div className="form-field check-field">
                <label className="form-check-label">
                  <input
                    type="checkbox"
                    className="form-check-input me-2"
                    checked={form.repairCase.is_repeat_return}
                    onChange={(e) =>
                      updateSection(
                        "repairCase",
                        "is_repeat_return",
                        e.target.checked
                      )
                    }
                  />
                  Repeat return
                </label>
              </div>

              <div className="form-field form-field-wide">
                <label>Internal Notes</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={form.repairCase.internal_notes}
                  onChange={(e) =>
                    updateSection("repairCase", "internal_notes", e.target.value)
                  }
                  placeholder="Internal workshop notes..."
                />
              </div>

              <div className="form-field form-field-wide">
                <label>Customer Visible Notes</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={form.repairCase.customer_visible_notes}
                  onChange={(e) =>
                    updateSection(
                      "repairCase",
                      "customer_visible_notes",
                      e.target.value
                    )
                  }
                  placeholder="Notes that may later appear on a customer report..."
                />
              </div>
            </div>
          </section>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline-secondary app-btn-secondary"
              onClick={resetForm}
              disabled={saving}
            >
              Clear Form
            </button>

            <button
              type="submit"
              className="btn btn-primary app-btn-primary"
              disabled={saving || hasBlockingOpenCase}
            >
              {saving
                ? "Creating Case & Preparing Reference..."
                : "Create Intake Case"}
            </button>
          </div>
        </form>

        <aside className="intake-side-panel">
          <div className="intake-side-card">
            <span className="section-kicker">Intake Checklist</span>
            <h3>Ready to create?</h3>

            <div className="intake-checklist">
              <ChecklistItem
                done={hasCustomerName}
                label="Customer name"
                helper={
                  hasSelectedCustomer
                    ? "Existing customer selected"
                    : "Required for new customer"
                }
              />
              <ChecklistItem
                done={hasCustomerContact}
                label="Phone or email"
                helper="Needed for customer reference"
              />
              <ChecklistItem
                done={hasSerialNumber}
                label="Serial number"
                helper="Main device tracking identity"
              />
              <ChecklistItem
                done={hasProductType}
                label="Product type"
                helper="Inverter or battery"
              />
              <ChecklistItem
                done={hasFaultDescription}
                label="Fault description"
                helper="What the customer reported"
              />
              <ChecklistItem
                done={hasLocation}
                label="Physical location"
                helper="Where the device is stored"
              />
              <ChecklistItem
                done={referenceReady}
                label="Reference delivery ready"
                helper="Case can be created and reference shared"
              />
            </div>
          </div>

          <div className="intake-side-card">
            <span className="section-kicker">Customer Context</span>
            <h3>
              {hasSelectedCustomer
                ? form.customer.customer_code || "Existing customer"
                : "New customer"}
            </h3>

            <div className="reference-preview-box">
              <strong>
                {hasSelectedCustomer
                  ? form.customer.full_name
                  : "Search first if possible"}
              </strong>
              <span>
                {hasSelectedCustomer
                  ? `${Number(
                      selectedCustomerDetails?.stats?.total_cases || 0
                    )} previous case(s)`
                  : "This prevents duplicate customer records."}
              </span>
            </div>

            <p className="side-note">
              The printed slip can be saved as PDF from the browser print
              window. For courier drop-offs, the slip includes a special
              collection warning.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}