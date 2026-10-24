"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ERP_STORAGE_EVENTS, ERP_STORAGE_KEYS } from "@/lib/erp-storage";

type ProviderState = "connecting" | "connected" | "error";

export function ErpDataProvider({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/";
  const [state, setState] = useState<ProviderState>(isLoginPage ? "connected" : "connecting");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const retryWritesRef = useRef<() => void>(() => {});

  useEffect(() => {
    function onSessionStarted() {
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
    const pendingWrites = new Map<string, string>();
    let flushing = false;

    async function flushWrites() {
      if (flushing || disposed) return;
      flushing = true;
      try {
        while (pendingWrites.size > 0 && !disposed) {
          const next = pendingWrites.entries().next().value as [string, string] | undefined;
          if (!next) break;
          const [key, value] = next;
          pendingWrites.delete(key);
          const response = await fetch("/api/erp-data", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, value }),
          });
          if (response.status === 401) {
            router.replace("/");
            return;
          }
          if (!response.ok) {
            pendingWrites.set(key, value);
            const result = await response.json().catch(() => null) as { error?: string } | null;
            throw new Error(result?.error || "Your changes could not be saved to MongoDB.");
          }
        }
        if (!disposed) {
          setError("");
          setState("connected");
        }
      } catch (caught) {
        if (!disposed) {
          setError(caught instanceof Error ? caught.message : "Your changes could not be saved to MongoDB.");
        }
      } finally {
        flushing = false;
      }
    }

    function queueWrite(key: string) {
      const value = window.localStorage.getItem(key);
      if (value === null) return;
      pendingWrites.set(key, value);
      void flushWrites();
    }

    async function bootstrap() {
      try {
        const response = await fetch("/api/erp-data", { cache: "no-store" });
        if (response.status === 401) {
          router.replace("/");
          return;
        }
        const result = await response.json().catch(() => null) as {
          values?: Record<string, string>;
          error?: string;
        } | null;
        if (!response.ok || !result?.values) {
          throw new Error(result?.error || "The ERP database could not be loaded.");
        }

        const missingRemoteValues: Array<{ key: string; value: string }> = [];
        for (const key of ERP_STORAGE_KEYS) {
          const remoteValue = result.values[key];
          const localValue = window.localStorage.getItem(key);
          if (typeof remoteValue === "string") {
            window.localStorage.setItem(key, remoteValue);
          } else if (localValue !== null) {
            missingRemoteValues.push({ key, value: localValue });
          }
        }

        for (const item of missingRemoteValues) {
          const migrationResponse = await fetch("/api/erp-data", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...item, createOnly: true }),
          });
          if (migrationResponse.status === 401) {
            router.replace("/");
            return;
          }
          const migrationResult = await migrationResponse.json().catch(() => null) as {
            value?: string;
            error?: string;
          } | null;
          if (!migrationResponse.ok || typeof migrationResult?.value !== "string") {
            throw new Error(migrationResult?.error || "Existing browser data could not be migrated to MongoDB.");
          }
          window.localStorage.setItem(item.key, migrationResult.value);
        }

        for (const key of ERP_STORAGE_KEYS) {
          window.dispatchEvent(new Event("storage"));
          for (const eventName of ERP_STORAGE_EVENTS[key]) {
            window.dispatchEvent(new Event(eventName));
          }
        }

        if (!disposed) {
          window.addEventListener("storage", onStorageChange);
          retryWritesRef.current = () => { void flushWrites(); };
          for (const eventNames of Object.values(ERP_STORAGE_EVENTS)) {
            for (const eventName of eventNames) {
              window.addEventListener(eventName, onCustomStorageChange);
            }
          }
          setError("");
          setState("connected");
        }
      } catch (caught) {
        if (!disposed) {
          setError(caught instanceof Error ? caught.message : "The ERP database could not be loaded.");
          setState("error");
        }
      }
    }

    function onStorageChange(event: Event) {
      const storageEvent = event as StorageEvent;
      if (!storageEvent.key) return;
      if (ERP_STORAGE_KEYS.includes(storageEvent.key)) queueWrite(storageEvent.key);
    }

    function onCustomStorageChange(event: Event) {
      const key = ERP_STORAGE_KEYS.find((storageKey) => ERP_STORAGE_EVENTS[storageKey].includes(event.type));
      if (key) queueWrite(key);
    }

    void bootstrap();
    return () => {
      disposed = true;
      window.removeEventListener("storage", onStorageChange);
      retryWritesRef.current = () => {};
      for (const eventNames of Object.values(ERP_STORAGE_EVENTS)) {
        for (const eventName of eventNames) {
          window.removeEventListener(eventName, onCustomStorageChange);
        }
      }
    };
  }, [isLoginPage, retry, router]);

  const retryConnection = useCallback(() => {
    if (state === "connected") retryWritesRef.current();
    else setRetry((value) => value + 1);
  }, [state]);

  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out failed. Please try again.");
      setError("");
      setState("connecting");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-out failed. Please try again.");
      setState("error");
    }
  }

  if (isLoginPage) return children;

  if (state === "connecting") {
    return (
      <main className="erp-connection-screen" aria-live="polite">
        <span className="erp-connection-spinner" aria-hidden="true" />
        <p>Connecting to Aspire ERP…</p>
      </main>
    );
  }

  if (state === "error") {
    return (
      <main className="erp-connection-screen">
        <section className="erp-connection-card" role="alert">
          <span className="eyebrow">ASPIRE ERP</span>
          <h1>Could not connect to your workspace</h1>
          <p>{error}</p>
          <div>
            <button type="button" onClick={retryConnection}>Retry connection</button>
            <button type="button" className="erp-sign-out" onClick={signOut}>Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <>
      {children}
      {error ? (
        <div className="erp-database-status erp-database-warning" role="alert">
          <span />
          Database sync needs attention
          <button type="button" onClick={retryConnection}>Retry</button>
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      ) : (
        <div className="erp-database-status" role="status">
          <span />
          Database connected
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      )}
    </>
  );
}
