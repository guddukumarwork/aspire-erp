"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { getCompanyLocationLabel } from "@/constants/company-location";
import {
  USER_MASTER_OPTIONS,
  USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE,
  type UserMasterOptionKind,
} from "@/constants/user-master-options";
import { getUserMasterOptions } from "@/lib/utils/user-master-options";
import type { ManagedUser } from "@/models/users";

type UserListItem = Pick<ManagedUser, "_id" | "name" | "employeeId" | "email" | "department" | "designation" | "location" | "assignedLocations">;
type UserListResponse = { users?: UserListItem[]; error?: string };
type UserActionResponse = { error?: string };
type UserLoadResult = { users: UserListItem[]; error: "" } | { users: null; error: string };
type OfficeLocationsResponse = { locations?: string[]; error?: string };

function subscribeToUserMasterOptions(kind: UserMasterOptionKind, onChange: () => void) {
  const eventName = USER_MASTER_OPTIONS[kind].eventName;
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
}

function getUserMasterOptionsSnapshot(kind: UserMasterOptionKind) {
  try {
    return getUserMasterOptions(kind);
  } catch {
    return USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE;
  }
}

function getServerMasterOptionsSnapshot() {
  return null;
}

function parseUserMasterOptions(snapshot: string | null) {
  if (snapshot === null) return { options: [] as string[], error: "" };
  if (snapshot === USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE) {
    return { options: [] as string[], error: "Shared user options could not be loaded. Contact a Super Admin." };
  }
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed) || !parsed.every((option) => typeof option === "string" && option.trim().length > 0)) {
      throw new Error("Invalid user master options");
    }
    return { options: parsed as string[], error: "" };
  } catch {
    return { options: [] as string[], error: "A user master list has an invalid format. Update it from the related Master page." };
  }
}

export default function AddUserForm() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [usersError, setUsersError] = useState("");
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [officeLocations, setOfficeLocations] = useState<string[]>([]);
  const [officeLocationsError, setOfficeLocationsError] = useState("");
  const [isLoadingOfficeLocations, setIsLoadingOfficeLocations] = useState(true);
  const departmentOptions = parseUserMasterOptions(useSyncExternalStore(
    (onChange) => subscribeToUserMasterOptions("department", onChange),
    () => getUserMasterOptionsSnapshot("department"),
    getServerMasterOptionsSnapshot,
  ));
  const designationOptions = parseUserMasterOptions(useSyncExternalStore(
    (onChange) => subscribeToUserMasterOptions("designation", onChange),
    () => getUserMasterOptionsSnapshot("designation"),
    getServerMasterOptionsSnapshot,
  ));
  const masterOptionsError = departmentOptions.error || designationOptions.error;
  const assignmentLocations = useMemo(() => {
    const unavailableAssignments = (editingUser?.assignedLocations ?? []).filter((assigned) =>
      !officeLocations.some((available) => available.toLocaleLowerCase() === assigned.toLocaleLowerCase()),
    );
    return [...officeLocations, ...unavailableAssignments];
  }, [editingUser, officeLocations]);
  const visibleUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) => [
      user.name,
      user.employeeId,
      user.email,
      user.department,
      user.designation,
      user.assignedLocations.join(" "),
    ].some((value) => value.toLocaleLowerCase().includes(query)));
  }, [search, users]);

  const requestUsers = useCallback(async (): Promise<UserLoadResult> => {
    const response = await fetch("/api/users", { credentials: "same-origin", cache: "no-store" });
    const result = await response.json() as UserListResponse;
    if (!response.ok) {
      return { users: null, error: result.error || "Could not load users. Please try again." };
    }
    if (!Array.isArray(result.users)) throw new Error("Invalid user list response");
    return { users: result.users, error: "" };
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const result = await requestUsers();
      setUsersError(result.error);
      if (result.users) setUsers(result.users);
    } catch {
      setUsersError("Could not reach the user service. Check your connection and try again.");
    }
  }, [requestUsers]);

  useEffect(() => {
    let cancelled = false;
    requestUsers().then((result) => {
      if (cancelled) return;
      setUsersError(result.error);
      if (result.users) setUsers(result.users);
    }).catch(() => {
      if (!cancelled) setUsersError("Could not reach the user service. Check your connection and try again.");
    }).finally(() => {
      if (!cancelled) setIsLoadingUsers(false);
    });
    return () => { cancelled = true; };
  }, [requestUsers]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/locations", { credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      const result = await response.json() as OfficeLocationsResponse;
      if (!response.ok) throw new Error(result.error || "Office locations could not be loaded.");
      if (!Array.isArray(result.locations) || !result.locations.every((location) => typeof location === "string")) {
        throw new Error("The office location response was invalid.");
      }
      if (!cancelled) setOfficeLocations(result.locations);
    }).catch((caught: unknown) => {
      if (!cancelled) {
        setOfficeLocationsError(caught instanceof Error ? caught.message : "Office locations could not be loaded.");
      }
    }).finally(() => {
      if (!cancelled) setIsLoadingOfficeLocations(false);
    });
    return () => { cancelled = true; };
  }, []);

  function openAddUser() {
    setError("");
    setNotice("");
    setEditingUser(null);
    setShowPassword(false);
    setIsFormOpen(true);
  }

  function openEditUser(user: UserListItem) {
    setError("");
    setNotice("");
    setEditingUser(user);
    setShowPassword(false);
    setIsFormOpen(true);
  }

  const closeForm = useCallback(() => {
    setError("");
    setEditingUser(null);
    setShowPassword(false);
    setIsFormOpen(false);
  }, []);

  useEffect(() => {
    if (!isFormOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeForm();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeForm, isFormOpen]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const isEditing = editingUser !== null;
    const assignedLocations = formData.getAll("assignedLocations").filter((value): value is string => typeof value === "string");
    if (assignedLocations.length === 0) {
      setError("Select at least one assigned location.");
      setIsSubmitting(false);
      return;
    }
    try {
      const response = await fetch(isEditing ? `/api/users/${encodeURIComponent(editingUser._id)}` : "/api/users", {
        method: isEditing ? "PUT" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          employeeId: formData.get("employeeId"),
          email: formData.get("email"),
          department: formData.get("department"),
          designation: formData.get("designation"),
          assignedLocations,
          password: formData.get("password"),
        }),
      });
      const result = await response.json() as UserActionResponse;
      if (!response.ok) {
        setError(result.error || (isEditing ? "Could not update the user. Please try again." : "Could not add the user. Please try again."));
        return;
      }
      setIsFormOpen(false);
      setEditingUser(null);
      setShowPassword(false);
      setNotice(isEditing ? "User details updated successfully." : "User added successfully.");
      await loadUsers();
    } catch {
      setError("Could not reach the user service. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteUser(user: UserListItem) {
    if (!window.confirm(`Delete ${user.name} (${user.employeeId})? This action cannot be undone.`)) return;
    setUsersError("");
    setNotice("");
    setDeletingUserId(user._id);
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(user._id)}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json() as UserActionResponse;
      if (!response.ok) {
        setUsersError(result.error || "Could not delete the user. Please try again.");
        return;
      }
      setNotice(`${user.name} was deleted.`);
      await loadUsers();
    } catch {
      setUsersError("Could not reach the user service. Check your connection and try again.");
    } finally {
      setDeletingUserId(null);
    }
  }

  return (
    <main className="user-entry-page">
      {notice && <p className="user-management-notice" role="status">{notice}</p>}
      {isFormOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <section className="entry-modal user-entry-modal" role="dialog" aria-modal="true" aria-labelledby="user-entry-form-title">
            <div className="user-entry-editor-heading">
              <div>
                <span className="eyebrow">USER MANAGEMENT</span>
                <h2 id="user-entry-form-title">{editingUser ? "Edit user" : "Add user"}</h2>
              </div>
              <button type="button" className="modal-close" onClick={closeForm} aria-label="Close dialog">×</button>
            </div>
            <form className="user-entry-form" onSubmit={handleSubmit} key={editingUser?._id ?? "new-user"}>
              <label className="user-entry-field">
                <span>Full name <b>*</b></span>
                <input name="name" type="text" autoComplete="name" defaultValue={editingUser?.name ?? ""} maxLength={120} required autoFocus />
              </label>
              <label className="user-entry-field">
                <span>Employee ID <b>*</b></span>
                <input name="employeeId" type="text" defaultValue={editingUser?.employeeId ?? ""} maxLength={32} required />
              </label>
              <label className="user-entry-field">
                <span>Work email <b>*</b></span>
                <input name="email" type="email" autoComplete="email" defaultValue={editingUser?.email ?? ""} maxLength={254} required />
              </label>
              <label className="user-entry-field">
                <span>Department <b>*</b></span>
                <select name="department" defaultValue={editingUser?.department ?? ""} required disabled={!editingUser && (departmentOptions.options.length === 0 || Boolean(departmentOptions.error))}>
                  <option value="" disabled>{departmentOptions.options.length ? "Select department" : "Add a department in Master"}</option>
                  {editingUser?.department && !departmentOptions.options.includes(editingUser.department) && <option value={editingUser.department}>{editingUser.department}</option>}
                  {departmentOptions.options.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </select>
              </label>
              <label className="user-entry-field">
                <span>Designation <b>*</b></span>
                <select name="designation" defaultValue={editingUser?.designation ?? ""} required disabled={!editingUser && (designationOptions.options.length === 0 || Boolean(designationOptions.error))}>
                  <option value="" disabled>{designationOptions.options.length ? "Select designation" : "Add a designation in Master"}</option>
                  {editingUser?.designation && !designationOptions.options.includes(editingUser.designation) && <option value={editingUser.designation}>{editingUser.designation}</option>}
                  {designationOptions.options.map((designation) => (
                    <option key={designation} value={designation}>{designation}</option>
                  ))}
                </select>
              </label>
               <label className="user-entry-field user-password-field">
                <span>{editingUser ? "Password (leave blank to keep current)" : <>Temporary password <b>*</b></>}</span>
                <span className="user-password-control">
                  <input name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={1024} required={!editingUser} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                    {showPassword
                      ? <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 5.2A10.7 10.7 0 0 1 12 5c5.8 0 9.5 7 9.5 7a16 16 0 0 1-3.1 3.8M6.2 6.3C3.9 8 2.5 12 2.5 12s3.7 7 9.5 7a9.7 9.7 0 0 0 3-.5" /></svg>
                      : <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2.5 12S6.2 5 12 5s9.5 7 9.5 7-3.7 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="2.5" /></svg>}
                  </button>
                </span>
              </label>
              <fieldset className="user-entry-field user-location-assignments">
                <legend>Assigned locations <b>*</b></legend>
                <div>
                  {assignmentLocations.map((location) => (
                    <label key={location}>
                      <input
                        name="assignedLocations"
                        type="checkbox"
                        value={location}
                        defaultChecked={editingUser?.assignedLocations.some((assigned) =>
                          assigned.toLocaleLowerCase() === location.toLocaleLowerCase(),
                        ) ?? false}
                      />
                      <span>{getCompanyLocationLabel(location)}{officeLocations.some((available) =>
                        available.toLocaleLowerCase() === location.toLocaleLowerCase(),
                      ) ? "" : " (not configured)"}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
             
              <div className="user-entry-feedback" aria-live="polite">
                {error && <p className="user-entry-error" role="alert">{error}</p>}
                {masterOptionsError && <p className="user-entry-error" role="alert">{masterOptionsError}</p>}
                {isLoadingOfficeLocations && <p role="status">Loading office locations…</p>}
                {officeLocationsError && <p className="user-entry-error" role="alert">{officeLocationsError}</p>}
                {!isLoadingOfficeLocations && !officeLocationsError && officeLocations.length === 0 && (
                  <p className="user-entry-error" role="alert">Add an office location in Master before assigning users.</p>
                )}
              </div>
              <div className="user-entry-actions">
                <button type="button" className="user-directory-cancel" onClick={closeForm}>Cancel</button>
                <button type="submit" disabled={isSubmitting || isLoadingOfficeLocations || officeLocations.length === 0 || Boolean(officeLocationsError) || (!editingUser && Boolean(masterOptionsError))}>
                  {isSubmitting ? (editingUser ? "Saving…" : "Adding…") : (editingUser ? "Save changes" : "Add User")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      <section className="user-directory user-directory-panel" aria-label="User list">
        <div className="user-directory-heading">
          <h2>User list</h2>
          <div className="user-directory-heading-actions">
            <span>{users.length} {users.length === 1 ? "user" : "users"}</span>
            {!isFormOpen && <button className="user-directory-add" type="button" onClick={openAddUser}><span>＋</span>Add User</button>}
          </div>
        </div>
        <div className="user-directory-toolbar">
          <label className="user-directory-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search users..." aria-label="Search users" />
          </label>
          <span>{visibleUsers.length} shown</span>
        </div>
        {usersError && <p className="user-entry-error user-directory-error" role="alert">{usersError}</p>}
        {isLoadingUsers ? (
          <p className="user-directory-empty" role="status">Loading users…</p>
        ) : visibleUsers.length === 0 ? (
          <p className="user-directory-empty">{users.length === 0 ? "No users have been added yet." : "No users match your search."}</p>
        ) : (
          <div className="user-directory-table-wrap">
            <table className="user-directory-table">
              <thead>
                <tr><th>User</th><th>Employee ID</th><th>Department</th><th>Designation</th><th>Assigned locations</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => (
                  <tr key={user._id}>
                    <td><strong>{user.name}</strong><small>{user.email}</small></td>
                    <td>{user.employeeId}</td>
                    <td>{user.department}</td>
                    <td>{user.designation}</td>
                    <td>{user.assignedLocations.map(getCompanyLocationLabel).join(", ")}</td>
                    <td>
                      <div className="user-directory-actions">
                        <button type="button" onClick={() => openEditUser(user)} disabled={deletingUserId !== null}>Edit</button>
                        <button type="button" onClick={() => { void deleteUser(user); }} disabled={deletingUserId !== null} aria-label={`Delete ${user.name}`}>{deletingUserId === user._id ? "Deleting…" : "Delete"}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
