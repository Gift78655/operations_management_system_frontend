import React, { useEffect, useMemo, useState } from "react";
import Plot from "react-plotly.js";
import "./Dashboard.css";

function normalizeApiBaseUrl(value) {
  const fallback = "http://localhost:5000/api";
  const rawValue = value || fallback;
  const cleanedValue = String(rawValue).trim().replace(/\/$/, "");

  if (!cleanedValue) return fallback;

  return cleanedValue.endsWith("/api") ? cleanedValue : `${cleanedValue}/api`;
}

const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_BACKEND_URL
);

const tabs = [
  { id: "command", label: "Command Centre" },
  { id: "workshop", label: "Workshop Pipeline" },
  { id: "siteVisits", label: "Site Visits" },
  { id: "partsWarranty", label: "Parts & Warranty" },
  { id: "peopleQcRelease", label: "People, QC & Release" }
];

const periodOptions = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "14d", label: "Last 14 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" }
];

const siteOutcomeOptions = [
  { value: "", label: "All site visit outcomes" },
  { value: "Solved", label: "Solved" },
  { value: "Partially Solved", label: "Partially Solved" },
  { value: "Unresolved", label: "Unresolved" },
  { value: "Pending Follow-up", label: "Pending Follow-up" },
  { value: "Escalated", label: "Escalated" },
  { value: "No Fault Found", label: "No Fault Found" },
  { value: "Customer Not Available", label: "Customer Not Available" },
  { value: "Requires Parts", label: "Requires Parts" },
  { value: "Requires Workshop Repair", label: "Requires Workshop Repair" }
];

const CHART_COLORS = {
  green: "#128246",
  darkGreen: "#0b6334",
  softGreen: "#4caf7a",
  orange: "#d98712",
  red: "#9f2d2d",
  blue: "#2563eb",
  teal: "#0f766e",
  purple: "#7c3aed",
  grey: "#94a3b8",
  darkText: "#17211d",
  mutedText: "#64746d",
  grid: "rgba(100, 116, 109, 0.16)"
};

const DONUT_COLORS = [
  CHART_COLORS.green,
  CHART_COLORS.orange,
  CHART_COLORS.red,
  CHART_COLORS.blue,
  CHART_COLORS.teal,
  CHART_COLORS.purple,
  CHART_COLORS.grey
];

function toNumber(value) {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatNumber(value) {
  return toNumber(value).toLocaleString();
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0
  }).format(toNumber(value));
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "short",
    day: "2-digit"
  });
}

function formatMinutes(value) {
  const minutes = toNumber(value);

  if (minutes <= 0) return "0 min";

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) return `${remainingMinutes} min`;
  if (remainingMinutes === 0) return `${hours}h`;

  return `${hours}h ${remainingMinutes}m`;
}

function getArray(value) {
  return Array.isArray(value) ? value : [];
}

function buildQueryString(filters) {
  const params = new URLSearchParams();

  if (filters.period) params.set("period", filters.period);

  if (filters.siteVisitOutcome) {
    params.set("siteVisitOutcome", filters.siteVisitOutcome);
  }

  return params.toString();
}

function getTrendText(value) {
  const number = toNumber(value);

  if (number > 0) return `+${number}% vs previous period`;
  if (number < 0) return `${number}% vs previous period`;

  return "No change vs previous period";
}

function getTrendClass(value) {
  const number = toNumber(value);

  if (number > 0) return "dashboard-trend up";
  if (number < 0) return "dashboard-trend down";

  return "dashboard-trend neutral";
}

function hasAnyPositive(rows, keys) {
  return rows.some((row) => keys.some((key) => toNumber(row[key]) > 0));
}

function countAxis(title) {
  return {
    title,
    rangemode: "tozero",
    tickformat: ",d",
    gridcolor: CHART_COLORS.grid,
    zeroline: true,
    zerolinecolor: "rgba(100, 116, 109, 0.28)"
  };
}

function categoryAxis(options = {}) {
  return {
    automargin: true,
    gridcolor: CHART_COLORS.grid,
    ...options
  };
}

function tableValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function MetricCard({ label, value, helper, tone = "default", trend }) {
  return (
    <article className={`dashboard-metric dashboard-metric--${tone}`}>
      <p>{label}</p>
      <h3>{value}</h3>
      {helper && <span>{helper}</span>}
      {trend !== undefined && (
        <em className={getTrendClass(trend)}>{getTrendText(trend)}</em>
      )}
    </article>
  );
}

function EmptyState({ message = "No data available yet." }) {
  return <div className="dashboard-empty">{message}</div>;
}

function ChartCard({ title, description, children, wide = false, compact = false }) {
  return (
    <article
      className={`dashboard-chart-card ${wide ? "wide" : ""} ${
        compact ? "compact" : ""
      }`}
    >
      <div className="dashboard-chart-header">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </article>
  );
}

function DataTable({ columns, rows, emptyMessage }) {
  return (
    <div className="dashboard-table-wrap">
      <table className="dashboard-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.length > 0 ? (
            rows.map((row, rowIndex) => (
              <tr
                key={
                  row.case_id ||
                  row.visit_id ||
                  row.part_id ||
                  row.transaction_id ||
                  rowIndex
                }
              >
                {columns.map((column) => (
                  <td key={`${column.key}-${rowIndex}`}>
                    {column.render
                      ? column.render(row)
                      : tableValue(row[column.key])}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="dashboard-empty-cell" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function DashboardFilters({ filters, onChange, onRefresh, refreshing }) {
  return (
    <section className="dashboard-filter-bar">
      <div>
        <p className="dashboard-eyebrow">Dashboard Filters</p>
        <h2>Management view</h2>
      </div>

      <div className="dashboard-filter-controls">
        <label>
          <span>Period</span>
          <select
            value={filters.period}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                period: event.target.value
              }))
            }
          >
            {periodOptions.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Site Visits</span>
          <select
            value={filters.siteVisitOutcome}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                siteVisitOutcome: event.target.value
              }))
            }
          >
            {siteOutcomeOptions.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="dashboard-refresh-button"
          onClick={onRefresh}
          disabled={refreshing}
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>
    </section>
  );
}

function AlertStrip({ summary, lowStockParts }) {
  const alerts = [
    {
      label: "Stuck devices",
      value: summary.devices_stuck_too_long,
      tone: "danger"
    },
    {
      label: "Awaiting parts",
      value: summary.awaiting_parts,
      tone: "warning"
    },
    {
      label: "QC pending",
      value: summary.qc_pending,
      tone: "warning"
    },
    {
      label: "Ready for collection",
      value: summary.ready_for_collection,
      tone: "success"
    },
    {
      label: "Site follow-ups",
      value: summary.pending_site_followups,
      tone: "warning"
    },
    {
      label: "Low stock parts",
      value: lowStockParts.length,
      tone: "danger"
    }
  ];

  return (
    <section className="dashboard-alert-strip">
      {alerts.map((alert) => (
        <article
          key={alert.label}
          className={`dashboard-alert-pill dashboard-alert-pill--${alert.tone}`}
        >
          <span>{alert.label}</span>
          <strong>{formatNumber(alert.value)}</strong>
        </article>
      ))}
    </section>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("command");
  const [dashboardData, setDashboardData] = useState(null);
  const [filters, setFilters] = useState({
    period: "30d",
    siteVisitOutcome: ""
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  async function loadDashboard(isRefresh = false) {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setLoadError("");

      const query = buildQueryString(filters);
      const response = await fetch(
        `${API_BASE_URL}/dashboard/overview${query ? `?${query}` : ""}`
      );

      if (!response.ok) {
        throw new Error("The dashboard API could not be reached.");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || "Dashboard data failed to load.");
      }

      setDashboardData(result.data);
    } catch (error) {
      setLoadError(
        error.message || "Something went wrong while loading the dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDashboard(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.period, filters.siteVisitOutcome]);

  const summary = dashboardData?.summary || {};
  const charts = dashboardData?.charts || {};
  const tables = dashboardData?.tables || {};
  const meta = dashboardData?.meta || {};

  const statusBreakdown = getArray(charts.statusBreakdown);
  const statusGroupBreakdown = getArray(charts.statusGroupBreakdown);
  const intakeTrend = getArray(charts.intakeTrend);
  const combinedActivityTrend = getArray(charts.combinedActivityTrend);
  const warrantyBreakdown = getArray(charts.warrantyBreakdown);
  const deviceTypeBreakdown = getArray(charts.deviceTypeBreakdown);
  const modelBreakdown = getArray(charts.modelBreakdown);
  const partsUsage = getArray(charts.partsUsage);
  const partsByWarranty = getArray(charts.partsByWarranty);
  const lowStockParts = getArray(charts.lowStockParts);
  const technicianWorkload = getArray(charts.technicianWorkload);
  const completedByTechnician = getArray(charts.completedByTechnician);
  const agingOpenCases = getArray(charts.agingOpenCases);
  const qcResultBreakdown = getArray(charts.qcResultBreakdown);
  const qcTrend = getArray(charts.qcTrend);
  const qcByTechnician = getArray(charts.qcByTechnician);
  const notificationMethodBreakdown = getArray(charts.notificationMethodBreakdown);
  const releaseTrend = getArray(charts.releaseTrend);

  const siteVisitTrend = getArray(charts.siteVisitTrend);
  const siteVisitOutcomeBreakdown = getArray(charts.siteVisitOutcomeBreakdown);
  const siteVisitStaffWorkload = getArray(charts.siteVisitStaffWorkload);
  const siteVisitEquipmentOutcomeBreakdown = getArray(
    charts.siteVisitEquipmentOutcomeBreakdown
  );
  const siteVisitFollowUpBreakdown = getArray(charts.siteVisitFollowUpBreakdown);

  const stuckCases = getArray(tables.stuckCases);
  const readyForCollectionCases = getArray(tables.readyForCollectionCases);
  const siteVisitFollowUps = getArray(tables.siteVisitFollowUps);
  const unresolvedSiteVisits = getArray(tables.unresolvedSiteVisits);

  const plotLayout = useMemo(
    () => ({
      autosize: true,
      margin: { l: 48, r: 24, t: 18, b: 54 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      hoverlabel: {
        bgcolor: "#17211d",
        bordercolor: "#17211d",
        font: { color: "#ffffff" }
      },
      font: {
        family:
          "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        color: CHART_COLORS.darkText,
        size: 12
      }
    }),
    []
  );

  const plotConfig = useMemo(
    () => ({
      responsive: true,
      displayModeBar: false
    }),
    []
  );

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-loading-card">
          <div className="dashboard-loader" />
          <h2>Loading dashboard</h2>
          <p>Preparing workshop, field service, parts, QC, and release analytics...</p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-error-card">
          <h2>Dashboard could not load</h2>
          <p>{loadError}</p>
          <span>
            Check that the backend is reachable and that
            /api/dashboard/overview is registered.
          </span>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-hero">
        <div>
          <p className="dashboard-eyebrow">Lumina Solar Works After-Sales</p>
          <h1>Operations Command Centre</h1>
          <p>
            Management dashboard for workshop repairs, site visits, parts usage,
            warranty exposure, QC, customer communication, and device release.
          </p>

          {meta.startDate && meta.endDate && (
            <div className="dashboard-period-note">
              Showing {formatDate(meta.startDate)} to {formatDate(meta.endDate)}
            </div>
          )}
        </div>

        <div className="dashboard-hero-kpi">
          <span>Today</span>
          <strong>{formatNumber(summary.daily_cases_received)}</strong>
          <p>case(s) received</p>
          <small>{formatNumber(summary.site_visits_today)} site visit(s)</small>
        </div>
      </section>

      <DashboardFilters
        filters={filters}
        onChange={setFilters}
        onRefresh={() => loadDashboard(true)}
        refreshing={refreshing}
      />

      <AlertStrip summary={summary} lowStockParts={lowStockParts} />

      <section className="dashboard-tabs" aria-label="Dashboard tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? "active" : ""}
            type="button"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </section>

      {activeTab === "command" && (
        <>
          <section className="dashboard-metric-grid">
            <MetricCard
              label="Open Cases"
              value={formatNumber(summary.total_open_cases)}
              helper="All active workshop devices"
              tone="primary"
            />
            <MetricCard
              label="Cases This Period"
              value={formatNumber(summary.cases_this_period)}
              helper="Filtered repair intake"
              trend={summary.cases_period_change_percent}
            />
            <MetricCard
              label="Site Visits This Period"
              value={formatNumber(summary.site_visits_this_period)}
              helper="Filtered field service work"
              trend={summary.site_visits_period_change_percent}
            />
            <MetricCard
              label="Stuck Too Long"
              value={formatNumber(summary.devices_stuck_too_long)}
              helper="Supervisor attention"
              tone="danger"
            />
            <MetricCard
              label="Awaiting Parts"
              value={formatNumber(summary.awaiting_parts)}
              helper="Parts blocking progress"
              tone="warning"
            />
            <MetricCard
              label="Pending Site Follow-ups"
              value={formatNumber(summary.pending_site_followups)}
              helper="Field service actions"
              tone="warning"
            />
            <MetricCard
              label="Ready for Collection"
              value={formatNumber(summary.ready_for_collection)}
              helper="Awaiting release"
              tone="success"
            />
            <MetricCard
              label="Average Turnaround"
              value={`${formatNumber(summary.average_turnaround_days)} days`}
              helper="Closed workshop cases"
            />
          </section>

          <section className="dashboard-chart-grid">
            <ChartCard
              title="Workshop + Site Visit Activity"
              description="Repair intake and field service volume for the selected period."
              wide
            >
              {hasAnyPositive(combinedActivityTrend, [
                "repair_cases",
                "site_visits"
              ]) ? (
                <Plot
                  data={[
                    {
                      x: combinedActivityTrend.map((item) => item.activity_day),
                      y: combinedActivityTrend.map((item) =>
                        toNumber(item.repair_cases)
                      ),
                      type: "bar",
                      name: "Repair cases",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Date: %{x}<br>Repair cases: %{y}<extra></extra>"
                    },
                    {
                      x: combinedActivityTrend.map((item) => item.activity_day),
                      y: combinedActivityTrend.map((item) =>
                        toNumber(item.site_visits)
                      ),
                      type: "bar",
                      name: "Site visits",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Date: %{x}<br>Site visits: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "group",
                    yaxis: countAxis("Records"),
                    xaxis: categoryAxis(),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "380px" }}
                />
              ) : (
                <EmptyState message="No workshop or site visit activity for this period." />
              )}
            </ChartCard>

            <ChartCard
              title="Pipeline by Status Group"
              description="High-level workflow distribution."
            >
              {hasAnyPositive(statusGroupBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: statusGroupBreakdown.map((item) => item.status_group),
                      y: statusGroupBreakdown.map((item) => toNumber(item.total)),
                      type: "bar",
                      marker: { color: CHART_COLORS.green },
                      text: statusGroupBreakdown.map((item) => toNumber(item.total)),
                      textposition: "auto",
                      hovertemplate:
                        "Group: %{x}<br>Cases: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Cases"),
                    xaxis: categoryAxis({ tickangle: -20 })
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "320px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Aging Open Cases"
              description="Open devices grouped by age severity."
            >
              {hasAnyPositive(agingOpenCases, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: agingOpenCases.map((item) => item.age_range),
                      y: agingOpenCases.map((item) => toNumber(item.total)),
                      type: "bar",
                      marker: {
                        color: agingOpenCases.map((item) => {
                          if (String(item.age_range).includes("30+")) {
                            return CHART_COLORS.red;
                          }

                          if (
                            String(item.age_range).includes("15") ||
                            String(item.age_range).includes("8")
                          ) {
                            return CHART_COLORS.orange;
                          }

                          return CHART_COLORS.green;
                        })
                      },
                      text: agingOpenCases.map((item) => toNumber(item.total)),
                      textposition: "auto",
                      hovertemplate:
                        "Age: %{x}<br>Open cases: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Open cases"),
                    xaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "320px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">Attention Required</p>
                <h2>Devices Stuck Too Long</h2>
              </div>
              <span>{stuckCases.length} alert(s)</span>
            </div>

            <DataTable
              rows={stuckCases}
              emptyMessage="No stuck devices found."
              columns={[
                { key: "case_number", label: "Case No." },
                { key: "customer_name", label: "Customer" },
                {
                  key: "device",
                  label: "Device",
                  render: (row) =>
                    `${row.product_type_name || "Device"} · ${
                      row.model_name || "Unknown model"
                    }`
                },
                { key: "serial_number", label: "Serial No." },
                {
                  key: "status_name",
                  label: "Status",
                  render: (row) => (
                    <span className="dashboard-pill">{row.status_name}</span>
                  )
                },
                { key: "technician_name", label: "Technician" },
                {
                  key: "age_days",
                  label: "Age",
                  render: (row) => `${row.age_days} days`
                },
                {
                  key: "priority",
                  label: "Priority",
                  render: (row) => (
                    <span
                      className={`dashboard-priority dashboard-priority--${String(
                        row.priority || "normal"
                      ).toLowerCase()}`}
                    >
                      {row.priority || "Normal"}
                    </span>
                  )
                }
              ]}
            />
          </section>
        </>
      )}

      {activeTab === "workshop" && (
        <>
          <section className="dashboard-metric-grid">
            <MetricCard
              label="Pending Diagnosis"
              value={formatNumber(summary.pending_diagnosis)}
              helper="Waiting or in progress"
            />
            <MetricCard
              label="Under Repair"
              value={formatNumber(summary.pending_repairs)}
              helper="Technician stage"
            />
            <MetricCard
              label="Firmware Updates"
              value={formatNumber(summary.firmware_update)}
              helper="Software-related work"
            />
            <MetricCard
              label="Longest Open Case"
              value={`${formatNumber(summary.longest_outstanding_days)} days`}
              helper="Oldest active device"
              tone="danger"
            />
          </section>

          <section className="dashboard-chart-grid">
            <ChartCard
              title="Detailed Repair Pipeline"
              description="Every case status in workflow order."
              wide
            >
              {statusBreakdown.some((item) => toNumber(item.total) > 0) ? (
                <Plot
                  data={[
                    {
                      x: statusBreakdown.map((item) => item.status_name),
                      y: statusBreakdown.map((item) => toNumber(item.total)),
                      type: "bar",
                      marker: { color: CHART_COLORS.green },
                      text: statusBreakdown.map((item) => toNumber(item.total)),
                      textposition: "auto",
                      hovertemplate:
                        "Status: %{x}<br>Cases: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: categoryAxis({ tickangle: -35 }),
                    yaxis: countAxis("Cases")
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "390px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Intake Trend"
              description="Repair cases received in the selected period."
            >
              {hasAnyPositive(intakeTrend, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: intakeTrend.map((item) => item.intake_day),
                      y: intakeTrend.map((item) => toNumber(item.total)),
                      type: "bar",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Date: %{x}<br>Cases received: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Cases"),
                    xaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "320px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Device Type Workload"
              description="Inverter versus battery case volume."
            >
              {hasAnyPositive(deviceTypeBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      labels: deviceTypeBreakdown.map(
                        (item) => item.product_type_name
                      ),
                      values: deviceTypeBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "pie",
                      hole: 0.58,
                      marker: { colors: DONUT_COLORS },
                      textinfo: "label+percent",
                      hovertemplate:
                        "%{label}<br>Cases: %{value}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    showlegend: true
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "320px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Top Models by Case Volume"
              description="Models appearing most often in repair cases."
            >
              {hasAnyPositive(modelBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: modelBreakdown.map((item) => toNumber(item.total)),
                      y: modelBreakdown.map((item) => item.model_name),
                      type: "bar",
                      orientation: "h",
                      marker: { color: CHART_COLORS.darkGreen },
                      text: modelBreakdown.map((item) => toNumber(item.total)),
                      textposition: "auto",
                      hovertemplate:
                        "Model: %{y}<br>Cases: %{x}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: countAxis("Cases"),
                    yaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>
          </section>
        </>
      )}

      {activeTab === "siteVisits" && (
        <>
          <section className="dashboard-metric-grid">
            <MetricCard
              label="Site Visits This Week"
              value={formatNumber(summary.site_visits_this_week)}
              helper="Field service activity"
              tone="primary"
            />
            <MetricCard
              label="Unresolved Visits"
              value={formatNumber(summary.unresolved_site_visits)}
              helper="Still needs attention"
              tone="warning"
            />
            <MetricCard
              label="Pending Follow-ups"
              value={formatNumber(summary.pending_site_followups)}
              helper="Follow-up required"
              tone="warning"
            />
            <MetricCard
              label="Overdue Follow-ups"
              value={formatNumber(summary.overdue_site_followups)}
              helper="Past follow-up date"
              tone="danger"
            />
            <MetricCard
              label="Average Time on Site"
              value={formatMinutes(summary.average_site_time_minutes)}
              helper="Based on recorded visits"
            />
            <MetricCard
              label="Requires Parts"
              value={formatNumber(summary.visits_requiring_parts)}
              helper="Field cases needing parts"
            />
            <MetricCard
              label="Workshop Repair Needed"
              value={formatNumber(summary.visits_requiring_workshop_repair)}
              helper="Needs internal repair flow"
              tone="danger"
            />
            <MetricCard
              label="Visits This Period"
              value={formatNumber(summary.site_visits_this_period)}
              helper="Filtered site visits"
              trend={summary.site_visits_period_change_percent}
            />
          </section>

          <section className="dashboard-chart-grid">
            <ChartCard
              title="Site Visit Trend"
              description="Resolved, unresolved, and follow-up activity."
              wide
            >
              {hasAnyPositive(siteVisitTrend, [
                "resolved",
                "unresolved",
                "follow_up_required"
              ]) ? (
                <Plot
                  data={[
                    {
                      x: siteVisitTrend.map((item) => item.visit_date),
                      y: siteVisitTrend.map((item) => toNumber(item.resolved)),
                      type: "bar",
                      name: "Resolved",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Date: %{x}<br>Resolved: %{y}<extra></extra>"
                    },
                    {
                      x: siteVisitTrend.map((item) => item.visit_date),
                      y: siteVisitTrend.map((item) => toNumber(item.unresolved)),
                      type: "bar",
                      name: "Unresolved",
                      marker: { color: CHART_COLORS.red },
                      hovertemplate:
                        "Date: %{x}<br>Unresolved: %{y}<extra></extra>"
                    },
                    {
                      x: siteVisitTrend.map((item) => item.visit_date),
                      y: siteVisitTrend.map((item) =>
                        toNumber(item.follow_up_required)
                      ),
                      type: "bar",
                      name: "Follow-up",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Date: %{x}<br>Follow-up required: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "group",
                    yaxis: countAxis("Visits"),
                    xaxis: categoryAxis(),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "380px" }}
                />
              ) : (
                <EmptyState message="No site visit trend data for this period." />
              )}
            </ChartCard>

            <ChartCard
              title="Visit Outcomes"
              description="Site visit outcomes for selected period."
            >
              {hasAnyPositive(siteVisitOutcomeBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: siteVisitOutcomeBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      y: siteVisitOutcomeBreakdown.map(
                        (item) => item.visit_outcome || "Unknown"
                      ),
                      type: "bar",
                      orientation: "h",
                      marker: {
                        color: siteVisitOutcomeBreakdown.map((item) => {
                          const outcome = String(item.visit_outcome || "").toLowerCase();

                          if (outcome.includes("solved")) return CHART_COLORS.green;
                          if (outcome.includes("unresolved")) return CHART_COLORS.red;
                          if (
                            outcome.includes("follow") ||
                            outcome.includes("parts") ||
                            outcome.includes("workshop")
                          ) {
                            return CHART_COLORS.orange;
                          }

                          return CHART_COLORS.teal;
                        })
                      },
                      text: siteVisitOutcomeBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      textposition: "auto",
                      hovertemplate:
                        "Outcome: %{y}<br>Visits: %{x}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: countAxis("Visits"),
                    yaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Follow-up Status"
              description="Whether visits need another action."
            >
              {hasAnyPositive(siteVisitFollowUpBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      labels: siteVisitFollowUpBreakdown.map(
                        (item) => item.follow_up_status
                      ),
                      values: siteVisitFollowUpBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "pie",
                      hole: 0.58,
                      marker: {
                        colors: siteVisitFollowUpBreakdown.map((item) => {
                          const label = String(item.follow_up_status || "").toLowerCase();

                          if (label.includes("overdue")) return CHART_COLORS.red;
                          if (label.includes("required")) return CHART_COLORS.orange;

                          return CHART_COLORS.green;
                        })
                      },
                      textinfo: "label+percent",
                      hovertemplate:
                        "%{label}<br>Visits: %{value}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    showlegend: true
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Site Visit Staff Workload"
              description="Visits attended and lead visits by staff."
              wide
            >
              {hasAnyPositive(siteVisitStaffWorkload, [
                "total_visits",
                "lead_visits"
              ]) ? (
                <Plot
                  data={[
                    {
                      y: siteVisitStaffWorkload.map((item) => item.staff_name),
                      x: siteVisitStaffWorkload.map((item) =>
                        toNumber(item.total_visits)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Total visits",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Staff: %{y}<br>Total visits: %{x}<extra></extra>"
                    },
                    {
                      y: siteVisitStaffWorkload.map((item) => item.staff_name),
                      x: siteVisitStaffWorkload.map((item) =>
                        toNumber(item.lead_visits)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Lead visits",
                      marker: { color: CHART_COLORS.darkGreen },
                      hovertemplate:
                        "Staff: %{y}<br>Lead visits: %{x}<extra></extra>"
                    },
                    {
                      y: siteVisitStaffWorkload.map((item) => item.staff_name),
                      x: siteVisitStaffWorkload.map((item) =>
                        toNumber(item.follow_ups)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Follow-ups",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Staff: %{y}<br>Follow-ups: %{x}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "group",
                    xaxis: countAxis("Visits"),
                    yaxis: categoryAxis(),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "380px" }}
                />
              ) : (
                <EmptyState message="No site visit staff workload for this period." />
              )}
            </ChartCard>

            <ChartCard
              title="Equipment Outcomes"
              description="Outcomes recorded against visited equipment."
              wide
            >
              {hasAnyPositive(siteVisitEquipmentOutcomeBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: siteVisitEquipmentOutcomeBreakdown.map(
                        (item) => item.equipment_outcome
                      ),
                      y: siteVisitEquipmentOutcomeBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "bar",
                      name: "Equipment checked",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Outcome: %{x}<br>Equipment checked: %{y}<extra></extra>"
                    },
                    {
                      x: siteVisitEquipmentOutcomeBreakdown.map(
                        (item) => item.equipment_outcome
                      ),
                      y: siteVisitEquipmentOutcomeBreakdown.map((item) =>
                        toNumber(item.requires_parts)
                      ),
                      type: "bar",
                      name: "Requires parts",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Outcome: %{x}<br>Requires parts: %{y}<extra></extra>"
                    },
                    {
                      x: siteVisitEquipmentOutcomeBreakdown.map(
                        (item) => item.equipment_outcome
                      ),
                      y: siteVisitEquipmentOutcomeBreakdown.map((item) =>
                        toNumber(item.requires_workshop_repair)
                      ),
                      type: "bar",
                      name: "Requires workshop repair",
                      marker: { color: CHART_COLORS.red },
                      hovertemplate:
                        "Outcome: %{x}<br>Requires workshop repair: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "group",
                    xaxis: categoryAxis({ tickangle: -25 }),
                    yaxis: countAxis("Equipment records"),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "360px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">Field Service</p>
                <h2>Pending Site Follow-ups</h2>
              </div>
              <span>{siteVisitFollowUps.length} follow-up(s)</span>
            </div>

            <DataTable
              rows={siteVisitFollowUps}
              emptyMessage="No pending follow-ups found."
              columns={[
                { key: "visit_number", label: "Visit No." },
                {
                  key: "visit_date",
                  label: "Visit Date",
                  render: (row) => formatDate(row.visit_date)
                },
                {
                  key: "follow_up_date",
                  label: "Follow-up",
                  render: (row) => formatDate(row.follow_up_date)
                },
                { key: "customer_name", label: "Customer" },
                {
                  key: "site",
                  label: "Site",
                  render: (row) =>
                    row.plant_name || row.site_name || row.company_name || "—"
                },
                { key: "visit_outcome", label: "Outcome" },
                { key: "staff_attended", label: "Staff" },
                { key: "next_action", label: "Next Action" }
              ]}
            />
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">Unresolved Work</p>
                <h2>Unresolved Site Visits</h2>
              </div>
              <span>{unresolvedSiteVisits.length} visit(s)</span>
            </div>

            <DataTable
              rows={unresolvedSiteVisits}
              emptyMessage="No unresolved site visits found."
              columns={[
                { key: "visit_number", label: "Visit No." },
                {
                  key: "visit_date",
                  label: "Visit Date",
                  render: (row) => formatDate(row.visit_date)
                },
                { key: "customer_name", label: "Customer" },
                {
                  key: "site",
                  label: "Site",
                  render: (row) =>
                    row.plant_name || row.site_name || row.company_name || "—"
                },
                {
                  key: "visit_outcome",
                  label: "Outcome",
                  render: (row) => (
                    <span className="dashboard-pill">{row.visit_outcome}</span>
                  )
                },
                { key: "issue_found", label: "Issue" },
                { key: "next_action", label: "Next Action" },
                { key: "staff_attended", label: "Staff" }
              ]}
            />
          </section>
        </>
      )}

      {activeTab === "partsWarranty" && (
        <>
          <section className="dashboard-metric-grid">
            <MetricCard
              label="Parts Used This Month"
              value={formatNumber(summary.total_parts_used_this_month)}
              helper="Quantity issued to cases"
              tone="primary"
            />
            <MetricCard
              label="Low Stock Alerts"
              value={formatNumber(lowStockParts.length)}
              helper="Parts at or below minimum"
              tone="warning"
            />
            <MetricCard
              label="Warranty Cases"
              value={
                warrantyBreakdown.find(
                  (item) => item.warranty_status === "In Warranty"
                )?.total || 0
              }
              helper="Current warranty workload"
            />
            <MetricCard
              label="Out of Warranty"
              value={
                warrantyBreakdown.find(
                  (item) => item.warranty_status === "Out of Warranty"
                )?.total || 0
              }
              helper="Paid or non-warranty exposure"
            />
          </section>

          <section className="dashboard-chart-grid">
            <ChartCard
              title="Top Parts Used"
              description="Most consumed parts in the last 30 days, with cost impact."
              wide
            >
              {hasAnyPositive(partsUsage, ["total_used"]) ? (
                <Plot
                  data={[
                    {
                      x: partsUsage.map((item) => toNumber(item.total_used)),
                      y: partsUsage.map((item) => item.part_name),
                      type: "bar",
                      orientation: "h",
                      marker: { color: CHART_COLORS.green },
                      text: partsUsage.map((item) =>
                        formatCurrency(item.estimated_cost)
                      ),
                      textposition: "auto",
                      hovertemplate:
                        "%{y}<br>Qty: %{x}<br>Estimated cost: %{text}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: countAxis("Quantity used"),
                    yaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "360px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Warranty Split"
              description="Warranty status across all repair cases."
            >
              {hasAnyPositive(warrantyBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      labels: warrantyBreakdown.map(
                        (item) => item.warranty_status
                      ),
                      values: warrantyBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "pie",
                      hole: 0.58,
                      marker: { colors: DONUT_COLORS },
                      textinfo: "label+percent",
                      hovertemplate:
                        "%{label}<br>Cases: %{value}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    showlegend: true
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Parts Covered by Warranty"
              description="Parts used under warranty versus non-warranty repairs."
            >
              {hasAnyPositive(partsByWarranty, ["total_used"]) ? (
                <Plot
                  data={[
                    {
                      x: partsByWarranty.map((item) => item.warranty_cover),
                      y: partsByWarranty.map((item) =>
                        toNumber(item.total_used)
                      ),
                      type: "bar",
                      marker: {
                        color: partsByWarranty.map((item) =>
                          String(item.warranty_cover || "")
                            .toLowerCase()
                            .includes("covered")
                            ? CHART_COLORS.green
                            : CHART_COLORS.orange
                        )
                      },
                      text: partsByWarranty.map((item) =>
                        toNumber(item.total_used)
                      ),
                      textposition: "auto",
                      hovertemplate:
                        "%{x}<br>Quantity used: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Quantity used"),
                    xaxis: categoryAxis({ tickangle: -15 })
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">Inventory Risk</p>
                <h2>Low Stock Parts</h2>
              </div>
              <span>{lowStockParts.length} alert(s)</span>
            </div>

            <DataTable
              rows={lowStockParts}
              emptyMessage="No low-stock parts found."
              columns={[
                { key: "part_name", label: "Part" },
                { key: "part_code", label: "Code" },
                { key: "part_category_name", label: "Category" },
                { key: "current_stock_qty", label: "Current Stock" },
                { key: "minimum_stock_qty", label: "Minimum Stock" }
              ]}
            />
          </section>
        </>
      )}

      {activeTab === "peopleQcRelease" && (
        <>
          <section className="dashboard-metric-grid">
            <MetricCard
              label="QC Passed Today"
              value={formatNumber(summary.qc_passed_today)}
              helper="Approved checks"
              tone="success"
            />
            <MetricCard
              label="QC Failed Today"
              value={formatNumber(summary.qc_failed_today)}
              helper="Requires attention"
              tone="danger"
            />
            <MetricCard
              label="QC Pending Total"
              value={formatNumber(summary.qc_pending_total)}
              helper="Waiting for test confirmation"
              tone="warning"
            />
            <MetricCard
              label="Released This Month"
              value={formatNumber(summary.released_this_month)}
              helper="Collected or dispatched"
              tone="success"
            />
            <MetricCard
              label="Released This Week"
              value={formatNumber(summary.released_this_week)}
              helper="Last 7 days"
            />
            <MetricCard
              label="Pending Notifications"
              value={formatNumber(summary.pending_notifications)}
              helper="Communication queue"
              tone="warning"
            />
            <MetricCard
              label="Notifications Today"
              value={formatNumber(summary.notifications_today)}
              helper="Customer contact records"
            />
            <MetricCard
              label="Customer Notified"
              value={formatNumber(summary.customer_notified)}
              helper="Dispatch stage"
            />
          </section>

          <section className="dashboard-chart-grid">
            <ChartCard
              title="Technician Active Workload"
              description="Stacked repair pressure per technician."
              wide
            >
              {hasAnyPositive(technicianWorkload, [
                "under_repair",
                "awaiting_parts",
                "qc_pending",
                "overdue_cases"
              ]) ? (
                <Plot
                  data={[
                    {
                      y: technicianWorkload.map((item) => item.technician_name),
                      x: technicianWorkload.map((item) =>
                        toNumber(item.under_repair)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Under repair",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Technician: %{y}<br>Under repair: %{x}<extra></extra>"
                    },
                    {
                      y: technicianWorkload.map((item) => item.technician_name),
                      x: technicianWorkload.map((item) =>
                        toNumber(item.awaiting_parts)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Awaiting parts",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Technician: %{y}<br>Awaiting parts: %{x}<extra></extra>"
                    },
                    {
                      y: technicianWorkload.map((item) => item.technician_name),
                      x: technicianWorkload.map((item) =>
                        toNumber(item.qc_pending)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "QC pending",
                      marker: { color: CHART_COLORS.blue },
                      hovertemplate:
                        "Technician: %{y}<br>QC pending: %{x}<extra></extra>"
                    },
                    {
                      y: technicianWorkload.map((item) => item.technician_name),
                      x: technicianWorkload.map((item) =>
                        toNumber(item.overdue_cases)
                      ),
                      type: "bar",
                      orientation: "h",
                      name: "Overdue",
                      marker: { color: CHART_COLORS.red },
                      hovertemplate:
                        "Technician: %{y}<br>Overdue cases: %{x}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "stack",
                    xaxis: countAxis("Active cases"),
                    yaxis: categoryAxis(),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "380px" }}
                />
              ) : (
                <EmptyState message="No active technician workload to show right now." />
              )}
            </ChartCard>

            <ChartCard
              title="QC Result Trend"
              description="QC pass, fail, and pending checks over the last 30 days."
              wide
            >
              {hasAnyPositive(qcTrend, ["passed", "failed", "pending"]) ? (
                <Plot
                  data={[
                    {
                      x: qcTrend.map((item) => item.qc_day),
                      y: qcTrend.map((item) => toNumber(item.passed)),
                      type: "bar",
                      name: "Passed",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Date: %{x}<br>Passed: %{y}<extra></extra>"
                    },
                    {
                      x: qcTrend.map((item) => item.qc_day),
                      y: qcTrend.map((item) => toNumber(item.failed)),
                      type: "bar",
                      name: "Failed",
                      marker: { color: CHART_COLORS.red },
                      hovertemplate:
                        "Date: %{x}<br>Failed: %{y}<extra></extra>"
                    },
                    {
                      x: qcTrend.map((item) => item.qc_day),
                      y: qcTrend.map((item) => toNumber(item.pending)),
                      type: "bar",
                      name: "Pending",
                      marker: { color: CHART_COLORS.orange },
                      hovertemplate:
                        "Date: %{x}<br>Pending: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    barmode: "group",
                    yaxis: countAxis("QC checks"),
                    xaxis: categoryAxis(),
                    legend: { orientation: "h" }
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "360px" }}
                />
              ) : (
                <EmptyState message="No QC trend data for this period." />
              )}
            </ChartCard>

            <ChartCard
              title="QC Result Breakdown"
              description="Pass, fail, and pending quality checks."
            >
              {hasAnyPositive(qcResultBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      labels: qcResultBreakdown.map(
                        (item) => item.overall_result || "Unknown"
                      ),
                      values: qcResultBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "pie",
                      hole: 0.58,
                      marker: {
                        colors: qcResultBreakdown.map((item) => {
                          const result = String(item.overall_result || "").toLowerCase();

                          if (result === "pass") return CHART_COLORS.green;
                          if (result === "fail") return CHART_COLORS.red;
                          if (result === "pending") return CHART_COLORS.orange;

                          return CHART_COLORS.grey;
                        })
                      },
                      textinfo: "label+percent",
                      hovertemplate:
                        "%{label}<br>Checks: %{value}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    showlegend: true
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "330px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Release Trend"
              description="Devices collected or dispatched in the last 30 days."
            >
              {hasAnyPositive(releaseTrend, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: releaseTrend.map((item) => item.release_day),
                      y: releaseTrend.map((item) => toNumber(item.total)),
                      type: "bar",
                      marker: { color: CHART_COLORS.green },
                      hovertemplate:
                        "Date: %{x}<br>Released devices: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Released devices"),
                    xaxis: categoryAxis()
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "330px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Customer Notification Methods"
              description="Communication methods used in the last 30 days."
            >
              {hasAnyPositive(notificationMethodBreakdown, ["total"]) ? (
                <Plot
                  data={[
                    {
                      x: notificationMethodBreakdown.map(
                        (item) => item.notification_method_name
                      ),
                      y: notificationMethodBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      type: "bar",
                      marker: { color: CHART_COLORS.orange },
                      text: notificationMethodBreakdown.map((item) =>
                        toNumber(item.total)
                      ),
                      textposition: "auto",
                      hovertemplate:
                        "Method: %{x}<br>Notifications: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    yaxis: countAxis("Notifications"),
                    xaxis: categoryAxis({ tickangle: -15 })
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "330px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>

            <ChartCard
              title="Completed Repair Actions"
              description="Repair actions completed in the last 30 days."
            >
              {hasAnyPositive(completedByTechnician, ["completed_actions"]) ? (
                <Plot
                  data={[
                    {
                      x: completedByTechnician.map(
                        (item) => item.technician_name
                      ),
                      y: completedByTechnician.map((item) =>
                        toNumber(item.completed_actions)
                      ),
                      type: "bar",
                      marker: { color: CHART_COLORS.darkGreen },
                      text: completedByTechnician.map((item) =>
                        toNumber(item.completed_actions)
                      ),
                      textposition: "auto",
                      hovertemplate:
                        "Technician: %{x}<br>Completed actions: %{y}<extra></extra>"
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: categoryAxis({ tickangle: -25 }),
                    yaxis: countAxis("Completed actions")
                  }}
                  config={plotConfig}
                  useResizeHandler
                  style={{ width: "100%", height: "340px" }}
                />
              ) : (
                <EmptyState />
              )}
            </ChartCard>
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">QC Accountability</p>
                <h2>QC Checks by User</h2>
              </div>
              <span>Last 30 days</span>
            </div>

            <DataTable
              rows={qcByTechnician}
              emptyMessage="No QC checks found."
              columns={[
                { key: "qc_user", label: "QC User" },
                { key: "total_checks", label: "Total Checks" },
                { key: "passed", label: "Passed" },
                { key: "failed", label: "Failed" }
              ]}
            />
          </section>

          <section className="dashboard-table-section">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-eyebrow">Dispatch Watch</p>
                <h2>Ready for Collection</h2>
              </div>
              <span>{readyForCollectionCases.length} device(s)</span>
            </div>

            <DataTable
              rows={readyForCollectionCases}
              emptyMessage="No devices waiting for collection."
              columns={[
                { key: "case_number", label: "Case No." },
                { key: "customer_name", label: "Customer" },
                { key: "phone", label: "Phone" },
                {
                  key: "device",
                  label: "Device",
                  render: (row) =>
                    `${row.product_type_name || "Device"} · ${
                      row.model_name || "Unknown model"
                    }`
                },
                { key: "serial_number", label: "Serial No." },
                { key: "location_name", label: "Location" },
                {
                  key: "days_ready",
                  label: "Days Ready",
                  render: (row) => `${row.days_ready || 0} days`
                }
              ]}
            />
          </section>
        </>
      )}
    </main>
  );
}