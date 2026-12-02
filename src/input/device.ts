/**
 * Device features: wake lock, full screen, orientation lock.
 * Each feature is detected at run time. A device that does not have a
 * feature continues without it and without an error.
 */

/** True on a device with touch as its primary input (a phone or a tablet). */
export function isTouchDevice(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * Screen wake lock. The game holds it during play, because tilt play gives
 * no touch events and the screen can go dark. The browser releases the lock
 * when the page is hidden, so the game asks again when play continues.
 */
export class WakeLock {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  set(active: boolean): void {
    if (active === this.wanted) return;
    this.wanted = active;
    if (active) void this.request();
    else void this.release();
  }

  private async request(): Promise<void> {
    if (!('wakeLock' in navigator) || this.sentinel) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        if (this.sentinel === sentinel) this.sentinel = null;
      });
      this.sentinel = sentinel;
      // The state can change while the request is in progress.
      if (!this.wanted) await this.release();
    } catch {
      // The browser can refuse the lock (low battery, page not visible).
    }
  }

  private async release(): Promise<void> {
    const sentinel = this.sentinel;
    this.sentinel = null;
    try {
      await sentinel?.release();
    } catch {
      // The lock is already released.
    }
  }

  /** Call when the page is visible again: the browser released the lock while it was hidden. */
  refresh(): void {
    if (this.wanted && !this.sentinel) void this.request();
  }
}

/**
 * Try to go to full screen and lock the orientation to portrait. This must
 * be called from a user gesture. Safari on iPhone has no full-screen API for
 * pages: there, the "Rotate your device" overlay is used.
 */
export async function enterFullscreenPortrait(): Promise<void> {
  try {
    const root = document.documentElement;
    if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen({ navigationUI: 'hide' });
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (typeof orientation?.lock === 'function') await orientation.lock('portrait');
  } catch {
    // Not supported or not permitted. The game continues in the browser window.
  }
}

/** Register the service worker, and give it the list of files that the page loaded. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  const register = (): void => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const urls = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((url) => url.startsWith(location.origin));
        registration.active?.postMessage({ type: 'cache', urls });
      })
      .catch(() => {
        // No service worker: the game runs, but not offline.
      });
  };
  // The page can be loaded already when the game calls this function.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
