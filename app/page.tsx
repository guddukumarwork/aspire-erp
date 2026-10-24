"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function Home() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSignInError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
          remember: formData.get("remember") === "on",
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
      <section className="login-showcase">
        <div className="showcase-orbit showcase-orbit-one" />
        <div className="showcase-orbit showcase-orbit-two" />
        <div className="showcase-glow" />
        <div className="showcase-content">
          <div className="showcase-brand">
            <span className="brand-monogram">A</span>
            <span>ASPIRE <b>ERP</b></span>
          </div>
          <div className="showcase-copy">
            <span className="showcase-pill"><i /> ONE PLATFORM · EVERY ORGANIZATION</span>
            <h1>Clarity for<br />every part of<br /><span>your business.</span></h1>
            <p>Bring your people, processes, and performance together in one connected workspace built to grow with you.</p>
            <div className="showcase-benefits">
              <span><i aria-hidden="true">✓</i> One connected workspace</span>
              <span><i aria-hidden="true">✓</i> A clearer view of your business</span>
            </div>
          </div>
          <div className="showcase-footer">
            <span className="status-dot" />
            Made for teams that move business forward
          </div>
        </div>
        <div className="showcase-art" aria-hidden="true">
          <div className="art-grid" />
          <div className="art-card art-card-back">
            <span className="art-card-label">MONTHLY REVENUE</span>
            <strong>₹ 8,42,600</strong>
            <div className="art-chart">
              {[34, 48, 39, 64, 54, 78, 69, 92, 74, 100, 82, 112].map((height, index) => (
                <i key={index} style={{ height: `${height}px` }} />
              ))}
            </div>
          </div>
          <div className="art-card art-card-front">
            <span className="art-check">✓</span>
            <span><b>All caught up</b><small>Your business is on track</small></span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-panel-top">
          <span>New to Aspire?</span>
          <a href="mailto:support@aspireinfocom.com">Talk to our team <span aria-hidden="true">↗</span></a>
        </div>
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
            <span className="login-brand-caption">BUSINESS, IN SYNC</span>
          </div>
          <div className="login-heading">
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to Aspire</h2>
            <p>Use your work account to continue to your workspace.</p>
          </div>
          <form className="login-form" onSubmit={handleSubmit}>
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
              <span>Keep me signed in</span>
            </label>
            {signInError && <p className="login-error" role="alert">{signInError}</p>}
            <button className="sign-in-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"} <span aria-hidden="true">→</span></button>
          </form>
          <div className="secure-note"><span aria-hidden="true">◇</span> Secure access to your business workspace</div>
        </div>
        <footer className="login-footer"><span>© 2026 Aspire Infocom Technology</span><i /> <span>All rights reserved</span></footer>
      </section>
    </main>
  );
}
