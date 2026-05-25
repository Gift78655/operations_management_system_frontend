import { Link } from "react-router-dom";

const workflowSteps = [
  {
    number: "01",
    title: "Setup",
    text: "Maintain staff, approved solar device models, warranty options, product types, and physical locations used across the system.",
    path: "/setup",
    action: "Manage setup"
  },
  {
    number: "02",
    title: "Intake",
    text: "Receive a solar inverter or battery, capture customer details, device details, serial number, fault, warranty, and storage location.",
    path: "/intake",
    action: "Create intake"
  },
  {
    number: "03",
    title: "Cases",
    text: "Search, filter, open, export, and track every workshop case from one operational list.",
    path: "/cases",
    action: "View cases"
  },
  {
    number: "04",
    title: "Repair",
    text: "Record diagnosis, work done, firmware changes, repair results, fault categories, and technician updates.",
    path: "/repair",
    action: "Record repair"
  },
  {
    number: "05",
    title: "Parts",
    text: "Record spare parts used on a case, update stock movement, and maintain the parts catalog.",
    path: "/parts",
    action: "Record parts"
  },
  {
    number: "06",
    title: "QC",
    text: "Capture final testing, inspection results, firmware verification, approval status, and QC notes.",
    path: "/qc",
    action: "Record QC"
  },
  {
    number: "07",
    title: "Updates",
    text: "Record customer calls, WhatsApp messages, SMS, email updates, notification outcomes, and customer responses.",
    path: "/notifications",
    action: "Record update"
  },
  {
    number: "08",
    title: "Release",
    text: "Record collection, courier dispatch, proof of collection, final status, and physical location movement.",
    path: "/dispatch",
    action: "Release device"
  }
];

const quickStats = [
  {
    label: "Backend",
    value: "Connected",
    detail: "Express API on port 5000"
  },
  {
    label: "Frontend",
    value: "Live",
    detail: "React + Vite on port 5173"
  },
  {
    label: "Database",
    value: "MySQL",
    detail: "solar_after_sales_db"
  }
];

export default function Home() {
  return (
    <div className="home-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="section-kicker">Operations Recording System</span>

          <h2>Track every solar device from intake to release.</h2>

          <p>
            This internal system helps the after-sales workshop record what
            happens to each Lumina Solar Works inverter or battery: intake,
            repair work, parts used, QC checks, customer updates, storage
            movement, and final collection or dispatch.
          </p>

          <div className="hero-actions">
            <Link to="/intake" className="btn btn-primary app-btn-primary">
              Create New Intake
            </Link>

            <Link to="/cases" className="btn btn-outline-secondary app-btn-secondary">
              Open Cases
            </Link>

            <Link to="/setup" className="btn btn-outline-secondary app-btn-secondary">
              Manage Setup
            </Link>
          </div>
        </div>

        <div className="hero-side-card">
          <p className="hero-side-label">Current build status</p>

          <h3>Core workflow is active</h3>

          <p>
            The app now supports the main workshop recording flow for Lumina
            Solar Works devices, from intake through repair, parts, QC, customer
            updates, and release.
          </p>

          <div className="stage-list">
            {quickStats.map((item) => (
              <div key={item.label}>
                <strong>{item.label}</strong>
                <span>
                  {item.value} · {item.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <span className="section-kicker">Workshop Flow</span>

          <h3>How each device journey is recorded</h3>

          <p>
            Each section represents a real action in the after-sales workshop,
            from receiving the device to releasing it back to the customer.
          </p>
        </div>

        <div className="workflow-grid">
          {workflowSteps.map((step) => (
            <article className="workflow-card" key={step.number}>
              <span className="workflow-number">{step.number}</span>

              <h4>{step.title}</h4>

              <p>{step.text}</p>

              <Link to={step.path} className="workflow-card-link">
                {step.action}
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}