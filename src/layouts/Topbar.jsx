import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { checkBackendHealth } from "../services/api";

/*
  Page title structure:
  1. Most-used / daily navigation pages first
  2. Workflow pages next
  3. Customer / field service pages next
  4. Less frequently used setup/config pages lower down
  5. Dynamic/detail pages handled separately at the bottom
*/

const pageMeta = {
  "/": {
    eyebrow: "Operations Recording System",
    title: "Workshop Case Control"
  },

  "/dashboard": {
    eyebrow: "Management Dashboard",
    title: "Workshop Analytics"
  },

  "/cases": {
    eyebrow: "Case Tracking",
    title: "Cases List"
  },

  "/intake": {
    eyebrow: "Intake Recording",
    title: "New Case Capture"
  },

  "/repair": {
    eyebrow: "Technician Workflow",
    title: "Repair Update"
  },

  "/parts": {
    eyebrow: "Parts Audit",
    title: "Parts Used"
  },

  "/qc": {
    eyebrow: "Quality Control",
    title: "QC Checks"
  },

  "/notifications": {
    eyebrow: "Customer Communication",
    title: "Notifications"
  },

  "/dispatch": {
    eyebrow: "Device Release",
    title: "Dispatch / Collection"
  },

  "/site-visits": {
    eyebrow: "Field Service",
    title: "Site Visits"
  },

  "/setup": {
    eyebrow: "System Configuration",
    title: "Master Data Setup"
  }
};

const dynamicPageMeta = [
  {
    match: (pathname) => pathname.startsWith("/case-details"),
    meta: {
      eyebrow: "Case Record",
      title: "Case Details"
    }
  },
  {
    match: (pathname) => pathname.startsWith("/site-visits/"),
    meta: {
      eyebrow: "Field Service Record",
      title: "Site Visit Details"
    }
  }
];

const defaultPageMeta = {
  eyebrow: "Operations Recording System",
  title: "Workshop Case Control"
};

function getPageMeta(pathname) {
  const dynamicMatch = dynamicPageMeta.find((item) => item.match(pathname));

  if (dynamicMatch) {
    return dynamicMatch.meta;
  }

  return pageMeta[pathname] || defaultPageMeta;
}

function getTodayLabel() {
  return new Date().toLocaleDateString("en-ZA", {
    weekday: "short",
    day: "2-digit",
    month: "short"
  });
}

function getStatusLabel(status) {
  if (status === "online") return "Backend connected";
  if (status === "offline") return "Backend offline";
  return "Checking backend";
}

export default function Topbar({ onMenuClick }) {
  const location = useLocation();
  const [backendStatus, setBackendStatus] = useState("checking");

  const currentPage = useMemo(
    () => getPageMeta(location.pathname),
    [location.pathname]
  );

  const todayLabel = useMemo(() => getTodayLabel(), []);
  const statusLabel = getStatusLabel(backendStatus);

  useEffect(() => {
    let isMounted = true;

    async function testBackend() {
      try {
        await checkBackendHealth();

        if (isMounted) {
          setBackendStatus("online");
        }
      } catch (error) {
        if (isMounted) {
          setBackendStatus("offline");
        }
      }
    }

    testBackend();

    const intervalId = window.setInterval(testBackend, 60000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          ☰
        </button>

        <div className="topbar-title-wrap">
          <p className="topbar-eyebrow">{currentPage.eyebrow}</p>
          <h1 className="topbar-title">{currentPage.title}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="topbar-date-pill">{todayLabel}</div>

        <div
          className={`system-status ${backendStatus}`}
          aria-live="polite"
          title={statusLabel}
        >
          <span className="status-dot" />
          <span className="system-status-text">{statusLabel}</span>
        </div>

        <div className="user-pill">
          <span className="user-avatar">U</span>
          <span className="user-name">Workshop User</span>
        </div>
      </div>
    </header>
  );
}