const LEGACY_STORAGE_KEYS = [
  "vault_access_token",
  "vault_device_id",
  "active_vault_session",
  "passcode",
];

// Clean up credentials left behind by older client-side auth implementations.
if (typeof window !== "undefined") {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }
  } catch {
    // Storage can be disabled by the browser; the app still works without it.
  }
}

/**
 * Same-origin fetch helper for the authenticated APIs.
 *
 * The session lives in an HTTP-only, SameSite=Strict cookie that JavaScript cannot read.
 * No token is ever placed in browser storage, JSON, a URL, or a query string.
 */
export async function vaultFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const response = await fetch(input, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (
    response.status === 401 &&
    !/^\/api\/auth(?:[/?]|$)/.test(input)
  ) {
    window.dispatchEvent(new Event("vault-unauthorized"));
  }

  return response;
}

/**
 * Maps a media URI from an export to the authenticated vault resource endpoint.
 * Third-party http(s) media is deliberately not loaded inside the vault: doing so would
 * notify an outside server whenever the private archive is opened.
 */
export function buildVaultMediaUrl(
  uri: string,
  activeFolder: string = "data"
): string {
  if (!uri) return "";
  const trimmed = uri.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("blob:")) return trimmed;
  if (/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  if (/^(?:https?:)?\/\//i.test(trimmed)) return "";

  let cleaned = trimmed.replace(/^\/+/, "");
  if (cleaned.startsWith("data/")) cleaned = cleaned.slice(5);
  else if (cleaned.startsWith("data1/")) cleaned = cleaned.slice(6);
  else if (cleaned.startsWith("data2/")) cleaned = cleaned.slice(6);

  const longPrefixRe =
    /^(?:.*\/)?your_instagram_activity\/messages\/inbox\/[^/]+\//i;
  cleaned = cleaned.replace(longPrefixRe, "");

  const folder = activeFolder === "tiktok" ? "data" : activeFolder;
  return `/api/vault?folder=${encodeURIComponent(folder)}&path=${encodeURIComponent(
    cleaned.replace(/^\/+/, "")
  )}`;
}

/**
 * Session-scoped, non-secret UI preferences (theme, wallpaper, font size).
 * Despite the historical name, this is not encryption; it must never be used for
 * credentials or vault content.
 */
export const SecureStorage = {
  async get(key: string): Promise<string | null> {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Ignore storage restrictions.
    }
  },
  remove(key: string): void {
    try {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions.
    }
  },
};
