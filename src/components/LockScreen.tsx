/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  Heart,
  Smartphone,
  RefreshCw,
  Clipboard,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
} from "lucide-react";
import TiltCard from "./TiltCard";
import { vaultFetch } from "../utils/crypto";

interface LockScreenProps {
  onUnlock: (token: string) => void;
  activeFolder?: string;
}

export default function LockScreen({ onUnlock, activeFolder }: LockScreenProps) {
  const [deviceId, setDeviceId] = useState("");
  const [copiedCombo, setCopiedCombo] = useState(false);
  const [checkingDevice, setCheckingDevice] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);

  // Auth status from server
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [keyConfigured, setKeyConfigured] = useState(true);

  // Login & Setup States
  const [inputPasscode, setInputPasscode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isAttempting, setIsAttempting] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [showDevPanel, setShowDevPanel] = useState(false);

  // Setup Encrypted Output States
  const [encryptedOutput, setEncryptedOutput] = useState("");
  const [copiedEncrypted, setCopiedEncrypted] = useState(false);

  const [floatingHearts, setFloatingHearts] = useState<
    { id: number; left: number; delay: number; scale: number; duration: number }[]
  >([]);

  useEffect(() => {
    const hearts = Array.from({ length: 18 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 8,
      scale: 0.5 + Math.random() * 0.8,
      duration: 8 + Math.random() * 12,
    }));
    setFloatingHearts(hearts);
  }, []);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const checkVaultStatus = useCallback(async () => {
    setStatusLoading(true);
    setError("");
    const folder = activeFolder || "data";
    const statusUrl = `/api/auth?action=status&folder=${encodeURIComponent(folder)}`;

    try {
      let res = await vaultFetch(statusUrl);
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 350));
        res = await vaultFetch(statusUrl);
      }
      if (res.ok) {
        const data = await res.json();
        setNeedsSetup(Boolean(data.needsSetup));
        setKeyConfigured(
          data.keyConfigured === undefined ? true : Boolean(data.keyConfigured)
        );
      } else {
        // Default cleanly to Setup view without displaying a startup error banner
        setNeedsSetup(true);
        setKeyConfigured(true);
      }
    } catch {
      setNeedsSetup(true);
      setKeyConfigured(true);
    } finally {
      setStatusLoading(false);
    }
  }, [activeFolder]);

  useEffect(() => {
    let storedId = "";
    try {
      storedId = sessionStorage.getItem("vault_device_id") || "";
    } catch {
      // Ignore
    }
    if (!storedId) {
      const screenRes = `${window.screen.width}x${window.screen.height}`;
      const tz = Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone.replace(/[^a-zA-Z]/g, "");
      const randBytes = crypto.getRandomValues(new Uint8Array(4));
      const rand = Array.from(randBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      storedId = `VAULT-${screenRes}-${tz}-${rand}`;
      try {
        sessionStorage.setItem("vault_device_id", storedId);
      } catch {
        // Ignore
      }
    }
    setDeviceId(storedId);
    checkVaultStatus();
  }, [checkVaultStatus]);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const handleSetupEncrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputPasscode.trim() || isAttempting) return;
    setIsAttempting(true);
    setError("");
    setEncryptedOutput("");

    try {
      const res = await vaultFetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setup",
          password: inputPasscode.trim(),
          folder: activeFolder || "data",
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.encrypted) {
        setEncryptedOutput(data.encrypted);
        setInputPasscode("");
      } else {
        setError(data.error || "Failed to generate encrypted password.");
        triggerShake();
      }
    } catch {
      setError("Encryption request failed.");
      triggerShake();
    } finally {
      setIsAttempting(false);
    }
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputPasscode.trim() || lockoutSeconds > 0 || isAttempting) return;
    setIsAttempting(true);
    setError("");

    try {
      const res = await vaultFetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          password: inputPasscode.trim(),
          folder: activeFolder || "data",
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.token) {
        setInputPasscode("");
        onUnlock(data.token);
      } else {
        if (data.needsSetup) {
          setNeedsSetup(true);
        }
        if (typeof data.lockoutSeconds === "number" && data.lockoutSeconds > 0) {
          setLockoutSeconds(data.lockoutSeconds);
        }
        setError(data.error || "Invalid password.");
        triggerShake();
      }
    } catch {
      setError("Authentication request failed.");
      triggerShake();
    } finally {
      setIsAttempting(false);
    }
  };

  const checkDeviceAuth = async () => {
    if (!deviceId || checkingDevice) return;
    setCheckingDevice(true);
    setError("");
    try {
      const res = await vaultFetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "device-auth",
          deviceId,
          folder: activeFolder || "data",
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.token) {
        onUnlock(data.token);
      } else {
        setError(data.error || "Device not authorized. Please enter your password.");
        triggerShake();
      }
    } catch {
      setError("Device authorization check failed.");
      triggerShake();
    } finally {
      setCheckingDevice(false);
    }
  };

  const handleDownloadPasscodeTxt = () => {
    if (!encryptedOutput) return;
    const blob = new Blob([`${encryptedOutput}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "passcode.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 md:p-6 text-center select-none bg-gradient-to-tr from-[#fff0f3] via-[#ffeaee] to-[#fff5f6] overflow-hidden">
      {/* Decorative Hearts Floating Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {floatingHearts.map((heart) => (
          <div
            key={heart.id}
            style={{
              position: "absolute",
              left: `${heart.left}%`,
              top: "-5%",
              transform: `scale(${heart.scale})`,
              opacity: 0.18,
              animation: `heartFloat ${heart.duration}s linear infinite`,
              animationDelay: `${heart.delay}s`,
            }}
            className="text-rose-400"
          >
            <Heart className="w-6 h-6 fill-current" />
          </div>
        ))}
      </div>

      <TiltCard
        maxTilt={6}
        scale={1.01}
        className={`w-full max-w-md p-6 md:p-8 rounded-[32px] bg-white/80 backdrop-blur-2xl border border-white/70 shadow-[0_30px_70px_-15px_rgba(244,63,94,0.2),_inset_0_1px_1px_rgba(255,255,255,0.9)] relative z-10 transition-all duration-300 transform ${
          shake ? "animate-bounce" : ""
        }`}
      >
        {/* Lock Icon Header */}
        <div className="flex items-center justify-center mb-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-500 via-rose-500 to-rose-400 p-0.5 shadow-lg shadow-rose-500/25 flex items-center justify-center">
            <div className="w-full h-full bg-white/95 rounded-[14px] flex items-center justify-center">
              <Lock className="w-7 h-7 text-rose-500 animate-pulse" />
            </div>
          </div>
        </div>

        {statusLoading ? (
          <div className="py-8 flex flex-col items-center gap-3">
            <RefreshCw className="w-6 h-6 text-rose-500 animate-spin" />
            <p className="text-xs font-bold text-slate-500">
              Checking Vault Encryption Status...
            </p>
          </div>
        ) : needsSetup ? (
          /* ================= PASSWORD SETUP MODE ================= */
          <div>
            <h1 className="text-xl md:text-2xl font-serif font-black text-slate-800 tracking-tight mb-1.5 flex items-center justify-center gap-1.5">
              <span>Please set your password</span>
              <ShieldCheck className="w-5 h-5 text-rose-500" />
            </h1>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-5 leading-relaxed">
              Plain-text passwords are disabled for security. Enter your password below to generate an{" "}
              <span className="font-bold text-rose-600">AES-256-GCM</span> encrypted string using your server{" "}
              <code>KEY</code>, then place it inside <code>data/passcode.txt</code>.
            </p>

            <form onSubmit={handleSetupEncrypt} className="space-y-4 text-left">
              <div className="relative flex items-center">
                <KeyRound className="absolute left-4 w-4 h-4 text-rose-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Please set your password..."
                  value={inputPasscode}
                  disabled={isAttempting}
                  onChange={(e) => {
                    setInputPasscode(e.target.value);
                    if (error) setError("");
                  }}
                  autoComplete="new-password"
                  className="w-full py-3.5 pl-11 pr-11 text-center text-sm rounded-2xl bg-slate-50/80 border border-rose-200/80 text-slate-800 placeholder-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 focus:bg-white focus:border-transparent transition-all shadow-inner disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={isAttempting || !inputPasscode.trim()}
                className="w-full py-3.5 rounded-2xl font-extrabold text-sm text-white bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:opacity-95 active:scale-98 transition-all shadow-md shadow-rose-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAttempting ? (
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    Encrypting (PBKDF2 + AES-256-GCM)...
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-white" />
                    Generate Encrypted String
                  </span>
                )}
              </button>
            </form>

            {encryptedOutput && (
              <div className="mt-5 p-4 rounded-2xl bg-slate-900 text-slate-100 text-left space-y-3 border border-slate-700 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400">
                    Encrypted Output (Place in data/passcode.txt)
                  </span>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                    AES-256-GCM
                  </span>
                </div>

                <textarea
                  readOnly
                  value={encryptedOutput}
                  rows={3}
                  className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 break-all resize-none focus:outline-none select-all"
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(encryptedOutput);
                        setCopiedEncrypted(true);
                        setTimeout(() => setCopiedEncrypted(false), 2000);
                      } catch {
                        setError("Could not copy to clipboard.");
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedEncrypted ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Clipboard className="w-3.5 h-3.5" />
                    )}
                    {copiedEncrypted ? "Copied!" : "Copy String"}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPasscodeTxt}
                    className="py-2 px-3 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    title="Download passcode.txt"
                  >
                    <Download className="w-3.5 h-3.5" />
                    passcode.txt
                  </button>
                </div>

                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Replace everything in <code>data/passcode.txt</code> with this encrypted string, redeploy/save, then click below:
                </p>

                <button
                  type="button"
                  onClick={checkVaultStatus}
                  className="w-full py-2 rounded-xl text-[11px] font-bold bg-white/10 hover:bg-white/15 text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Check passcode.txt &amp; Switch to Login
                </button>
              </div>
            )}

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold flex items-center justify-center gap-1.5 animate-fadeIn">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        ) : (
          /* ================= ENCRYPTED LOGIN MODE ================= */
          <div>
            <h1 className="text-xl md:text-2xl font-serif font-black text-slate-800 tracking-tight mb-1.5 flex items-center justify-center gap-1.5">
              <span>Private Love Vault</span>
              <Heart className="w-5 h-5 text-rose-500 fill-current" />
            </h1>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-6 leading-relaxed">
              Protected by AES-256-GCM authenticated vault encryption. Enter your password to unlock.
            </p>

            <form onSubmit={handleSubmitLogin} className="space-y-4 text-left">
              <div className="relative flex items-center">
                <KeyRound className="absolute left-4 w-4 h-4 text-rose-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your vault password..."
                  value={inputPasscode}
                  disabled={lockoutSeconds > 0 || isAttempting}
                  onChange={(e) => {
                    setInputPasscode(e.target.value);
                    if (error) setError("");
                  }}
                  autoComplete="current-password"
                  className="w-full py-3.5 pl-11 pr-11 text-center text-sm rounded-2xl bg-slate-50/80 border border-rose-200/80 text-slate-800 placeholder-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 focus:bg-white focus:border-transparent transition-all shadow-inner disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={
                  isAttempting ||
                  lockoutSeconds > 0 ||
                  !inputPasscode.trim()
                }
                className="w-full py-3.5 rounded-2xl font-extrabold text-sm text-white bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:opacity-95 active:scale-98 transition-all shadow-md shadow-rose-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {lockoutSeconds > 0 ? (
                  <span className="flex items-center gap-1.5 text-xs">
                    <ShieldAlert className="w-4 h-4 text-white" />
                    Locked for {lockoutSeconds}s
                  </span>
                ) : isAttempting ? (
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    Verifying Encrypted Key...
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-white" />
                    Unlock Private Vault
                  </span>
                )}
              </button>
            </form>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold flex items-center justify-center gap-1.5 animate-fadeIn">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Device Authorization Details Accordion */}
            <div className="mt-6 pt-4 border-t border-rose-100/80">
              <button
                type="button"
                onClick={() => setShowDevPanel(!showDevPanel)}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-600 transition-colors flex items-center gap-1 mx-auto cursor-pointer"
              >
                <span>Device Authorization Info</span>
                {showDevPanel ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showDevPanel && (
                <div className="mt-3 p-3.5 text-left rounded-2xl bg-slate-50/90 border border-slate-200 space-y-2.5 animate-fadeIn">
                  <div className="flex items-center gap-1.5 text-[9px] font-extrabold tracking-wider text-slate-400 uppercase">
                    <Smartphone className="w-3.5 h-3.5 text-rose-500" />
                    Your Device ID
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2 bg-white rounded-xl border border-slate-200 shadow-xs">
                    <code className="text-[10px] font-mono break-all text-slate-700 truncate select-all pr-2">
                      {deviceId}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(deviceId);
                          setCopiedCombo(true);
                          setTimeout(() => setCopiedCombo(false), 2000);
                        } catch {
                          setError("Failed to copy device ID.");
                        }
                      }}
                      className="shrink-0 py-1 px-2.5 rounded-lg text-[9px] font-extrabold text-white bg-slate-700 hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCombo ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Clipboard className="w-3 h-3" />
                      )}
                      {copiedCombo ? "Copied" : "Copy"}
                    </button>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={checkDeviceAuth}
                      disabled={checkingDevice}
                      className="w-full py-2 rounded-xl text-[10px] font-extrabold text-slate-700 bg-slate-200/80 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${checkingDevice ? "animate-spin" : ""}`}
                      />
                      Verify Device Auth (.?)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </TiltCard>
    </div>
  );
}
