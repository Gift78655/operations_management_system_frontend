import api from "./api";

const DISPATCH_SAVE_TIMEOUT = 120000;

export async function getDispatchLookups() {
  const response = await api.get("/dispatch/lookups");
  return response.data.data;
}

export async function searchDispatchCases(query) {
  const response = await api.get("/dispatch/search", {
    params: {
      q: query
    }
  });

  return response.data.data;
}

export async function getDispatchCase(caseId) {
  const response = await api.get(`/dispatch/case/${caseId}`);
  return response.data.data;
}

export async function updateCaseLocation(payload) {
  const response = await api.post("/dispatch/location", payload);
  return response.data;
}

export async function saveDispatchCollection(payload) {
  const response = await api.post("/dispatch", payload, {
    timeout: DISPATCH_SAVE_TIMEOUT
  });

  return response.data;
}