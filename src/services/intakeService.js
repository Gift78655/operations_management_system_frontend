import api from "./api";

export async function searchCustomersForIntake(query) {
  const response = await api.get("/intake/customers/search", {
    params: {
      q: query
    }
  });

  return response.data.data;
}

export async function getCustomerForIntake(customerId) {
  const response = await api.get(`/intake/customers/${customerId}`);
  return response.data.data;
}

export async function getCustomerIntakeHistory(customerId) {
  const response = await api.get(`/intake/customers/${customerId}/history`);
  return response.data.data;
}

export async function checkSerialNumber(serialNumber) {
  const response = await api.get("/intake/serial-check", {
    params: {
      serialNumber
    }
  });

  return response.data.data;
}

export async function createIntakeCase(payload) {
  const response = await api.post("/intake/cases", payload);
  return response.data;
}