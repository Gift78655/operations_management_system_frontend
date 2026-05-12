import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCaseDetails } from "../services/caseService";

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

function WorkflowPreviewTable({ title, description, columns, rows, emptyText }) {
  return (
    <section className="detail-card">
      <div className="detail-card-header">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="setup-count">{rows.length}</span>
      </div>

      {rows.length === 0 ? (
        <div className="detail-empty-state">{emptyText}</div>
      ) : (
        <div className="table-responsive detail-table-wrap">
          <table className="table detail-table align-middle">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={row.id || rowIndex}>
                  {columns.map((column) => (
                    <td key={column.key}>{column.render(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function CaseDetails() {
  const { caseId } = useParams();

  const [data, setData] = useState({
    case: null,
    history: {
      statusHistory: [],
      locationHistory: []
    },
    workflow: {
      repairActions: [],
      partsUsed: [],
      qcChecks: [],
      notifications: [],
      dispatch: null
    }
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadCaseDetails() {
    try {
      setLoading(true);
      setError("");

      const result = await getCaseDetails(caseId);
      setData(result);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not load this case. Please check that the case exists."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCaseDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const caseRecord = data.case;

  const workflowCounts = useMemo(() => {
    return {
      repairActions: data.workflow.repairActions.length,
      partsUsed: data.workflow.partsUsed.length,
      qcChecks: data.workflow.qcChecks.length,
      notifications: data.workflow.notifications.length,
      dispatch: data.workflow.dispatch ? 1 : 0
    };
  }, [data.workflow]);

  if (loading) {
    return (
      <div className="form-page">
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading case details...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="form-page">
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>

        <Link to="/cases" className="btn btn-outline-secondary app-btn-secondary">
          Back to Cases
        </Link>
      </div>
    );
  }

  if (!caseRecord) {
    return (
      <div className="form-page">
        <div className="alert alert-warning app-alert">
          This case could not be found.
        </div>

        <Link to="/cases" className="btn btn-outline-secondary app-btn-secondary">
          Back to Cases
        </Link>
      </div>
    );
  }

  return (
    <div className="form-page case-details-page">
      <section className="case-detail-hero">
        <div>
          <span className="section-kicker">Case Details</span>
          <h2>{caseRecord.case_number}</h2>

          <div className="case-detail-hero-meta">
            <span
              className={getStatusClass(
                caseRecord.is_open_status,
                caseRecord.is_final_status
              )}
            >
              {caseRecord.current_status}
            </span>

            <span className={getPriorityClass(caseRecord.priority)}>
              {caseRecord.priority}
            </span>

            {isTrue(caseRecord.is_repeat_return) && (
              <span className="repeat-badge">Repeat return</span>
            )}

            {isTrue(caseRecord.is_overdue) && (
              <span className="overdue-badge">Overdue</span>
            )}
          </div>
        </div>

        <div className="case-detail-actions">
          <Link to="/cases" className="btn btn-outline-secondary app-btn-secondary">
            Back to Cases
          </Link>

          <Link
            to={`/repair?caseId=${caseRecord.case_id}`}
            className="btn btn-outline-secondary app-btn-secondary"
          >
            Repair
          </Link>

          <Link
            to={`/qc?caseId=${caseRecord.case_id}`}
            className="btn btn-outline-secondary app-btn-secondary"
          >
            QC
          </Link>

          <button
            type="button"
            className="btn btn-primary app-btn-primary"
            onClick={() => window.print()}
          >
            Print Case
          </button>
        </div>
      </section>

      <section className="case-detail-summary-grid">
        <article className="case-detail-summary-card">
          <span>Case Age</span>
          <strong>
            {numberValue(caseRecord.case_age_days)} day
            {numberValue(caseRecord.case_age_days) === 1 ? "" : "s"}
          </strong>
          <small>Since intake</small>
        </article>

        <article className="case-detail-summary-card">
          <span>Intake Date</span>
          <strong>{formatDateOnly(caseRecord.intake_date)}</strong>
          <small>{formatDateTime(caseRecord.intake_date)}</small>
        </article>

        <article
          className={`case-detail-summary-card ${
            isTrue(caseRecord.is_overdue) ? "danger" : ""
          }`}
        >
          <span>Expected Completion</span>
          <strong>{formatDateOnly(caseRecord.expected_completion_date)}</strong>
          <small>
            {isTrue(caseRecord.is_overdue)
              ? "This case is overdue"
              : "Target completion date"}
          </small>
        </article>

        <article className="case-detail-summary-card">
          <span>Received Method</span>
          <strong>{fallback(caseRecord.received_method)}</strong>
          <small>How the device arrived</small>
        </article>
      </section>

      <section className="case-detail-grid">
        <article className="detail-card">
          <div className="detail-card-header">
            <div>
              <h3>Customer</h3>
              <p>Customer, dealer, installer, or courier details.</p>
            </div>
          </div>

          <div className="detail-info-grid">
            <div>
              <span>Full Name</span>
              <strong>{fallback(caseRecord.customer_name)}</strong>
            </div>

            <div>
              <span>Phone</span>
              <strong>{fallback(caseRecord.customer_phone)}</strong>
            </div>

            <div>
              <span>Email</span>
              <strong>{fallback(caseRecord.customer_email)}</strong>
            </div>

            <div>
              <span>Customer Type</span>
              <strong>{fallback(caseRecord.customer_type)}</strong>
            </div>

            <div>
              <span>Company / Dealer</span>
              <strong>{fallback(caseRecord.company_name)}</strong>
            </div>

            <div>
              <span>Address</span>
              <strong>{fallback(caseRecord.customer_address)}</strong>
            </div>
          </div>
        </article>

        <article className="detail-card">
          <div className="detail-card-header">
            <div>
              <h3>Device</h3>
              <p>Felicity device identity and warranty information.</p>
            </div>
          </div>

          <div className="detail-info-grid">
            <div>
              <span>Serial Number</span>
              <strong>{fallback(caseRecord.serial_number)}</strong>
            </div>

            <div>
              <span>Brand</span>
              <strong>{fallback(caseRecord.brand_name, "Felicity Solar")}</strong>
            </div>

            <div>
              <span>Product Type</span>
              <strong>{fallback(caseRecord.product_type_name)}</strong>
            </div>

            <div>
              <span>Model</span>
              <strong>{fallback(caseRecord.model_name)}</strong>
            </div>

            <div>
              <span>Capacity / Rating</span>
              <strong>{fallback(caseRecord.capacity_rating)}</strong>
            </div>

            <div>
              <span>Warranty Status</span>
              <strong>{fallback(caseRecord.warranty_status_name)}</strong>
            </div>

            <div>
              <span>Purchase Date</span>
              <strong>{formatDateOnly(caseRecord.purchase_date)}</strong>
            </div>

            <div>
              <span>Device Notes</span>
              <strong>{fallback(caseRecord.device_notes)}</strong>
            </div>
          </div>
        </article>

        <article className="detail-card">
          <div className="detail-card-header">
            <div>
              <h3>Assignment & Location</h3>
              <p>Who received it, who owns the repair, and where it is.</p>
            </div>
          </div>

          <div className="detail-info-grid">
            <div>
              <span>Received By</span>
              <strong>{fallback(caseRecord.received_by_name)}</strong>
            </div>

            <div>
              <span>Assigned Technician</span>
              <strong>{fallback(caseRecord.assigned_technician_name, "Not assigned")}</strong>
            </div>

            <div>
              <span>Physical Location</span>
              <strong>{fallback(caseRecord.physical_location)}</strong>
            </div>

            <div>
              <span>Closed At</span>
              <strong>{formatDateTime(caseRecord.closed_at)}</strong>
            </div>
          </div>
        </article>

        <article className="detail-card">
          <div className="detail-card-header">
            <div>
              <h3>Fault & Notes</h3>
              <p>What was reported and what staff recorded during intake.</p>
            </div>
          </div>

          <div className="detail-note-block">
            <span>Fault Description</span>
            <p>{fallback(caseRecord.fault_description, "No fault description recorded.")}</p>
          </div>

          <div className="detail-note-block">
            <span>Internal Notes</span>
            <p>{fallback(caseRecord.internal_notes, "No internal notes recorded.")}</p>
          </div>

          <div className="detail-note-block">
            <span>Customer Visible Notes</span>
            <p>
              {fallback(
                caseRecord.customer_visible_notes,
                "No customer visible notes recorded."
              )}
            </p>
          </div>
        </article>
      </section>

      <section className="case-workflow-strip">
        <article>
          <span>Repair Actions</span>
          <strong>{workflowCounts.repairActions}</strong>
        </article>

        <article>
          <span>Parts Used</span>
          <strong>{workflowCounts.partsUsed}</strong>
        </article>

        <article>
          <span>QC Checks</span>
          <strong>{workflowCounts.qcChecks}</strong>
        </article>

        <article>
          <span>Notifications</span>
          <strong>{workflowCounts.notifications}</strong>
        </article>

        <article>
          <span>Dispatch</span>
          <strong>{workflowCounts.dispatch}</strong>
        </article>
      </section>

      <section className="case-detail-grid">
        <WorkflowPreviewTable
          title="Status History"
          description="Every status change recorded for this case."
          rows={data.history.statusHistory.map((item) => ({
            ...item,
            id: item.status_history_id
          }))}
          emptyText="No status history found for this case."
          columns={[
            {
              key: "changed_at",
              label: "Changed At",
              render: (row) => formatDateTime(row.changed_at)
            },
            {
              key: "old_status",
              label: "Old Status",
              render: (row) => fallback(row.old_status_name, "Initial")
            },
            {
              key: "new_status",
              label: "New Status",
              render: (row) => row.new_status_name
            },
            {
              key: "changed_by",
              label: "Changed By",
              render: (row) => fallback(row.changed_by_name)
            },
            {
              key: "remarks",
              label: "Remarks",
              render: (row) => fallback(row.remarks)
            }
          ]}
        />

        <WorkflowPreviewTable
          title="Location History"
          description="Every physical movement recorded for this case."
          rows={data.history.locationHistory.map((item) => ({
            ...item,
            id: item.location_history_id
          }))}
          emptyText="No location history found for this case."
          columns={[
            {
              key: "moved_at",
              label: "Moved At",
              render: (row) => formatDateTime(row.moved_at)
            },
            {
              key: "from_location",
              label: "From",
              render: (row) => fallback(row.from_location_name, "Initial")
            },
            {
              key: "to_location",
              label: "To",
              render: (row) => row.to_location_name
            },
            {
              key: "moved_by",
              label: "Moved By",
              render: (row) => fallback(row.moved_by_name)
            },
            {
              key: "remarks",
              label: "Remarks",
              render: (row) => fallback(row.remarks)
            }
          ]}
        />
      </section>

      <section className="detail-card">
        <div className="detail-card-header">
          <div>
            <h3>Workflow Records</h3>
            <p>
              These are read-only placeholders for now. We will build the real
              recording forms one workflow tab at a time.
            </p>
          </div>
        </div>

        <div className="workflow-placeholder-grid">
          <article>
            <span>Repair Actions</span>
            <strong>{workflowCounts.repairActions}</strong>
            <p>Diagnosis, firmware updates, component replacement, and repair outcomes.</p>
            <Link to={`/repair?caseId=${caseRecord.case_id}`}>Go to Repair</Link>
          </article>

          <article>
            <span>Parts Used</span>
            <strong>{workflowCounts.partsUsed}</strong>
            <p>Parts consumed against this case for warranty and stock audit.</p>
            <Link to={`/parts?caseId=${caseRecord.case_id}`}>Go to Parts</Link>
          </article>

          <article>
            <span>QC Checks</span>
            <strong>{workflowCounts.qcChecks}</strong>
            <p>Visual inspection, safety check, load test, and release approval.</p>
            <Link to={`/qc?caseId=${caseRecord.case_id}`}>Go to QC</Link>
          </article>

          <article>
            <span>Notifications</span>
            <strong>{workflowCounts.notifications}</strong>
            <p>Customer calls, WhatsApp, SMS, email updates, and responses.</p>
            <Link to={`/notifications?caseId=${caseRecord.case_id}`}>
              Go to Notifications
            </Link>
          </article>

          <article>
            <span>Dispatch / Collection</span>
            <strong>{workflowCounts.dispatch}</strong>
            <p>Collection, courier release, proof of collection, and final handover.</p>
            <Link to={`/dispatch?caseId=${caseRecord.case_id}`}>
              Go to Dispatch
            </Link>
          </article>
        </div>
      </section>
    </div>
  );
}