/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { vaultFetch } from "../utils/api";

interface LockScreenProps {
  onUnlock: () => void;
}

type ServiceState = "checking" | "ready" | "not-configured" | "unavailable";

const STATUS_LABEL: Record<ServiceState, string> = {
  checking: "Checking the lock",
  ready: "Vault secured",
  "not-configured": "Setup pending",
  unavailable: "Service offline",
};

const TICKER_WORDS = [
  "Private by design",
  "Server-verified access",
  "HTTP-only session",
  "Noindex",
  "No trackers",
  "Self-hosted",
  "Built for two",
];

export default function LockScreen({ onUnlock }: LockScreenProps) {
  const [service, setService] = useState<ServiceState>("checking");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const mountedRef = useRef(true);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkService = useCallback(async () => {
    setService("checking");
    setError("");
    try {
      const res = await vaultFetch("/api/auth?action=status", {
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("application/json")) {
        throw new Error("service unavailable");
      }
      const data = await res.json();
      if (!mountedRef.current) return;
      if (data?.ok !== true) throw new Error("service unavailable");
      setService(data?.configured === true ? "ready" : "not-configured");
    } catch {
      if (!mountedRef.current) return;
      setService("unavailable");
    }
  }, []);

  useEffect(() => {
    void checkService();
  }, [checkService]);

  useEffect(() => {
    if (service !== "ready" || busy || lockoutSeconds > 0) return;
    const input = passwordRef.current;
    if (!input || document.activeElement === input) return;
    if (window.matchMedia("(min-width: 900px)").matches) input.focus();
  }, [service, busy, lockoutSeconds]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((previous) => (previous > 0 ? previous - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (service !== "ready" || busy || lockoutSeconds > 0 || password.length === 0) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      const res = await vaultFetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "login", password }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("service unavailable");
      }
      const data = await res.json();
      if (!mountedRef.current) return;

      if (res.ok && data?.ok === true) {
        setPassword("");
        onUnlock();
        return;
      }

      if (typeof data?.lockoutSeconds === "number" && data.lockoutSeconds > 0) {
        setLockoutSeconds(Math.ceil(data.lockoutSeconds));
      }
      setError(
        typeof data?.error === "string" && data.error.length > 0
          ? data.error
          : "That passphrase did not open the vault."
      );
    } catch {
      if (!mountedRef.current) return;
      setError("The secure service could not be reached. Check your connection and try again.");
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const disabled = service !== "ready" || busy || lockoutSeconds > 0;
  const buttonLabel =
    service === "checking"
      ? "Checking the lock"
      : service === "not-configured"
        ? "Vault not configured"
        : service === "unavailable"
          ? "Secure service unavailable"
          : lockoutSeconds > 0
            ? `Try again in ${lockoutSeconds}s`
            : busy
              ? "Verifying passphrase"
              : "Open the vault";

  return (
    <main className="pb-lock">
      <div className="pb-grain" aria-hidden="true" />

      <header className="pb-top">
        <div className="pb-top-in">
          <span className="pb-brand">
            <span className="pb-mark" aria-hidden="true">
              <svg viewBox="0 0 42 42" width="34" height="34" aria-hidden="true">
                <path
                  d="M21 36C11.6 29.4 6 24.3 6 17.6 6 12.8 9.5 9.4 14 9.4c2.6 0 5 1.2 7 3.2 2-2 4.4-3.2 7-3.2 4.5 0 8 3.4 8 8.2C36 24.3 30.4 29.4 21 36Z"
                  fill="currentColor"
                />
                <circle cx="31.5" cy="9.5" r="4.2" fill="#ff591c" />
              </svg>
            </span>
            <span className="pb-brand-word">
              Our Secret Vault<i aria-hidden="true">.</i>
            </span>
          </span>
          <span className={`pb-status pb-status-${service}`} role="status">
            <i aria-hidden="true" />
            {STATUS_LABEL[service]}
          </span>
        </div>
      </header>

      <section className="pb-stage">
        <div className="pb-copy">
          <p className="pb-eyebrow">
            <span aria-hidden="true">01</span>
            <span>A private archive for two</span>
          </p>
          <h1 className="pb-title">
            Some stories are meant for two<span className="pb-dot">.</span>
          </h1>
          <p className="pb-lead">
            A quiet room for the words, photographs and little milestones that belong to
            nobody else.
          </p>
          <p className="pb-quote">
            <span aria-hidden="true">“</span>Kept quietly, for always.<span aria-hidden="true">”</span>
          </p>

          <ul className="pb-facts" aria-label="How this vault is protected">
            <li>
              <span aria-hidden="true">01</span>
              <b>Server-verified access</b>
              <em>Passphrase checked on the server, never in the browser.</em>
            </li>
            <li>
              <span aria-hidden="true">02</span>
              <b>No public data routes</b>
              <em>Messages and media open only inside a live session.</em>
            </li>
            <li>
              <span aria-hidden="true">03</span>
              <b>Sessions expire</b>
              <em>Signing out or going idle locks the vault again.</em>
            </li>
          </ul>
        </div>

        <section className="pb-panel" aria-labelledby="pb-panel-title">
          <div className="pb-card">
            <div className="pb-card-top">
              <span className="pb-badge">Private entry</span>
              <span className="pb-chip">
                <ShieldCheck size={13} aria-hidden="true" />
                scrypt · HttpOnly session
              </span>
            </div>

            <h2 id="pb-panel-title">Unlock your vault</h2>
            <p className="pb-card-copy">
              Enter the passphrase only the two of you know. It travels over the connection and
              is never saved in this browser.
            </p>

            <form onSubmit={handleSubmit} className="pb-form" noValidate>
              <label htmlFor="vault-passphrase" className="pb-label">
                Passphrase
              </label>
              <div className="pb-field">
                <KeyRound size={17} aria-hidden="true" />
                <input
                  ref={passwordRef}
                  id="vault-passphrase"
                  name="vault-passphrase"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Your secret passphrase"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  maxLength={256}
                  disabled={disabled}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "lock-error" : undefined}
                  className="pb-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="pb-reveal"
                  aria-label={showPassword ? "Hide passphrase" : "Show passphrase"}
                  aria-pressed={showPassword}
                  aria-controls="vault-passphrase"
                  disabled={service !== "ready"}
                  tabIndex={service === "ready" ? 0 : -1}
                >
                  {showPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>

              {error && (
                <p id="lock-error" className="pb-error" role="alert">
                  <ShieldAlert size={15} aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={disabled || password.length === 0}
                className="pb-submit"
                aria-busy={busy || service === "checking"}
              >
                <span>{buttonLabel}</span>
                {busy || service === "checking" ? (
                  <RefreshCw size={18} aria-hidden="true" className="animate-spin" />
                ) : (
                  <span className="pb-submit-arrow" aria-hidden="true">
                    ↗
                  </span>
                )}
              </button>

              <div className="pb-form-meta">
                <span>
                  {lockoutSeconds > 0
                    ? `Cooldown active · ${lockoutSeconds}s`
                    : "Nothing is stored in this browser."}
                </span>
                <span>Short, server-verified sessions</span>
              </div>
            </form>

            {service === "not-configured" && (
              <div className="pb-notice" role="status">
                <div className="pb-notice-title">
                  <ShieldAlert size={15} aria-hidden="true" />
                  Owner setup is incomplete
                </div>
                <p>
                  The server has no usable vault passphrase yet, so the vault stays locked for
                  everyone.
                </p>
                <p>
                  1. Set <code>SESSION_SECRET</code> (32+ random characters).
                  <br />
                  2. Run the command below and store the printed hash in{" "}
                  <code>VAULT_PASSCODE_HASH</code> (Vercel environment variable) or in the
                  server&apos;s <code>data/passcode.txt</code>.
                  <br />
                  3. Restart the server or redeploy.
                </p>
                <pre className="pb-code">
                  <code>npm run passcode:set -- --print</code>
                </pre>
                <p>Nothing is exposed while setup is incomplete.</p>
              </div>
            )}

            {service === "unavailable" && (
              <div className="pb-notice pb-notice-warn" role="status">
                <div className="pb-notice-title">
                  <ShieldAlert size={15} aria-hidden="true" />
                  Secure service unavailable
                </div>
                <p>
                  This page cannot reach the secured API. A static preview cannot unlock the
                  vault by design; run it through the server with{" "}
                  <code>npm run dev</code> or <code>npm start</code>. No vault data is loaded
                  until a verified session exists.
                </p>
                <button type="button" onClick={() => void checkService()} className="pb-retry">
                  <RefreshCw size={13} aria-hidden="true" />
                  Check again
                </button>
              </div>
            )}

            <p className="pb-privacy">
              Access is granted only for a short, server-verified session. Signing out clears
              it on the server; this page never sees a stored password.
            </p>
          </div>

          <p className="pb-foot">Private by design · Not indexed · Built for two</p>
        </section>
      </section>

      <div className="pb-ticker" aria-hidden="true">
        <div>
          {[0, 1].map((copy) => (
            <div key={copy}>
              {TICKER_WORDS.map((word) => (
                <span key={`${copy}-${word}`}>
                  {word}
                  <i>✳</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
