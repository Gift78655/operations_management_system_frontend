import React, { useEffect, useMemo, useState } from "react";
import {
  createDeviceModel,
  createPhysicalLocation,
  createProductType,
  createStaffMember,
  createWarrantyStatus,
  getMasterData,
  updateDeviceModel,
  updateDeviceModelStatus,
  updatePhysicalLocation,
  updatePhysicalLocationStatus,
  updateProductType,
  updateStaffMember,
  updateStaffStatus,
  updateWarrantyStatus
} from "../services/setupService";

const DISPLAY_MODEL_SCOPE = "Approved solar device models";
const DISPLAY_DEVICE_SCOPE = "Approved solar devices";

const initialStaffForm = {
  full_name: "",
  email: "",
  phone: "",
  role_id: ""
};

const initialModelForm = {
  product_type_id: "",
  model_name: "",
  capacity_rating: "",
  description: ""
};

const initialLocationForm = {
  location_name: "",
  description: ""
};

const initialProductTypeForm = {
  product_type_name: "",
  description: ""
};

const initialWarrantyForm = {
  warranty_status_name: "",
  description: ""
};

function isActive(value) {
  return value === true || value === 1;
}

function textIncludes(value, search) {
  return String(value || "")
    .toLowerCase()
    .includes(String(search || "").toLowerCase());
}

function matchesStatus(value, filter) {
  if (filter === "all") return true;
  if (filter === "active") return isActive(value);
  if (filter === "inactive") return !isActive(value);
  return true;
}

export default function SetupMasterData() {
  const [activeSection, setActiveSection] = useState("staff");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [data, setData] = useState({
    felicityBrand: null,
    roles: [],
    users: [],
    productTypes: [],
    deviceModels: [],
    physicalLocations: [],
    warrantyStatuses: []
  });

  const [filters, setFilters] = useState({
    staffSearch: "",
    staffStatus: "all",
    modelSearch: "",
    modelStatus: "all",
    locationSearch: "",
    locationStatus: "all",
    referenceSearch: ""
  });

  const [editing, setEditing] = useState({
    staffId: null,
    modelId: null,
    locationId: null,
    productTypeId: null,
    warrantyStatusId: null
  });

  const [staffForm, setStaffForm] = useState(initialStaffForm);
  const [modelForm, setModelForm] = useState(initialModelForm);
  const [locationForm, setLocationForm] = useState(initialLocationForm);
  const [productTypeForm, setProductTypeForm] = useState(initialProductTypeForm);
  const [warrantyForm, setWarrantyForm] = useState(initialWarrantyForm);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const masterData = await getMasterData();
      setData(masterData);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not load setup data from the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const summary = useMemo(() => {
    const activeStaff = data.users.filter((user) => isActive(user.is_active));
    const activeTechnicians = data.users.filter(
      (user) => isActive(user.is_active) && user.role_name === "Technician"
    );
    const activeModels = data.deviceModels.filter((model) =>
      isActive(model.is_active)
    );
    const activeLocations = data.physicalLocations.filter((location) =>
      isActive(location.is_active)
    );

    return {
      activeStaff: activeStaff.length,
      activeTechnicians: activeTechnicians.length,
      activeModels: activeModels.length,
      activeLocations: activeLocations.length
    };
  }, [data]);

  const filteredUsers = useMemo(() => {
    return data.users.filter((user) => {
      const searchMatch =
        textIncludes(user.full_name, filters.staffSearch) ||
        textIncludes(user.email, filters.staffSearch) ||
        textIncludes(user.phone, filters.staffSearch) ||
        textIncludes(user.role_name, filters.staffSearch);

      return searchMatch && matchesStatus(user.is_active, filters.staffStatus);
    });
  }, [data.users, filters.staffSearch, filters.staffStatus]);

  const filteredModels = useMemo(() => {
    return data.deviceModels.filter((model) => {
      const searchMatch =
        textIncludes(model.model_name, filters.modelSearch) ||
        textIncludes(model.product_type_name, filters.modelSearch) ||
        textIncludes(model.capacity_rating, filters.modelSearch) ||
        textIncludes(model.description, filters.modelSearch);

      return searchMatch && matchesStatus(model.is_active, filters.modelStatus);
    });
  }, [data.deviceModels, filters.modelSearch, filters.modelStatus]);

  const filteredLocations = useMemo(() => {
    return data.physicalLocations.filter((location) => {
      const searchMatch =
        textIncludes(location.location_name, filters.locationSearch) ||
        textIncludes(location.description, filters.locationSearch);

      return (
        searchMatch && matchesStatus(location.is_active, filters.locationStatus)
      );
    });
  }, [data.physicalLocations, filters.locationSearch, filters.locationStatus]);

  const filteredProductTypes = useMemo(() => {
    return data.productTypes.filter(
      (type) =>
        textIncludes(type.product_type_name, filters.referenceSearch) ||
        textIncludes(type.description, filters.referenceSearch)
    );
  }, [data.productTypes, filters.referenceSearch]);

  const filteredWarrantyStatuses = useMemo(() => {
    return data.warrantyStatuses.filter(
      (status) =>
        textIncludes(status.warranty_status_name, filters.referenceSearch) ||
        textIncludes(status.description, filters.referenceSearch)
    );
  }, [data.warrantyStatuses, filters.referenceSearch]);

  function showSuccess(message) {
    setSuccess(message);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showError(err, fallbackMessage) {
    setError(err?.response?.data?.message || err?.message || fallbackMessage);
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateFilter(field, value) {
    setFilters((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  async function handleStaffSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      if (editing.staffId) {
        await updateStaffMember(editing.staffId, staffForm);
        showSuccess("Staff member updated successfully.");
      } else {
        await createStaffMember(staffForm);
        showSuccess("Staff member added successfully.");
      }

      setStaffForm(initialStaffForm);
      setEditing((prev) => ({ ...prev, staffId: null }));
      await loadData();
    } catch (err) {
      showError(err, "Could not save staff member.");
    } finally {
      setSaving(false);
    }
  }

  function startEditStaff(user) {
    setStaffForm({
      full_name: user.full_name || "",
      email: user.email || "",
      phone: user.phone || "",
      role_id: user.role_id || ""
    });

    setEditing((prev) => ({ ...prev, staffId: user.user_id }));
    setActiveSection("staff");
  }

  function cancelStaffEdit() {
    setStaffForm(initialStaffForm);
    setEditing((prev) => ({ ...prev, staffId: null }));
  }

  async function handleToggleStaff(user) {
    const nextActive = !isActive(user.is_active);

    const confirmed = window.confirm(
      nextActive
        ? `Activate ${user.full_name}? They will appear in workflow dropdowns again.`
        : `Deactivate ${user.full_name}? They will stop appearing in new workflow dropdowns, but old records will remain safe.`
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      await updateStaffStatus(user.user_id, nextActive);
      await loadData();

      showSuccess(
        nextActive
          ? "Staff member activated successfully."
          : "Staff member deactivated successfully."
      );
    } catch (err) {
      showError(err, "Could not update staff status.");
    } finally {
      setSaving(false);
    }
  }

  async function handleModelSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      if (editing.modelId) {
        await updateDeviceModel(editing.modelId, modelForm);
        showSuccess("Device model updated successfully.");
      } else {
        await createDeviceModel(modelForm);
        showSuccess("Device model added successfully.");
      }

      setModelForm(initialModelForm);
      setEditing((prev) => ({ ...prev, modelId: null }));
      await loadData();
    } catch (err) {
      showError(err, "Could not save device model.");
    } finally {
      setSaving(false);
    }
  }

  function startEditModel(model) {
    setModelForm({
      product_type_id: model.product_type_id || "",
      model_name: model.model_name || "",
      capacity_rating: model.capacity_rating || "",
      description: model.description || ""
    });

    setEditing((prev) => ({ ...prev, modelId: model.model_id }));
    setActiveSection("models");
  }

  function cancelModelEdit() {
    setModelForm(initialModelForm);
    setEditing((prev) => ({ ...prev, modelId: null }));
  }

  async function handleToggleModel(model) {
    const nextActive = !isActive(model.is_active);

    const confirmed = window.confirm(
      nextActive
        ? `Activate ${model.model_name}? It will appear in intake model dropdowns again.`
        : `Deactivate ${model.model_name}? It will be hidden from new intake forms, but old cases/devices will remain safe.`
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      await updateDeviceModelStatus(model.model_id, nextActive);
      await loadData();

      showSuccess(
        nextActive
          ? "Device model activated successfully."
          : "Device model deactivated successfully."
      );
    } catch (err) {
      showError(err, "Could not update device model.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLocationSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      if (editing.locationId) {
        await updatePhysicalLocation(editing.locationId, locationForm);
        showSuccess("Physical location updated successfully.");
      } else {
        await createPhysicalLocation(locationForm);
        showSuccess("Physical location added successfully.");
      }

      setLocationForm(initialLocationForm);
      setEditing((prev) => ({ ...prev, locationId: null }));
      await loadData();
    } catch (err) {
      showError(err, "Could not save physical location.");
    } finally {
      setSaving(false);
    }
  }

  function startEditLocation(location) {
    setLocationForm({
      location_name: location.location_name || "",
      description: location.description || ""
    });

    setEditing((prev) => ({ ...prev, locationId: location.location_id }));
    setActiveSection("locations");
  }

  function cancelLocationEdit() {
    setLocationForm(initialLocationForm);
    setEditing((prev) => ({ ...prev, locationId: null }));
  }

  async function handleToggleLocation(location) {
    const nextActive = !isActive(location.is_active);

    const confirmed = window.confirm(
      nextActive
        ? `Activate ${location.location_name}? It will appear in location dropdowns again.`
        : `Deactivate ${location.location_name}? It will be hidden from new location dropdowns, but old location history will remain safe.`
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      await updatePhysicalLocationStatus(location.location_id, nextActive);
      await loadData();

      showSuccess(
        nextActive
          ? "Physical location activated successfully."
          : "Physical location deactivated successfully."
      );
    } catch (err) {
      showError(err, "Could not update physical location.");
    } finally {
      setSaving(false);
    }
  }

  async function handleProductTypeSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      if (editing.productTypeId) {
        await updateProductType(editing.productTypeId, productTypeForm);
        showSuccess("Product type updated successfully.");
      } else {
        await createProductType(productTypeForm);
        showSuccess("Product type added successfully.");
      }

      setProductTypeForm(initialProductTypeForm);
      setEditing((prev) => ({ ...prev, productTypeId: null }));
      await loadData();
    } catch (err) {
      showError(err, "Could not save product type.");
    } finally {
      setSaving(false);
    }
  }

  function startEditProductType(type) {
    setProductTypeForm({
      product_type_name: type.product_type_name || "",
      description: type.description || ""
    });

    setEditing((prev) => ({
      ...prev,
      productTypeId: type.product_type_id
    }));
    setActiveSection("references");
  }

  function cancelProductTypeEdit() {
    setProductTypeForm(initialProductTypeForm);
    setEditing((prev) => ({ ...prev, productTypeId: null }));
  }

  async function handleWarrantySubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      if (editing.warrantyStatusId) {
        await updateWarrantyStatus(editing.warrantyStatusId, warrantyForm);
        showSuccess("Warranty status updated successfully.");
      } else {
        await createWarrantyStatus(warrantyForm);
        showSuccess("Warranty status added successfully.");
      }

      setWarrantyForm(initialWarrantyForm);
      setEditing((prev) => ({ ...prev, warrantyStatusId: null }));
      await loadData();
    } catch (err) {
      showError(err, "Could not save warranty status.");
    } finally {
      setSaving(false);
    }
  }

  function startEditWarrantyStatus(status) {
    setWarrantyForm({
      warranty_status_name: status.warranty_status_name || "",
      description: status.description || ""
    });

    setEditing((prev) => ({
      ...prev,
      warrantyStatusId: status.warranty_status_id
    }));
    setActiveSection("references");
  }

  function cancelWarrantyEdit() {
    setWarrantyForm(initialWarrantyForm);
    setEditing((prev) => ({ ...prev, warrantyStatusId: null }));
  }

  if (loading) {
    return (
      <div className="form-page">
        <div className="form-loading-card">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading setup data...
        </div>
      </div>
    );
  }

  return (
    <div className="form-page">
      <div className="form-page-header">
        <div>
          <span className="section-kicker">Setup / Master Data</span>
          <h2>System Setup</h2>
          <p>
            Maintain the options used by intake and workshop workflows. Device
            models are controlled here so the workshop can keep model selections
            clean, consistent, and easy to manage.
          </p>
        </div>

        <div className="form-header-badge">
          <span>Model Scope</span>
          <strong>{DISPLAY_DEVICE_SCOPE}</strong>
        </div>
      </div>

      {success && (
        <div className="alert alert-success app-alert">
          <strong>Success.</strong>
          <div>{success}</div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger app-alert">
          <strong>Something went wrong.</strong>
          <div>{error}</div>
        </div>
      )}

      <section className="setup-summary-grid">
        <article className="setup-summary-card">
          <span>Active Staff</span>
          <strong>{summary.activeStaff}</strong>
          <small>Available for workflow actions</small>
        </article>

        <article className="setup-summary-card">
          <span>Technicians</span>
          <strong>{summary.activeTechnicians}</strong>
          <small>Available for repair assignment</small>
        </article>

        <article className="setup-summary-card">
          <span>Device Models</span>
          <strong>{summary.activeModels}</strong>
          <small>Visible in intake model dropdowns</small>
        </article>

        <article className="setup-summary-card">
          <span>Locations</span>
          <strong>{summary.activeLocations}</strong>
          <small>Available for physical tracking</small>
        </article>
      </section>

      <div className="setup-tabs">
        <button
          type="button"
          className={activeSection === "staff" ? "active" : ""}
          onClick={() => setActiveSection("staff")}
        >
          Staff / Technicians
        </button>

        <button
          type="button"
          className={activeSection === "models" ? "active" : ""}
          onClick={() => setActiveSection("models")}
        >
          Device Models
        </button>

        <button
          type="button"
          className={activeSection === "locations" ? "active" : ""}
          onClick={() => setActiveSection("locations")}
        >
          Locations
        </button>

        <button
          type="button"
          className={activeSection === "references" ? "active" : ""}
          onClick={() => setActiveSection("references")}
        >
          Product Types / Warranty
        </button>
      </div>

      {activeSection === "staff" && (
        <section className="setup-grid">
          <form className="form-card" onSubmit={handleStaffSubmit}>
            <div className="form-card-header">
              <div>
                <h3>
                  {editing.staffId ? "Edit Staff Member" : "Add Staff Member"}
                </h3>
                <p>
                  Add or update reception users, technicians, QC staff, dispatch
                  staff, or managers.
                </p>
              </div>
              <span className="form-step">01</span>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Full Name *</label>
                <input
                  className="form-control"
                  value={staffForm.full_name}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, full_name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label>Role *</label>
                <select
                  className="form-select"
                  value={staffForm.role_id}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, role_id: e.target.value })
                  }
                  required
                >
                  <option value="">Select role</option>
                  {data.roles.map((role) => (
                    <option key={role.role_id} value={role.role_id}>
                      {role.role_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={staffForm.email}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, email: e.target.value })
                  }
                />
              </div>

              <div className="form-field">
                <label>Phone</label>
                <input
                  className="form-control"
                  value={staffForm.phone}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, phone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="form-actions compact">
              {editing.staffId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={cancelStaffEdit}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {editing.staffId ? "Save Staff Member" : "Add Staff Member"}
              </button>
            </div>
          </form>

          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Staff List</h3>
                <p>
                  Deactivate staff who leave. Old records will remain linked to
                  the original staff member.
                </p>
              </div>
              <span className="setup-count">{filteredUsers.length}</span>
            </div>

            <div className="setup-toolbar">
              <input
                className="form-control setup-search"
                value={filters.staffSearch}
                onChange={(e) => updateFilter("staffSearch", e.target.value)}
                placeholder="Search staff by name, role, email, or phone..."
              />

              <select
                className="form-select setup-filter"
                value={filters.staffStatus}
                onChange={(e) => updateFilter("staffStatus", e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </select>
            </div>

            <div className="table-responsive setup-table-wrap">
              <table className="table setup-table align-middle">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.user_id}>
                      <td>
                        <strong>{user.full_name}</strong>
                      </td>
                      <td>{user.role_name}</td>
                      <td>
                        <div>{user.email || "No email"}</div>
                        <small>{user.phone || "No phone"}</small>
                      </td>
                      <td>
                        <span
                          className={`status-pill ${
                            isActive(user.is_active) ? "active" : "inactive"
                          }`}
                        >
                          {isActive(user.is_active) ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => startEditStaff(user)}
                            disabled={saving}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleToggleStaff(user)}
                            disabled={saving}
                          >
                            {isActive(user.is_active)
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-muted">
                        No staff members match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </section>
      )}

      {activeSection === "models" && (
        <section className="setup-grid">
          <form className="form-card" onSubmit={handleModelSubmit}>
            <div className="form-card-header">
              <div>
                <h3>
                  {editing.modelId ? "Edit Device Model" : "Add Device Model"}
                </h3>
                <p>
                  Maintain the approved device models available during intake
                  and repair workflows.
                </p>
              </div>
              <span className="form-step">02</span>
            </div>

            <div className="locked-brand-box">
              <span>Model scope</span>
              <strong>{DISPLAY_MODEL_SCOPE}</strong>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Product Type *</label>
                <select
                  className="form-select"
                  value={modelForm.product_type_id}
                  onChange={(e) =>
                    setModelForm({
                      ...modelForm,
                      product_type_id: e.target.value
                    })
                  }
                  required
                >
                  <option value="">Select product type</option>
                  {data.productTypes.map((type) => (
                    <option
                      key={type.product_type_id}
                      value={type.product_type_id}
                    >
                      {type.product_type_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>Model Name *</label>
                <input
                  className="form-control"
                  value={modelForm.model_name}
                  onChange={(e) =>
                    setModelForm({ ...modelForm, model_name: e.target.value })
                  }
                  placeholder="e.g. IVPM5048"
                  required
                />
              </div>

              <div className="form-field form-field-wide">
                <label>Capacity / Rating</label>
                <input
                  className="form-control"
                  value={modelForm.capacity_rating}
                  onChange={(e) =>
                    setModelForm({
                      ...modelForm,
                      capacity_rating: e.target.value
                    })
                  }
                  placeholder="e.g. 5kW / 48V / 10.2kWh"
                />
              </div>

              <div className="form-field form-field-wide">
                <label>Description</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={modelForm.description}
                  onChange={(e) =>
                    setModelForm({
                      ...modelForm,
                      description: e.target.value
                    })
                  }
                />
              </div>
            </div>

            <div className="form-actions compact">
              {editing.modelId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={cancelModelEdit}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {editing.modelId ? "Save Model" : "Add Device Model"}
              </button>
            </div>
          </form>

          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Device Models</h3>
                <p>
                  Deactivate old models instead of deleting them so historical
                  repair records stay valid.
                </p>
              </div>
              <span className="setup-count">{filteredModels.length}</span>
            </div>

            <div className="setup-toolbar">
              <input
                className="form-control setup-search"
                value={filters.modelSearch}
                onChange={(e) => updateFilter("modelSearch", e.target.value)}
                placeholder="Search models by name, type, rating, or notes..."
              />

              <select
                className="form-select setup-filter"
                value={filters.modelStatus}
                onChange={(e) => updateFilter("modelStatus", e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </select>
            </div>

            <div className="table-responsive setup-table-wrap">
              <table className="table setup-table align-middle">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Type</th>
                    <th>Rating</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredModels.map((model) => (
                    <tr key={model.model_id}>
                      <td>
                        <strong>{model.model_name}</strong>
                        <div className="muted-small">Approved model</div>
                      </td>
                      <td>{model.product_type_name}</td>
                      <td>{model.capacity_rating || "—"}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            isActive(model.is_active) ? "active" : "inactive"
                          }`}
                        >
                          {isActive(model.is_active) ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => startEditModel(model)}
                            disabled={saving}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleToggleModel(model)}
                            disabled={saving}
                          >
                            {isActive(model.is_active)
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredModels.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-muted">
                        No device models match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </section>
      )}

      {activeSection === "locations" && (
        <section className="setup-grid">
          <form className="form-card" onSubmit={handleLocationSubmit}>
            <div className="form-card-header">
              <div>
                <h3>
                  {editing.locationId
                    ? "Edit Physical Location"
                    : "Add Physical Location"}
                </h3>
                <p>Add or update racks, shelves, benches, QC areas, and dispatch areas.</p>
              </div>
              <span className="form-step">03</span>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Location Name *</label>
                <input
                  className="form-control"
                  value={locationForm.location_name}
                  onChange={(e) =>
                    setLocationForm({
                      ...locationForm,
                      location_name: e.target.value
                    })
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label>Description</label>
                <input
                  className="form-control"
                  value={locationForm.description}
                  onChange={(e) =>
                    setLocationForm({
                      ...locationForm,
                      description: e.target.value
                    })
                  }
                />
              </div>
            </div>

            <div className="form-actions compact">
              {editing.locationId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={cancelLocationEdit}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {editing.locationId ? "Save Location" : "Add Location"}
              </button>
            </div>
          </form>

          <section className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Physical Locations</h3>
                <p>
                  Locations help prevent lost devices by showing where each unit
                  is stored.
                </p>
              </div>
              <span className="setup-count">{filteredLocations.length}</span>
            </div>

            <div className="setup-toolbar">
              <input
                className="form-control setup-search"
                value={filters.locationSearch}
                onChange={(e) =>
                  updateFilter("locationSearch", e.target.value)
                }
                placeholder="Search locations..."
              />

              <select
                className="form-select setup-filter"
                value={filters.locationStatus}
                onChange={(e) =>
                  updateFilter("locationStatus", e.target.value)
                }
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </select>
            </div>

            <div className="table-responsive setup-table-wrap">
              <table className="table setup-table align-middle">
                <thead>
                  <tr>
                    <th>Location</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLocations.map((location) => (
                    <tr key={location.location_id}>
                      <td>
                        <strong>{location.location_name}</strong>
                      </td>
                      <td>{location.description || "—"}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            isActive(location.is_active) ? "active" : "inactive"
                          }`}
                        >
                          {isActive(location.is_active) ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => startEditLocation(location)}
                            disabled={saving}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleToggleLocation(location)}
                            disabled={saving}
                          >
                            {isActive(location.is_active)
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredLocations.length === 0 && (
                    <tr>
                      <td colSpan="4" className="text-muted">
                        No locations match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </section>
      )}

      {activeSection === "references" && (
        <section className="setup-reference-grid two-columns">
          <form className="form-card" onSubmit={handleProductTypeSubmit}>
            <div className="form-card-header">
              <div>
                <h3>
                  {editing.productTypeId
                    ? "Edit Product Type"
                    : "Add Product Type"}
                </h3>
                <p>Maintain device categories such as inverter or battery.</p>
              </div>
            </div>

            <div className="form-field">
              <label>Product Type Name *</label>
              <input
                className="form-control"
                value={productTypeForm.product_type_name}
                onChange={(e) =>
                  setProductTypeForm({
                    ...productTypeForm,
                    product_type_name: e.target.value
                  })
                }
                required
              />
            </div>

            <div className="form-field mt-3">
              <label>Description</label>
              <textarea
                className="form-control"
                rows="2"
                value={productTypeForm.description}
                onChange={(e) =>
                  setProductTypeForm({
                    ...productTypeForm,
                    description: e.target.value
                  })
                }
              />
            </div>

            <div className="form-actions compact">
              {editing.productTypeId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={cancelProductTypeEdit}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {editing.productTypeId ? "Save Product Type" : "Add Product Type"}
              </button>
            </div>
          </form>

          <form className="form-card" onSubmit={handleWarrantySubmit}>
            <div className="form-card-header">
              <div>
                <h3>
                  {editing.warrantyStatusId
                    ? "Edit Warranty Status"
                    : "Add Warranty Status"}
                </h3>
                <p>Maintain warranty status options used during intake.</p>
              </div>
            </div>

            <div className="form-field">
              <label>Warranty Status Name *</label>
              <input
                className="form-control"
                value={warrantyForm.warranty_status_name}
                onChange={(e) =>
                  setWarrantyForm({
                    ...warrantyForm,
                    warranty_status_name: e.target.value
                  })
                }
                required
              />
            </div>

            <div className="form-field mt-3">
              <label>Description</label>
              <textarea
                className="form-control"
                rows="2"
                value={warrantyForm.description}
                onChange={(e) =>
                  setWarrantyForm({
                    ...warrantyForm,
                    description: e.target.value
                  })
                }
              />
            </div>

            <div className="form-actions compact">
              {editing.warrantyStatusId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary app-btn-secondary"
                  onClick={cancelWarrantyEdit}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary app-btn-primary"
                disabled={saving}
              >
                {editing.warrantyStatusId
                  ? "Save Warranty Status"
                  : "Add Warranty Status"}
              </button>
            </div>
          </form>

          <section className="form-card reference-list-card">
            <div className="form-card-header">
              <div>
                <h3>Reference Lists</h3>
                <p>Search and edit product types or warranty statuses.</p>
              </div>
            </div>

            <div className="setup-toolbar single">
              <input
                className="form-control setup-search"
                value={filters.referenceSearch}
                onChange={(e) =>
                  updateFilter("referenceSearch", e.target.value)
                }
                placeholder="Search product types or warranty statuses..."
              />
            </div>

            <h4 className="reference-heading">Product Types</h4>
            <div className="setup-chip-list editable">
              {filteredProductTypes.map((type) => (
                <button
                  type="button"
                  key={type.product_type_id}
                  className="setup-chip editable"
                  onClick={() => startEditProductType(type)}
                >
                  {type.product_type_name}
                </button>
              ))}

              {filteredProductTypes.length === 0 && (
                <span className="text-muted">No product types found.</span>
              )}
            </div>

            <h4 className="reference-heading">Warranty Statuses</h4>
            <div className="setup-chip-list editable">
              {filteredWarrantyStatuses.map((status) => (
                <button
                  type="button"
                  key={status.warranty_status_id}
                  className="setup-chip editable"
                  onClick={() => startEditWarrantyStatus(status)}
                >
                  {status.warranty_status_name}
                </button>
              ))}

              {filteredWarrantyStatuses.length === 0 && (
                <span className="text-muted">No warranty statuses found.</span>
              )}
            </div>
          </section>

          <div className="setup-note">
            <strong>Model note:</strong> Brand management is hidden because this
            app is configured around a controlled model scope. Product types and
            warranty statuses are still maintained because they are used
            throughout intake and case records.
          </div>
        </section>
      )}
    </div>
  );
}