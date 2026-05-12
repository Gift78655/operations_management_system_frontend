import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json"
  }
});

export async function checkBackendHealth() {
  const response = await api.get("/health", {
    timeout: 10000
  });

  return response.data;
}

export default api;