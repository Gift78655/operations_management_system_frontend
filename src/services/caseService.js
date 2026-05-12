import api from "./api";

export async function getCaseFilters() {
  const response = await api.get("/cases/filters");
  return response.data.data;
}

export async function getCases(params = {}) {
  const response = await api.get("/cases", {
    params
  });

  return response.data.data;
}

export async function getCaseDetails(caseId) {
  const response = await api.get(`/cases/${caseId}`);
  return response.data.data;
}