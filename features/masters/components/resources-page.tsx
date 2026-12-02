"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import { useErpPermission } from "@/components/layout/erp-data-provider";

const resourceStorageKey = "aspire-erp-resources";
const resourceStorageUnavailable = "__aspire_erp_resources_storage_unavailable__";
const resourceChangedEvent = "aspire-erp-resources-updated";
const defaultResources = ["Warehouse", "Supplier", "Project site"];

function subscribeToResources(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(resourceChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(resourceChangedEvent, onChange);
  };
}

function getResourcesSnapshot() {
  try {
    return getErpValue(resourceStorageKey);
  } catch {
    return resourceStorageUnavailable;
  }
}

function getServerResourcesSnapshot() {
  return null;
}

export default function ResourcesMasterPage() {
  const canAdd = useErpPermission("resources", "add");
  const canDelete = useErpPermission("resources", "delete");
  const snapshot = useSyncExternalStore(subscribeToResources, getResourcesSnapshot, getServerResourcesSnapshot);
  const [resourceName, setResourceName] = useState("");
  const [actionError, setActionError] = useState("");

  const loaded = useMemo(() => {
    if (snapshot === null) return { resources: defaultResources, error: "" };
    if (snapshot === resourceStorageUnavailable) {
      return { resources: [] as string[], error: "Location data is unavailable. Refresh the page and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
        throw new Error("Invalid resources");
      }
      return { resources: parsed as string[], error: "" };
    } catch {
      return { resources: [] as string[], error: "Saved resources have an invalid format. Contact a Super Admin." };
    }
  }, [snapshot]);

  async function persistResources(resources: string[]) {
    try {
      await setErpValue(resourceStorageKey, JSON.stringify(resources));
      setActionError("");
      window.dispatchEvent(new Event(resourceChangedEvent));
      return true;
    } catch {
      setActionError("Your resource could not be saved to this location. Check your connection and try again.");
      return false;
    }
  }

  async function addResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd) return;
    const name = resourceName.trim();
    if (!name) return;
    if (loaded.resources.some((resource) => resource.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setActionError("A resource with this name already exists.");
      return;
    }
    if (await persistResources([...loaded.resources, name].sort((left, right) => left.localeCompare(right)))) {
      setResourceName("");
    }
  }

  async function deleteResource(resource: string) {
    if (!canDelete) return;
    if (!window.confirm(`Remove ${resource} from the resource list?`)) return;
    await persistResources(loaded.resources.filter((item) => item !== resource));
  }

  const error = actionError || loaded.error;

  return (
    <main className="dashboard-shell">
      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Master</span><span>/</span><b>Add Resource</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content resources-content">
          <div className="resources-heading">
            <div><span className="eyebrow">MASTER DATA</span><h1>Add Resource</h1><p>Manage the resources available when recording incoming items.</p></div>
          </div>

          {error && <div className="storage-notice" role="alert">{error}</div>}

          <section className="panel resources-panel" aria-labelledby="resource-list-heading">
            <div className="resources-panel-heading">
              <div><h2 id="resource-list-heading">Resources</h2><p>Active resources appear in the Incoming from IR form.</p></div>
              <span className="resources-count">{loaded.resources.length} {loaded.resources.length === 1 ? "resource" : "resources"}</span>
            </div>
            {canAdd && <form className="resource-add-form" onSubmit={addResource}>
              <label className="form-field" htmlFor="resource-name"><span>Resource name <b>*</b></span><input id="resource-name" value={resourceName} onChange={(event) => setResourceName(event.target.value)} placeholder="e.g. Main warehouse" maxLength={80} required disabled={loaded.error !== ""} /></label>
              <button className="account-action income-action" type="submit" disabled={loaded.error !== ""}><span>＋</span>Add resource</button>
            </form>}
            {loaded.resources.length > 0 ? (
              <ul className="resource-list">
                {loaded.resources.map((resource) => (
                  <li className="resource-list-item" key={resource}>
                    <span className="resource-list-icon" aria-hidden="true">▦</span>
                    <span className="resource-list-name">{resource}</span>
                    <span className="resource-active-label"><i />Active</span>
                    {canDelete && <button type="button" className="resource-remove-button" onClick={() => deleteResource(resource)} disabled={loaded.error !== ""} aria-label={`Remove ${resource}`}>Remove</button>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="transactions-empty"><span className="empty-ledger-icon">▦</span><strong>No resources yet</strong><p>Add a resource to make it available in the incoming record form.</p></div>
            )}
            <div className="transactions-footer"><span>Resources are saved to this location</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}
