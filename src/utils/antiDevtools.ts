declare global {
  interface Window {
    __VAULT_DEVTOOLS_LOCKED__?: boolean;
  }
}

type LockdownListener = (locked: boolean) => void;
const listeners = new Set<LockdownListener>();

export function isDevToolsLocked(): boolean {
  return Boolean(typeof window !== "undefined" && window.__VAULT_DEVTOOLS_LOCKED__);
}

export function triggerDevToolsLockdown(): void {
  if (typeof window === "undefined") return;
  if (window.__VAULT_DEVTOOLS_LOCKED__) return;

  window.__VAULT_DEVTOOLS_LOCKED__ = true;

  try {
    sessionStorage.removeItem("vault_access_token");
    sessionStorage.removeItem("active_vault_session");
    localStorage.removeItem("passcode");
  } catch {
    // Ignore storage access errors
  }

  try {
    console.clear();
  } catch {
    // Ignore
  }

  listeners.forEach((cb) => {
    try {
      cb(true);
    } catch {
      // Ignore listener errors
    }
  });
}

export function subscribeDevToolsLockdown(cb: LockdownListener): () => void {
  listeners.add(cb);
  if (isDevToolsLocked()) {
    cb(true);
  }
  return () => {
    listeners.delete(cb);
  };
}

function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(
    navigator.userAgent
  );
}

let initialized = false;

export function initAntiDevTools(onClearSensitiveState?: () => void): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  if (onClearSensitiveState) {
    subscribeDevToolsLockdown(() => onClearSensitiveState());
  }

  // Silence console output so sensitive objects cannot be inspected
  try {
    const noop = () => {};
    console.log = noop;
    console.info = noop;
    console.debug = noop;
    console.warn = noop;
    console.table = noop;
    console.dir = noop;
  } catch {
    // Ignore read-only console properties
  }

  const isTopStandaloneDesktop = window.self === window.top && !isMobileBrowser();
  let baseWidthGap = isTopStandaloneDesktop
    ? Math.max(0, window.outerWidth - window.innerWidth)
    : 0;
  let baseHeightGap = isTopStandaloneDesktop
    ? Math.max(0, window.outerHeight - window.innerHeight)
    : 0;
  let lastOuterW = window.outerWidth;
  let lastOuterH = window.outerHeight;

  // Check if docked DevTools was already open at page load on standard 1x desktop display
  if (
    isTopStandaloneDesktop &&
    window.devicePixelRatio === 1 &&
    (baseWidthGap > 320 || baseHeightGap > 340)
  ) {
    triggerDevToolsLockdown();
    return;
  }

  const checkResizeDifferential = () => {
    if (!isTopStandaloneDesktop || window.__VAULT_DEVTOOLS_LOCKED__) return;
    const widthGap = window.outerWidth - window.innerWidth;
    const heightGap = window.outerHeight - window.innerHeight;
    const outerChanged =
      Math.abs(window.outerWidth - lastOuterW) > 50 ||
      Math.abs(window.outerHeight - lastOuterH) > 50;

    if (outerChanged) {
      // Browser window itself resized/maximized: recalibrate if gap shrunk
      if (widthGap < baseWidthGap) baseWidthGap = Math.max(0, widthGap);
      if (heightGap < baseHeightGap) baseHeightGap = Math.max(0, heightGap);
      lastOuterW = window.outerWidth;
      lastOuterH = window.outerHeight;
    }

    // If inner viewport shrank drastically without outer window resizing -> docked DevTools opened!
    if (widthGap - baseWidthGap > 170 || heightGap - baseHeightGap > 170) {
      triggerDevToolsLockdown();
    }
  };

  const runDebuggerTrap = () => {
    if (window.__VAULT_DEVTOOLS_LOCKED__ || document.hidden) return;
    try {
      const t0 = performance.now();
      // eslint-disable-next-line no-debugger
      debugger;
      const elapsed = performance.now() - t0;
      if (elapsed > 120) {
        triggerDevToolsLockdown();
      }
    } catch {
      // Ignore
    }
  };

  window.addEventListener("resize", checkResizeDifferential, { passive: true });
  document.addEventListener(
    "dragstart",
    (e) => {
      e.preventDefault();
    },
    true
  );

  // Run initial check immediately
  runDebuggerTrap();

  // Continuous periodic guard
  window.setInterval(() => {
    if (window.__VAULT_DEVTOOLS_LOCKED__) return;
    checkResizeDifferential();
    runDebuggerTrap();
  }, 900);
}
