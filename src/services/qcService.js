import api from "./api";

export async function getQcLookups() {
  const response = await api.get("/qc/lookups");
  return response.data.data;
}

export async function searchQcCases(query) {
  const response = await api.get("/qc/search", {
    params: {
      query
    }
  });

  return response.data.data;
}

export async function getQcCase(caseId) {
  const response = await api.get(`/qc/case/${caseId}`);
  return response.data.data;
}

export async function createQcCheck(payload) {
  const response = await api.post("/qc/checks", payload);
  return response.data;
}