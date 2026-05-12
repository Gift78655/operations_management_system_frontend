import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import Home from "./pages/Home";
import IntakeNewCase from "./pages/IntakeNewCase";
import SetupMasterData from "./pages/SetupMasterData";
import CasesList from "./pages/CasesList";
import CaseDetails from "./pages/CaseDetails";
import RepairUpdate from "./pages/RepairUpdate";
import PartsUsed from "./pages/PartsUsed";
import QCChecks from "./pages/QCChecks";
import Notifications from "./pages/Notifications";
import DispatchCollection from "./pages/DispatchCollection";
import Dashboard from "./pages/Dashboard";
import SiteVisits from "./pages/SiteVisits";
import PlaceholderPage from "./pages/PlaceholderPage";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<Home />} />

          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/setup" element={<SetupMasterData />} />
          <Route path="/intake" element={<IntakeNewCase />} />
          <Route path="/cases" element={<CasesList />} />
          <Route path="/case-details/:caseId" element={<CaseDetails />} />
          <Route path="/repair" element={<RepairUpdate />} />
          <Route path="/parts" element={<PartsUsed />} />
          <Route path="/qc" element={<QCChecks />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/dispatch" element={<DispatchCollection />} />
          <Route path="/site-visits" element={<SiteVisits />} />
          <Route path="/site-visits/:visitId" element={<SiteVisits />} />

          <Route
            path="/case-details"
            element={
              <PlaceholderPage
                title="Case Details"
                stage="Single Case View"
                description="Use the Cases List page to open a specific case."
                nextFocus="Select a case from the Cases List to view its full details."
              />
            }
          />

          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}