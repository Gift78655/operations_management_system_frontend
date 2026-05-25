import { NavLink } from "react-router-dom";

/*
  Navigation order:
  1. Most-used daily pages first
  2. Core workshop workflow next
  3. Customer / field-service work next
  4. System configuration lower down because it is used less often
*/

const navSections = [
  {
    title: "Daily Control",
    items: [
      {
        label: "Home",
        path: "/",
        icon: "⌂",
        helper: "Operations landing"
      },
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: "▣",
        helper: "Management analytics"
      },
      {
        label: "Cases List",
        path: "/cases",
        icon: "≡",
        helper: "Track all cases"
      }
    ]
  },
  {
    title: "Workshop Flow",
    items: [
      {
        label: "Intake / New Case",
        path: "/intake",
        icon: "+",
        helper: "Record received devices"
      },
      {
        label: "Repair Update",
        path: "/repair",
        icon: "🔧",
        helper: "Technician work"
      },
      {
        label: "Parts Used",
        path: "/parts",
        icon: "◇",
        helper: "Parts audit trail"
      },
      {
        label: "QC Checks",
        path: "/qc",
        icon: "✓",
        helper: "Testing and approval"
      }
    ]
  },
  {
    title: "Customer & Field Work",
    items: [
      {
        label: "Notifications",
        path: "/notifications",
        icon: "✉",
        helper: "Customer updates"
      },
      {
        label: "Dispatch / Collection",
        path: "/dispatch",
        icon: "↗",
        helper: "Release devices"
      },
      {
        label: "Site Visits",
        path: "/site-visits",
        icon: "⌖",
        helper: "Field service records"
      }
    ]
  },
  {
    title: "System",
    items: [
      {
        label: "Setup",
        path: "/setup",
        icon: "⚙",
        helper: "Master data"
      }
    ]
  }
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <aside
      className={`sidebar ${isOpen ? "open" : ""}`}
      aria-label="Application navigation"
    >
      <div className="sidebar-mobile-top">
        <span>Navigation</span>

        <button
          type="button"
          className="sidebar-close-button"
          onClick={onClose}
          aria-label="Close navigation menu"
        >
          ×
        </button>
      </div>

      <div className="sidebar-header">
        <div
          className="brand-logo-frame brand-logo-text-frame"
          aria-label="Lumina Solar Works"
          role="img"
        >
          <span className="brand-logo-monogram">LS</span>
        </div>

        <div className="brand-copy">
          <p className="brand-title">Lumina Solar Works</p>
          <p className="brand-subtitle">After-Sales Operations</p>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {navSections.map((section) => (
          <div className="sidebar-nav-section" key={section.title}>
            <p className="sidebar-section-title">{section.title}</p>

            {section.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <span className="sidebar-icon" aria-hidden="true">
                  {item.icon}
                </span>

                <span className="sidebar-text">
                  <span className="sidebar-label">{item.label}</span>
                  <span className="sidebar-helper">{item.helper}</span>
                </span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="footer-dot" />
        <span>Internal workshop system</span>
      </div>
    </aside>
  );
}