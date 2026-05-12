import api from "./api";

export async function getNotificationLookups() {
  const response = await api.get("/notifications/lookups");
  return response.data.data;
}

export async function searchNotificationCases(query) {
  const response = await api.get("/notifications/search", {
    params: {
      q: query
    }
  });

  return response.data.data;
}

export async function getNotificationCase(caseId) {
  const response = await api.get(`/notifications/case/${caseId}`);
  return response.data.data;
}

export async function createNotification(payload) {
  const response = await api.post("/notifications", payload);
  return response.data;
}