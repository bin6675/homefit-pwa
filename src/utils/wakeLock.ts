export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function';
}

export class ScreenWakeLockController {
  private sentinel: WakeLockSentinel | null = null;
  private activeRequested = false;

  async acquire(): Promise<boolean> {
    this.activeRequested = true;
    if (!isWakeLockSupported()) return false;
    try {
      if (this.sentinel && !this.sentinel.released) {
        return true;
      }
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
      return true;
    } catch {
      this.sentinel = null;
      return false;
    }
  }

  async release(): Promise<void> {
    this.activeRequested = false;
    if (!this.sentinel) return;
    try {
      await this.sentinel.release();
    } catch {
      // Ignore release errors
    } finally {
      this.sentinel = null;
    }
  }

  async handleVisibilityChange(): Promise<boolean> {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && this.activeRequested) {
      return this.acquire();
    }
    return false;
  }
}
