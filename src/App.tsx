import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import LockScreen from "./components/LockScreen";
import { vaultFetch } from "./utils/api";

const VaultApp = lazy(() => import("./VaultApp"));

type Phase = "checking" | "locked" | "unlocked";

function BootScreen({ label = "Opening your private space" }: { label?: string }) {
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <div className="boot-mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
          <path
            d="M32 48c-8.4-5.9-14.7-11.4-14.7-18 0-4.8 3.5-8.2 8-8.2 2.8 0 5.2 1.4 6.7 3.6 1.5-2.2 3.9-3.6 6.7-3.6 4.5 0 8 3.4 8 8.2 0 6.6-6.3 12.1-14.7 18Z"
            fill="#E7A08E"
          />
          <circle cx="32" cy="33.5" r="2.6" fill="#1B0E15" />
        </svg>
      </div>
      <p className="boot-label">{label}</p>
      <span className="boot-line" aria-hidden="true" />
    </div>
  );
}

/**
 * Entry point: verify the server-side session once, then show either the public lock
 * screen or the lazily loaded vault. Vault code and data are never requested or mounted
 * before the server has confirmed the HTTP-only session cookie.
 */
export default function App() {
  const [phase, setPhase] = useState<Phase>("checking");

  const checkSession = useCallback(async () => {
    try {
      const res = await vaultFetch("/api/auth?action=session", {
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("application/json")) {
        setPhase("locked");
        return;
      }
      const data = await res.json();
      setPhase(data?.ok === true ? "unlocked" : "locked");
    } catch {
      setPhase("locked");
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    const lock = () => setPhase("locked");
    window.addEventListener("vault-unauthorized", lock);
    return () => window.removeEventListener("vault-unauthorized", lock);
  }, []);

  const handleUnlock = useCallback(() => setPhase("unlocked"), []);
  const handleLock = useCallback(() => setPhase("locked"), []);

  return (
    <>
      {phase === "checking" && <BootScreen />}
      {phase === "locked" && <LockScreen onUnlock={handleUnlock} />}
      {phase === "unlocked" && (
        <Suspense fallback={<BootScreen label="Opening your archive" />}>
          <VaultApp onLock={handleLock} />
        </Suspense>
      )}
    </>
  );
}
