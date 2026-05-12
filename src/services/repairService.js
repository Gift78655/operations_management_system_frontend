import api from "./api";

export async function getRepairLookups() {
  const response = await api.get("/repairs/lookups");
  return response.data.data;
}

export async function searchRepairCases(query) {
  const response = await api.get("/repairs/search", {
    params: {
      query
    }
  });

  return response.data.data;
}

export async function getRepairCase(caseId) {
  const response = await api.get(`/repairs/case/${caseId}`);
  return response.data.data;
}

export async function createRepairAction(payload) {
  const response = await api.post("/repairs/actions", payload);
  return response.data;
}