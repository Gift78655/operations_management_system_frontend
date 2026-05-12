import api from "./api";

export async function getPartsLookups() {
  const response = await api.get("/parts/lookups");
  return response.data.data;
}

export async function searchPartsCases(query) {
  const response = await api.get("/parts/search", {
    params: {
      query
    }
  });

  return response.data.data;
}

export async function getPartsCase(caseId) {
  const response = await api.get(`/parts/case/${caseId}`);
  return response.data.data;
}

export async function createPartCatalogItem(payload) {
  const response = await api.post("/parts/catalog", payload);
  return response.data;
}

export async function updatePartCatalogItem(partId, payload) {
  const response = await api.put(`/parts/catalog/${partId}`, payload);
  return response.data;
}

export async function updatePartCatalogStatus(partId, isActive) {
  const response = await api.patch(`/parts/catalog/${partId}/status`, {
    is_active: isActive
  });

  return response.data;
}

export async function recordPartUsed(payload) {
  const response = await api.post("/parts/used", payload);
  return response.data;
}