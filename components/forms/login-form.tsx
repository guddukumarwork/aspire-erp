"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { getCompanyLocationLabel } from "@/constants/company-location";

type LocationResponse = { locations?: string[]; error?: string };

export default function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locations, setLocations] = useState<string[]>([]);
  const [isLoadingLocations, setIsLoadingLocations] = useState(true);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/locations", { cache: "no-store" }).then(async (response) => {
      const result = await response.json() as LocationResponse;
      if (!response.ok) throw new Error(result.error || "Office locations could not be loaded.");
      if (!Array.isArray(result.locations) || !result.locations.every((location) => typeof location === "string")) {
        throw new Error("The office location response was invalid.");
      }
      if (!cancelled) setLocations(result.locations);
    }).catch((error: unknown) => {
      if (!cancelled) setLocationError(error instanceof Error ? error.message : "Office locations could not be loaded.");
    }).finally(() => {
      if (!cancelled) setIsLoadingLocations(false);
    });
    return () => { cancelled = true; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    
    setSignInError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
          remember: formData.get("remember") === "on",
          location: formData.get("location"),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setSignInError(result.error || "Sign-in failed. Please try again.");
        return;
      }
      window.dispatchEvent(new Event("aspire-erp-session-started"));
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setSignInError("Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-brand">
            <Image
              className="login-logo"
              src="/aspire-logo.png"
              alt="Aspire Infocom Technology"
              width={768}
              height={768}
              priority
            />
          </div>
          <div className="login-heading">
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to Aspire</h2>
          </div>
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="location">Location</label>
            <div className="input-wrap location-select-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 22s8-7.5 8-13a8 8 0 1 0-16 0c0 5.5 8 13 8 13z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
              <select id="location" name="location" required defaultValue="" disabled={isLoadingLocations || locations.length === 0}>
                <option value="" disabled>{isLoadingLocations ? "Loading locations…" : "Select Location"}</option>
                {locations.map((location) => (
                  <option key={location} value={location}>{getCompanyLocationLabel(location)}</option>
                ))}
              </select>
            </div>
            <label htmlFor="email">Work email</label>
            <div className="input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v11H4z" /><path d="m4.5 7 7.5 6 7.5-6" /></svg>
              <input id="email" name="email" type="email" placeholder="name@company.com" autoComplete="username" required />
            </div>
            <div className="password-label">
              <label htmlFor="password">Password</label>
              <a href="mailto:support@aspireinfocom.com?subject=Password%20reset">Forgot password?</a>
            </div>
            <div className="input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
              <input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" autoComplete="current-password" required />
              <button className="password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <label className="remember-row">
              <input type="checkbox" name="remember" />
              <span>Remember me</span>
            </label>
            {signInError && <p className="login-error" role="alert">{signInError}</p>}
            {locationError && <p className="login-error" role="alert">{locationError}</p>}
            <button className="sign-in-button" type="submit" disabled={isSubmitting || isLoadingLocations || locations.length === 0}>{isSubmitting ? "Signing in…" : "Sign in"} <span aria-hidden="true">→</span></button>
          </form>
          <div className="secure-note"><span aria-hidden="true">◇</span> Secure access to your business workspace</div>
        </div>
        <footer className="login-footer"><span>© 2026 Aspire Infocom Technology</span><i /> <span>All rights reserved</span></footer>
      </section>
    </main>
  );
}
