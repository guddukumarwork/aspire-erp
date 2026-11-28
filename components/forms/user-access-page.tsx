"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import {
  createEmptyUserPermissions,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type PermissionAction,
  type PermissionModuleId,
  type UserPermissions,
} from "@/constants/module-permissions";
import type { ManagedUser } from "@/models/users";

type UserListResponse = { users?: ManagedUser[]; error?: string };
type ActionResponse = { error?: string };

type PermissionGroupId = "dashboard" | "master" | "inword" | "outword" | "mis";

const permissionGroups: { id: PermissionGroupId; label: string; moduleIds: PermissionModuleId[] }[] = [
  { id: "dashboard", label: "Dashboard", moduleIds: ["dashboard"] },
  {
    id: "master",
    label: "Master",
    moduleIds: [
      "departments",
      "designations",
      "office-locations",
      "resources",
      "customers",
      "master-items",
      "product-categories",
      "project-names",
      "parts",
      "asset-owners",
      "hardware-categories",
      "item-names",
      "inventory-categories",
      "warehouse-columns",
      "incoming-part-statuses",
    ],
  },
  { id: "inword", label: "Inword", moduleIds: ["incoming-from-ir", "incoming-material"] },
  {
    id: "outword",
    label: "Outword",
    moduleIds: ["outgoing-customer-hardware", "shipment-details", "delivery-details"],
  },
  { id: "mis", label: "MIS", moduleIds: ["accounts", "people"] },
];

export default function UserAccessPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<PermissionGroupId>(permissionGroups[0].id);
  const [permissions, setPermissions] = useState<UserPermissions>(createEmptyUserPermissions);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedUser = useMemo(
    () => users.find((user) => user._id === selectedUserId) ?? null,
    [selectedUserId, users],
  );
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      [user.name, user.email, user.employeeId, user.department, user.designation]
        .some((value) => value.toLocaleLowerCase().includes(query)),
    );
  }, [userSearch, users]);
  const selectedGroup = permissionGroups.find((group) => group.id === selectedGroupId) ?? permissionGroups[0];
  const selectedModules = PERMISSION_MODULES.filter((module) => selectedGroup.moduleIds.includes(module.id));

  useEffect(() => {
    let cancelled = false;
    fetch("/api/users", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as UserListResponse;
        if (!response.ok) throw new Error(result.error || "User access could not be loaded.");
        if (!Array.isArray(result.users)) throw new Error("The user list response was invalid.");
        if (!cancelled) setUsers(result.users);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "User access could not be loaded.");
      })
      .finally(() => {
      if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  function selectUser(user: ManagedUser) {
    setSelectedUserId(user._id);
    setPermissions(user.permissions ?? createEmptyUserPermissions());
    setError("");
    setNotice("");
  }

  function updatePermission(module: PermissionModuleId, action: PermissionAction, allowed: boolean) {
    setPermissions((current) => {
      const nextModule = { ...current[module], [action]: allowed };
      if (action === "view" && !allowed) {
        nextModule.add = false;
        nextModule.edit = false;
        nextModule.delete = false;
      } else if (action !== "view" && allowed) {
        nextModule.view = true;
      }
      return { ...current, [module]: nextModule };
    });
    setNotice("");
  }

  function handleGroupTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % permissionGroups.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + permissionGroups.length) % permissionGroups.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = permissionGroups.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextGroup = permissionGroups[nextIndex];
    setSelectedGroupId(nextGroup.id);
    document.getElementById(`user-access-main-tab-${nextGroup.id}`)?.focus();
  }

  async function savePermissions() {
    if (!selectedUser) return;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(selectedUser._id)}/permissions`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });
      const result = await response.json() as ActionResponse;
      if (!response.ok) throw new Error(result.error || "User access could not be saved.");
      setUsers((current) => current.map((user) => user._id === selectedUser._id
        ? { ...user, permissions }
        : user));
      setNotice(`Access rights saved for ${selectedUser.name}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "User access could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="user-access-page">
      <header className="user-entry-heading user-management-heading">
        <div>
          <h1>User Access</h1>
          <p>Choose which modules each user can view and which actions they can perform.</p>
        </div>
      </header>
      <div className="user-access-layout">
        <section className="user-access-list" aria-labelledby="user-access-list-title">
          <h2 id="user-access-list-title">Users</h2>
          <label className="user-access-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
            <input
              type="search"
              value={userSearch}
              onChange={(event) => setUserSearch(event.target.value)}
              placeholder="Search name, email or ID..."
              aria-label="Search users by name, email, employee ID, department, or designation"
            />
          </label>
          {isLoading ? (
            <p className="user-directory-empty" role="status">Loading users…</p>
          ) : users.length === 0 ? (
            <p className="user-directory-empty">No users have been added yet.</p>
          ) : filteredUsers.length === 0 ? (
            <p className="user-directory-empty">No users match this search.</p>
          ) : (
            <div className="user-access-user-list">
              {filteredUsers.map((user) => (
                <button
                  type="button"
                  key={user._id}
                  className={selectedUserId === user._id ? "selected" : ""}
                  onClick={() => selectUser(user)}
                  aria-pressed={selectedUserId === user._id}
                >
                  <span className="user-access-avatar" aria-hidden="true">
                    {user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                  </span>
                  <span><strong>{user.name}</strong><small>{user.email}</small></span>
                  <span className="user-access-chevron" aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="user-access-editor" aria-labelledby="user-access-editor-title">
          <div className="user-access-editor-heading">
            <div>
              <span className="eyebrow">MODULE PERMISSIONS</span>
              <h2 id="user-access-editor-title">{selectedUser?.name ?? "Select a user"}</h2>
              {selectedUser && <p>{selectedUser.email}</p>}
            </div>
            <button type="button" onClick={() => { void savePermissions(); }} disabled={!selectedUser || isSaving || isLoading}>
              {isSaving ? "Saving…" : "Save access"}
            </button>
          </div>
          {error && <p className="user-entry-error" role="alert">{error}</p>}
          {notice && <p className="user-management-notice" role="status">{notice}</p>}
          {!selectedUser ? (
            <p className="user-directory-empty">Select a user to configure module access.</p>
          ) : (
            <>
              <div className="user-access-main-tabs" role="tablist" aria-label="Main modules">
                {permissionGroups.map((group, index) => (
                  <button
                    type="button"
                    role="tab"
                    id={`user-access-main-tab-${group.id}`}
                    aria-controls={`user-access-main-panel-${group.id}`}
                    aria-selected={selectedGroupId === group.id}
                    tabIndex={selectedGroupId === group.id ? 0 : -1}
                    className={selectedGroupId === group.id ? "selected" : ""}
                    key={group.id}
                    onClick={() => setSelectedGroupId(group.id)}
                    onKeyDown={(event) => handleGroupTabKeyDown(event, index)}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
              <section
                className="user-access-main-panel"
                role="tabpanel"
                id={`user-access-main-panel-${selectedGroup.id}`}
                aria-labelledby={`user-access-main-tab-${selectedGroup.id}`}
                tabIndex={0}
              >
                <div className="user-access-main-heading">
                  <div>
                    <h3>{selectedGroup.label} submenu permissions</h3>
                    <p>Choose which actions this user can perform in each section.</p>
                  </div>
                  <span>{selectedModules.length} sections</span>
                </div>
                <div className="user-access-submodule-list">
                  {selectedModules.map((module) => (
                    <section className="user-access-submodule" key={module.id} aria-label={`${module.label} permissions`}>
                      <h4>{module.label}</h4>
                      <div className="user-access-submodule-actions">
                        {PERMISSION_ACTIONS.map((action) => (
                          <label className="user-access-submodule-action" key={action.id}>
                            <span>{action.label}</span>
                            <span className="user-access-toggle">
                              <input
                                type="checkbox"
                                checked={permissions[module.id][action.id]}
                                onChange={(event) => updatePermission(module.id, action.id, event.target.checked)}
                                aria-label={`${action.label} permission for ${module.label}`}
                              />
                              <span />
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
                <p className="user-access-view-note">View is required before Add, Edit, or Delete can be enabled.</p>
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
