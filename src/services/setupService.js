import api from "./api";

export async function getMasterData() {
  const response = await api.get("/lookups/master-data");
  return response.data.data;
}

export async function createStaffMember(payload) {
  const response = await api.post("/lookups/users", payload);
  return response.data;
}

export async function updateStaffMember(userId, payload) {
  const response = await api.put(`/lookups/users/${userId}`, payload);
  return response.data;
}

export async function updateStaffStatus(userId, isActive) {
  const response = await api.patch(`/lookups/users/${userId}/status`, {
    is_active: isActive
  });

  return response.data;
}

export async function createProductType(payload) {
  const response = await api.post("/lookups/product-types", payload);
  return response.data;
}

export async function updateProductType(productTypeId, payload) {
  const response = await api.put(
    `/lookups/product-types/${productTypeId}`,
    payload
  );

  return response.data;
}

export async function createWarrantyStatus(payload) {
  const response = await api.post("/lookups/warranty-statuses", payload);
  return response.data;
}

export async function updateWarrantyStatus(warrantyStatusId, payload) {
  const response = await api.put(
    `/lookups/warranty-statuses/${warrantyStatusId}`,
    payload
  );

  return response.data;
}

export async function createDeviceModel(payload) {
  const response = await api.post("/lookups/device-models", payload);
  return response.data;
}

export async function updateDeviceModel(modelId, payload) {
  const response = await api.put(`/lookups/device-models/${modelId}`, payload);
  return response.data;
}

export async function updateDeviceModelStatus(modelId, isActive) {
  const response = await api.patch(`/lookups/device-models/${modelId}/status`, {
    is_active: isActive
  });

  return response.data;
}

export async function createPhysicalLocation(payload) {
  const response = await api.post("/lookups/physical-locations", payload);
  return response.data;
}

export async function updatePhysicalLocation(locationId, payload) {
  const response = await api.put(
    `/lookups/physical-locations/${locationId}`,
    payload
  );

  return response.data;
}

export async function updatePhysicalLocationStatus(locationId, isActive) {
  const response = await api.patch(
    `/lookups/physical-locations/${locationId}/status`,
    {
      is_active: isActive
    }
  );

  return response.data;
}