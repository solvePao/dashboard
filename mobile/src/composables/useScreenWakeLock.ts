import { onBeforeUnmount, onMounted } from "vue";
import { logger } from "../lib/logger";

export function useScreenWakeLock(): void {
  let wakeLock: WakeLockSentinel | null = null;
  let requestPending = false;
  let isMounted = false;

  async function requestWakeLock(): Promise<void> {
    if (
      !isMounted ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator) ||
      document.visibilityState !== "visible" ||
      wakeLock ||
      requestPending
    ) {
      return;
    }

    requestPending = true;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      if (!isMounted || document.visibilityState !== "visible") {
        await sentinel.release();
        return;
      }

      wakeLock = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeLock === sentinel) wakeLock = null;
      });
      logger.debug("wake-lock", "Screen wake lock acquired");
    } catch (error) {
      logger.debug("wake-lock", "Screen wake lock unavailable", error);
    } finally {
      requestPending = false;
    }
  }

  async function releaseWakeLock(): Promise<void> {
    const currentWakeLock = wakeLock;
    wakeLock = null;
    if (currentWakeLock && !currentWakeLock.released) {
      await currentWakeLock.release();
    }
  }

  function handleVisibilityChange(): void {
    if (document.visibilityState === "visible") {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }
  }

  onMounted(() => {
    isMounted = true;
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void requestWakeLock();
  });

  onBeforeUnmount(() => {
    isMounted = false;
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    void releaseWakeLock();
  });
}
