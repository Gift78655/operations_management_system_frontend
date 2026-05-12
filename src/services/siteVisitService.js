import api from "./api";

const SITE_VISIT_SAVE_TIMEOUT = 60000;
const SITE_VISIT_REPORT_TIMEOUT = 120000;

export async function getSiteVisitLookups() {
  const response = await api.get("/site-visits/lookups");
  return response.data.data;
}

export async function searchSiteVisits(query) {
  const response = await api.get("/site-visits/search", {
    params: {
      q: query
    }
  });

  return response.data.data;
}

export async function getRecentSiteVisits() {
  const response = await api.get("/site-visits/recent");
  return response.data.data;
}

export async function getSiteVisitDetails(visitId) {
  const response = await api.get(`/site-visits/${visitId}`);
  return response.data.data;
}

export async function createSiteVisit(payload) {
  const response = await api.post("/site-visits", payload, {
    timeout: SITE_VISIT_SAVE_TIMEOUT
  });

  return response.data;
}

export async function updateSiteVisit(visitId, payload) {
  const response = await api.put(`/site-visits/${visitId}`, payload, {
    timeout: SITE_VISIT_SAVE_TIMEOUT
  });

  return response.data;
}

export async function addSiteVisitStaff(visitId, payload) {
  const response = await api.post(`/site-visits/${visitId}/staff`, payload);
  return response.data;
}

export async function deleteSiteVisitStaff(visitId, visitStaffId) {
  const response = await api.delete(
    `/site-visits/${visitId}/staff/${visitStaffId}`
  );

  return response.data;
}

export async function addSiteVisitEquipment(visitId, payload) {
  const response = await api.post(`/site-visits/${visitId}/equipment`, payload);
  return response.data;
}

export async function deleteSiteVisitEquipment(visitId, visitEquipmentId) {
  const response = await api.delete(
    `/site-visits/${visitId}/equipment/${visitEquipmentId}`
  );

  return response.data;
}

export async function addSiteVisitAttachment(visitId, payload) {
  const response = await api.post(`/site-visits/${visitId}/attachments`, payload);
  return response.data;
}

export async function sendSiteVisitReport(visitId, payload) {
  const response = await api.post(`/site-visits/${visitId}/send-report`, payload, {
    timeout: SITE_VISIT_REPORT_TIMEOUT
  });

  return response.data;
}