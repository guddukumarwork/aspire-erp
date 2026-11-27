"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  hasUserPermission,
  type PermissionAction,
  type PermissionModuleId,
} from "@/constants/module-permissions";
import { USER_MASTER_OPTIONS, type UserMasterOptionKind } from "@/constants/user-master-options";
import { ERP_STORAGE_KEYS, hydrateErpValues, isErpStorageKey, setErpValue } from "@/lib/utils/erp-storage";
import { getLegacyUserMasterOptions } from "@/lib/utils/user-master-options";
import type { UserProfile } from "@/models/users";

type ProviderState = "connecting" | "connected" | "error";
type UserDetailsResponse = { user?: UserProfile; error?: string };
type ErpDataResponse = { values?: Record<string, unknown>; revisions?: Record<string, unknown>; error?: string };

const ErpUserContext = createContext<UserProfile | null>(null);

export function useErpUser() {
  return useContext(ErpUserContext);
}

export function useErpPermission(module: PermissionModuleId, action: PermissionAction) {
  const user = useErpUser();
  return user ? hasUserPermission(user.role, user.permissions, module, action) : false;
}

export function ErpDataProvider({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/" || pathname === "/login";
  const [state, setState] = useState<ProviderState>(isLoginPage ? "connected" : "connecting");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    function onSessionStarted() {
      setUser(null);
      setError("");
      setState("connecting");
      setRetry((value) => value + 1);
    }

    window.addEventListener("aspire-erp-session-started", onSessionStarted);
    return () => window.removeEventListener("aspire-erp-session-started", onSessionStarted);
  }, []);

  useEffect(() => {
    if (isLoginPage) return;

    let disposed = false;

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (response.status === 401) {
          router.replace("/");
          return;
        }

        const result = await response.json() as UserDetailsResponse;
        if (!response.ok) throw new Error(result.error || "Your user information could not be loaded.");
        if (!result.user) throw new Error("The user information response was incomplete.");
        const dataResponse = await fetch("/api/erp-data", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (dataResponse.status === 401) {
          router.replace("/");
          return;
        }
        const dataResult = await dataResponse.json() as ErpDataResponse;
        if (!dataResponse.ok) throw new Error(dataResult.error || "Your location data could not be loaded.");
        if (!dataResult.values || !dataResult.revisions) throw new Error("The location data response was incomplete.");

        const values: Record<string, string> = {};
        const revisions: Record<string, number> = {};
        for (const [key, value] of Object.entries(dataResult.values)) {
          if (isErpStorageKey(key) && typeof value === "string") values[key] = value;
        }
        for (const [key, revision] of Object.entries(dataResult.revisions)) {
          if (isErpStorageKey(key) && typeof revision === "number" && Number.isSafeInteger(revision)) {
            revisions[key] = revision;
          }
        }
        hydrateErpValues(values, revisions);

        if (result.user.role === "Super Admin") {
          const userMasterKinds: UserMasterOptionKind[] = ["department", "designation", "office-location"];
          for (const kind of userMasterKinds) {
            const key = USER_MASTER_OPTIONS[kind].storageKey;
            if (values[key] !== undefined) continue;
            const legacyValue = getLegacyUserMasterOptions(kind);
            if (legacyValue !== null) await setErpValue(key, legacyValue);
          }
        }
        for (const key of ERP_STORAGE_KEYS) {
          if (values[key] !== undefined && revisions[key] === undefined) {
            throw new Error("The location data response is missing a revision.");
          }
        }

        if (!disposed) {
          setUser(result.user);
          setError("");
          setState("connected");
        }
      } catch (caught) {
        if (!disposed) {
          setUser(null);
          setError(caught instanceof Error ? caught.message : "Your user information could not be loaded.");
          setState("error");
        }
      }
    }

    void loadUser();
    return () => {
      disposed = true;
    };
  }, [isLoginPage, retry, router]);

  const retryConnection = useCallback(() => {
    setRetry((value) => value + 1);
    setError("");
    setState("connecting");
  }, []);

  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign-out failed. Please try again.");
      setError("");
      setUser(null);
      setState("connecting");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-out failed. Please try again.");
      setState("error");
    }
  }

  if (isLoginPage) {
    return <ErpUserContext.Provider value={user}>{children}</ErpUserContext.Provider>;
  }

  if (state === "connecting") {
    return (
      <main className="erp-connection-screen" aria-live="polite">
        <span className="erp-connection-spinner" aria-hidden="true" />
        <p>Loading your Aspire ERP workspace…</p>
      </main>
    );
  }

  if (state === "error") {
    return (
      <main className="erp-connection-screen">
        <section className="erp-connection-card" role="alert">
          <span className="eyebrow">ASPIRE ERP</span>
          <h1>Could not load your workspace</h1>
          <p>{error}</p>
          <div>
            <button type="button" onClick={retryConnection}>Retry</button>
            <button type="button" className="erp-sign-out" onClick={signOut}>Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <ErpUserContext.Provider value={user}>
      {children}
    </ErpUserContext.Provider>
  );
}
