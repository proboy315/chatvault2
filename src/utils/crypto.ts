import { isDevToolsLocked } from "./antiDevtools";

const TOKEN_STORAGE_KEY = "vault_access_token";

let inMemoryVaultToken = "";

// Scrub any legacy plaintext password keys from browser storage immediately
try {
  if (typeof window !== "undefined") {
    localStorage.removeItem("passcode");
    sessionStorage.removeItem("active_vault_session");
    const savedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (savedToken) {
      inMemoryVaultToken = savedToken;
    }
  }
} catch {
  // Ignore storage restrictions
}

export function setVaultToken(token: string): void {
  inMemoryVaultToken = token;
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    sessionStorage.removeItem("active_vault_session");
    localStorage.removeItem("passcode");
  } catch {
    // Ignore storage errors
  }
}

export function getVaultToken(): string {
  return inMemoryVaultToken;
}

export function clearVaultToken(): void {
  inMemoryVaultToken = "";
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem("active_vault_session");
    localStorage.removeItem("passcode");
  } catch {
    // Ignore
  }
}

/**
 * Protected fetch wrapper that blocks all network calls if DevTools is open
 * and automatically attaches the signed HMAC Vault Access Token.
 */
export async function vaultFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  if (isDevToolsLocked()) {
    throw new Error("Blocked by security lockdown.");
  }

  const headers = new Headers(init.headers || {});
  if (inMemoryVaultToken) {
    headers.set("X-Vault-Token", inMemoryVaultToken);
  }
  headers.set("Cache-Control", "no-cache");

  const res = await fetch(input, {
    ...init,
    cache: "no-store",
    headers,
  });

  if (
    (res.status === 401 || res.status === 403) &&
    /^(?:\/)?(?:data|data1|data2)\//i.test(input)
  ) {
    window.dispatchEvent(new CustomEvent("vault-unauthorized"));
  }

  return res;
}

/**
 * Normalizes Instagram/TikTok media URIs and attaches the signed HMAC token (`vt`)
 * so server/Edge middleware authorizes media playback without exposing static files publicly.
 */
export function buildVaultMediaUrl(
  uri: string,
  activeFolder: string = "data"
): string {
  if (!uri || isDevToolsLocked()) return "";
  const trimmed = uri.trim();

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  let cleaned = trimmed.replace(/^\/+/, "");
  if (cleaned.startsWith("data/")) cleaned = cleaned.substring(5);
  else if (cleaned.startsWith("data1/")) cleaned = cleaned.substring(6);
  else if (cleaned.startsWith("data2/")) cleaned = cleaned.substring(6);

  const longPrefixRe = /^(?:.*\/)?your_instagram_activity\/messages\/inbox\/[^/]+\//i;
  cleaned = cleaned.replace(longPrefixRe, "");

  const folderPrefix = activeFolder === "tiktok" ? "data" : activeFolder;
  const basePath = `${folderPrefix}/${cleaned.replace(/^\/+/, "")}`;
  const token = getVaultToken();
  return token ? `${basePath}?vt=${encodeURIComponent(token)}` : basePath;
}

export class SecureStorage {
  static async set(key: string, value: string): Promise<void> {
    try {
      const encoded = btoa(encodeURIComponent(value));
      sessionStorage.setItem(key, encoded);
    } catch {
      // Ignore storage errors
    }
  }

  static async get(key: string): Promise<string | null> {
    try {
      const stored = sessionStorage.getItem(key);
      if (!stored) return null;
      try {
        return decodeURIComponent(atob(stored));
      } catch {
        return stored;
      }
    } catch {
      return null;
    }
  }

  static remove(key: string): void {
    try {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }
}
