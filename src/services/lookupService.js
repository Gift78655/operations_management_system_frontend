import api from "./api";

export async function getIntakeLookups() {
  const response = await api.get("/lookups/intake");
  return response.data.data;
}