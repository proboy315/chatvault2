/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { vaultFetch } from "../utils/api";

interface LockScreenProps {
  onUnlock: () => void;
}

type ServiceState = "checking" | "ready" | "not-configured" | "unavailable";

const SETUP_HINTS: Record<string, string> = {
  no_passcode: "No passphrase hash has been installed on the server yet.",
  legacy_key_missing:
    "A legacy passcode record was found, but the KEY needed to verify it is not configured.",
  session_secret_missing:
    "SESSION_SECRET is not configured, so secure sessions cannot be created.",
  weak_session_secret:
    "SESSION_SECRET is too short. Use a random value of at least 32 characters.",
};

export default function LockScreen({ onUnlock }: LockScreenProps) {
  const [service, setService] = useState<ServiceState>("checking");
  const [reason, setReason] = useState("");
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
      if (data?.configured === true) {
        setReason("");
        setService("ready");
      } else {
        setReason(typeof data?.reason === "string" ? data.reason : "");
        setService("not-configured");
      }
    } catch {
      if (!mountedRef.current) return;
      setReason("");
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
    <main className="lock-shell">
      <div className="lock-grain" aria-hidden="true" />
      <div className="lock-orb lock-orb-a" aria-hidden="true" />
      <div className="lock-orb lock-orb-b" aria-hidden="true" />
      <div className="lock-rings" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="lock-frame">
        <section className="lock-story" aria-labelledby="lock-headline">
          <div className="lock-brand">
            <span className="lock-brand-mark" aria-hidden="true">
              <Heart size={15} strokeWidth={2} />
            </span>
            <span>Our Secret Vault</span>
          </div>

          <p className="lock-eyebrow">AmnaShahan · A private archive for two</p>
          <h1 id="lock-headline" className="lock-headline">
            Some stories are meant for <em>two.</em>
          </h1>
          <p className="lock-lede">
            A quiet room for the words, photographs and little milestones that belong to
            nobody else.
          </p>

          <ul className="lock-trust" aria-label="How this vault is protected">
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              Server-verified access
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              No public data routes
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              Sessions expire automatically
            </li>
          </ul>

          <div className="lock-aside-extra" aria-hidden="true">
            <span className="lock-monogram">A</span>
            <span className="lock-amp">&amp;</span>
            <span className="lock-monogram">S</span>
            <span className="lock-aside-line" />
            <span className="lock-aside-note">kept quietly, for always</span>
          </div>
        </section>

        <section className="lock-panel" aria-labelledby="lock-panel-title">
          <div className="lock-card">
            <div className="lock-card-top">
              <span className="lock-badge">
                <Lock size={12} aria-hidden="true" />
                Private entry
              </span>
              <span className="lock-chip">
                <ShieldCheck size={13} aria-hidden="true" />
                scrypt · HttpOnly session
              </span>
            </div>

            <h2 id="lock-panel-title">Unlock your vault</h2>
            <p className="lock-card-copy">
              Enter the passphrase that only the two of you know. It travels over the
              connection and is never saved in this browser.
            </p>

            <form onSubmit={handleSubmit} className="lock-form" noValidate>
              <label htmlFor="vault-passphrase" className="lock-label">
                Passphrase
              </label>
              <div className="lock-field">
                <KeyRound size={18} aria-hidden="true" className="lock-field-icon" />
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
                  className="lock-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="lock-reveal"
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
                <p id="lock-error" className="lock-error" role="alert">
                  <ShieldAlert size={16} aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={disabled || password.length === 0}
                className="lock-submit"
                aria-busy={busy || service === "checking"}
              >
                <span>{buttonLabel}</span>
                {busy || service === "checking" ? (
                  <RefreshCw size={17} aria-hidden="true" className="lock-spin" />
                ) : (
                  <span className="lock-submit-arrow" aria-hidden="true">
                    →
                  </span>
                )}
              </button>
            </form>

            {lockoutSeconds > 0 && (
              <p className="lock-note" role="status" aria-live="polite">
                For your safety, this browser is on a short cooldown ({lockoutSeconds}s).
              </p>
            )}

            {service === "not-configured" && (
              <div className="lock-notice lock-notice-owner" role="status">
                <div className="lock-notice-title">
                  <ShieldAlert size={16} aria-hidden="true" />
                  Owner setup is incomplete
                </div>
                <p>{SETUP_HINTS[reason] || "This vault has not been configured yet."}</p>
                <p>From the project root, run:</p>
                <pre className="lock-code">
                  <code>npm run passcode:set</code>
                </pre>
                <p>
                  Then set <code>SESSION_SECRET</code> in <code>.env.local</code> and restart
                  the secured server. Nothing is exposed while setup is incomplete.
                </p>
              </div>
            )}

            {service === "unavailable" && (
              <div className="lock-notice lock-notice-warn" role="status">
                <div className="lock-notice-title">
                  <ShieldAlert size={16} aria-hidden="true" />
                  Secure service unavailable
                </div>
                <p>
                  This page cannot reach the secured API. A static preview cannot unlock
                  the vault by design; run it through the server with{" "}
                  <code>npm run dev</code> or <code>npm start</code>. No vault data is
                  loaded until a verified session exists.
                </p>
                <button
                  type="button"
                  onClick={() => void checkService()}
                  className="lock-retry"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Check again
                </button>
              </div>
            )}

            {service === "checking" && (
              <p className="lock-note" role="status" aria-live="polite">
                Checking the lock on the server…
              </p>
            )}

            <p className="lock-privacy">
              No password is stored in this browser. Access is granted only for a short,
              server-verified session; signing out clears it on the server.
            </p>
          </div>

          <p className="lock-foot">
            Private by design
            <span aria-hidden="true"> · </span>
            Not indexed
            <span aria-hidden="true"> · </span>
            Built for two
          </p>
        </section>
      </div>
    </main>
  );
}
