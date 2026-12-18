import { computed, ref } from "vue";
import { logger } from "../lib/logger";
import { ApiError } from "../api/client";
import {
  createDeviceSessionApi,
  checkDeviceAuthApi,
  disconnectDeviceApi,
  fetchMeApi,
  livePairingUrl,
  liveDeviceUrl,
} from "../api/deviceAuthApi";
import { liveSocket } from "../services/liveSocket";
import type { CheckAuthResponse } from "../types/auth";
import { generateSessionIdHex } from "../services/crypto";
import {
  getStoredDeviceToken,
  setStoredDeviceToken,
  removeStoredDeviceToken,
} from "../services/deviceStorage";
import type { UserProfile, AuthState } from "../types/auth";

export type { UserProfile, AuthState };

const STARTUP_TIMEOUT_MS = 10_000;
const MAX_AUTO_REGEN_RETRIES = 3;
const AUTO_REGEN_BASE_DELAY_MS = 2_000;
const savedLoginRetryMessage = "Saved login kept. Tap Check Status.";
const autoRegenExhaustedMessage = "Could not refresh pairing code. Tap Retry.";

const sessionId = ref<string>("");
const shortCode = ref<string>("");
const qrSvg = ref<string>("");
const expiresAt = ref<string>("");
const user = ref<UserProfile | null>(null);
const authState = ref<AuthState>("idle");
const statusMessage = ref<string>("");
const isDisconnecting = ref<boolean>(false);
const isConfirmingDisconnect = ref<boolean>(false);
const disconnectError = ref<string>("");

let pairingUnsubscribe: (() => void) | undefined;
let deviceUnsubscribe: (() => void) | undefined;
let autoRegenTimer: ReturnType<typeof setTimeout> | undefined;
let autoRetryCount = 0;
let pendingAutoRegen = false;
let visibilityBound = false;
let isCreatingSession = false;
let sessionGeneration = 0;

/** Fallback display pairing code when the backend omits short_code. */
export function deriveShortCode(id: string): string {
  return id ? id.slice(0, 6).toUpperCase() : "";
}

/// Observer hook for live device-socket pushes the auth flow itself
/// does not consume (e.g. `widgets_updated`). Widget sync subscribes
/// here instead of opening a second socket.
export type DeviceSocketEvent = {
  status?: string;
  message?: string;
  group_id?: string;
};

export type DeviceSocketListener = (event: DeviceSocketEvent) => void;

const deviceSocketListeners = new Set<DeviceSocketListener>();

export function subscribeDeviceSocket(listener: DeviceSocketListener): () => void {
  deviceSocketListeners.add(listener);
  return () => {
    deviceSocketListeners.delete(listener);
  };
}

function notifyDeviceSocketListeners(event: DeviceSocketEvent): void {
  for (const listener of deviceSocketListeners) {
    try {
      listener(event);
    } catch (err) {
      logger.warn("auth", "device socket listener failed", err);
    }
  }
}

/**
 * True only when the error proves the saved token was rejected (vs. the
 * backend being unreachable). Network failures must NOT clear the token.
 */
export function shouldClearStoredToken(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.status === 403);
}

export function useDeviceAuth() {
  const isAuthenticated = computed(() => authState.value === "authorized" && !!user.value);

  function closePairingSocket(): void {
    pairingUnsubscribe?.();
    pairingUnsubscribe = undefined;
  }

  function closeDeviceSocket(): void {
    deviceUnsubscribe?.();
    deviceUnsubscribe = undefined;
    liveSocket.disconnect();
  }

  function connectDeviceSocket(token: string): void {
    if (!token || authState.value !== "authorized") return;
    liveSocket.connect(liveDeviceUrl(token));
    if (deviceUnsubscribe) return;
    deviceUnsubscribe = liveSocket.subscribe("device", async (envelope) => {
      const body = envelope as DeviceSocketEvent;
      if (body.status === "revoked") {
        logger.warn("auth", "Device revoked by web dashboard");
        closeDeviceSocket();
        removeStoredDeviceToken();
        user.value = null;
        await createSession();
        statusMessage.value =
          "Device access was revoked from the web dashboard. Scan QR code to reconnect.";
      } else if (body.status === "widgets_updated" || body.status === "walkie_activate") {
        // Notify listeners (widgets refresh, walkie incoming call auto-activates)
        notifyDeviceSocketListeners(body);
      }
    });
  }

  function clearAutoRegenTimer(): void {
    if (autoRegenTimer) {
      clearTimeout(autoRegenTimer);
      autoRegenTimer = undefined;
    }
    pendingAutoRegen = false;
  }

  function isPageVisible(): boolean {
    return typeof document === "undefined" || document.visibilityState === "visible";
  }

  function isSessionPastExpiry(): boolean {
    if (!expiresAt.value) return false;
    const parsed = Date.parse(expiresAt.value);
    return !Number.isNaN(parsed) && Date.now() >= parsed;
  }

  function handleVisibilityChange(): void {
    if (!isPageVisible() || isAuthenticated.value || authState.value === "authorized") return;
    if (pendingAutoRegen || (authState.value === "pending" && isSessionPastExpiry())) {
      if (autoRetryCount >= MAX_AUTO_REGEN_RETRIES) return;
      pendingAutoRegen = false;
      scheduleAutoRegen(true);
    }
  }

  function ensureVisibilityListener(): void {
    if (visibilityBound || typeof document === "undefined") return;
    document.addEventListener("visibilitychange", handleVisibilityChange);
    visibilityBound = true;
  }

  function scheduleAutoRegen(immediate: boolean): void {
    ensureVisibilityListener();
    if (isAuthenticated.value || authState.value === "authorized") return;
    if (isCreatingSession) return;

    if (!isPageVisible()) {
      pendingAutoRegen = true;
      return;
    }

    if (autoRetryCount >= MAX_AUTO_REGEN_RETRIES) {
      clearAutoRegenTimer();
      authState.value = "error";
      statusMessage.value = autoRegenExhaustedMessage;
      return;
    }

    if (autoRegenTimer) return;

    const delayMs = immediate
      ? 0
      : AUTO_REGEN_BASE_DELAY_MS * Math.pow(2, Math.max(0, autoRetryCount - 1));

    autoRegenTimer = setTimeout(() => {
      autoRegenTimer = undefined;
      if (isAuthenticated.value || authState.value === "authorized") return;
      if (!isPageVisible()) {
        pendingAutoRegen = true;
        return;
      }
      void createSession(undefined, { auto: true });
    }, delayMs);
  }

  function applyAuthorized(body: CheckAuthResponse): boolean {
    if (body.status !== "authorized" || !body.token || !body.user) return false;
    clearAutoRegenTimer();
    autoRetryCount = 0;
    user.value = body.user;
    setStoredDeviceToken(body.token);
    authState.value = "authorized";
    statusMessage.value = "Successfully authorized!";
    logger.info("auth", "Device authorized successfully", { userId: body.user.id });
    closePairingSocket();
    connectDeviceSocket(body.token);
    return true;
  }

  function applyExpired(): void {
    if (isAuthenticated.value || authState.value === "authorized" || isCreatingSession) return;
    closePairingSocket();
    authState.value = "expired";
    statusMessage.value = "Pairing code expired. Generating a new code…";
    scheduleAutoRegen(true);
  }

  function handleLocalExpiry(): void {
    if (authState.value !== "pending" || isAuthenticated.value) return;
    applyExpired();
  }

  function connectPairingSocket(): void {
    if (!sessionId.value || authState.value === "authorized") return;
    liveSocket.connect(livePairingUrl(sessionId.value));
    if (pairingUnsubscribe) return;
    pairingUnsubscribe = liveSocket.subscribe("pairing", (envelope) => {
      const body = envelope as unknown as CheckAuthResponse;
      if (applyAuthorized(body)) return;
      if (body.status === "expired") applyExpired();
    });
  }

  async function restoreExistingToken(signal?: AbortSignal): Promise<boolean> {
    try {
      const stored = getStoredDeviceToken();
      if (!stored) return false;

      authState.value = "loading";
      statusMessage.value = "Verifying saved device token...";

      const body = await fetchMeApi(stored, signal);
      signal?.throwIfAborted();
      user.value = body.user;
      authState.value = "authorized";
      statusMessage.value = "Device is connected and authenticated";
      logger.info("auth", "Restored session with device token", { userId: body.user.id });
      connectDeviceSocket(stored);
      return true;
    } catch (err) {
      if (shouldClearStoredToken(err)) {
        logger.warn("auth", "Saved token rejected; clearing");
        removeStoredDeviceToken();
      } else {
        const message = err instanceof Error ? err.message : "Network error occurred";
        logger.warn("auth", "Token verification unreachable; keeping saved token", message);
        authState.value = "error";
        statusMessage.value = savedLoginRetryMessage;
      }
      return false;
    }
  }

  async function createSession(
    signal?: AbortSignal,
    options?: { auto?: boolean },
  ): Promise<void> {
    const isAuto = options?.auto === true;
    ensureVisibilityListener();
    if (!isAuto) {
      autoRetryCount = 0;
      clearAutoRegenTimer();
    } else if (isCreatingSession) {
      return;
    }

    const myGeneration = ++sessionGeneration;
    isCreatingSession = true;
    isConfirmingDisconnect.value = false;
    disconnectError.value = "";
    closePairingSocket();
    closeDeviceSocket();
    try {
      authState.value = "loading";
      statusMessage.value = isAuto ? "Generating a new pairing code…" : "Generating session ID...";
      sessionId.value = "";
      shortCode.value = "";
      qrSvg.value = "";
      expiresAt.value = "";

      const body = await createDeviceSessionApi(generateSessionIdHex(), signal);
      signal?.throwIfAborted();
      if (myGeneration !== sessionGeneration || isAuthenticated.value) return;

      autoRetryCount = 0;
      clearAutoRegenTimer();
      sessionId.value = body.session_id;
      shortCode.value = body.short_code || deriveShortCode(body.session_id);
      qrSvg.value = body.qr_svg;
      expiresAt.value = body.expires_at;
      authState.value = "pending";
      statusMessage.value = "Scan QR code or enter pairing code on the web dashboard.";
      connectPairingSocket();
      logger.info("auth", "Device pairing session created", {
        sessionId: body.session_id.slice(0, 8),
        shortCode: shortCode.value,
        auto: isAuto,
      });
    } catch (err) {
      if (myGeneration !== sessionGeneration || isAuthenticated.value) return;
      const message = signal?.aborted
        ? "Connection timed out. Try again."
        : err instanceof Error ? err.message : "Failed to initialize pairing session";
      logger.error("auth", "Error creating session", message);

      if (isAuto) {
        autoRetryCount += 1;
        if (autoRetryCount < MAX_AUTO_REGEN_RETRIES) {
          authState.value = "expired";
          statusMessage.value = "Retrying pairing code generation…";
          isCreatingSession = false;
          scheduleAutoRegen(false);
          return;
        }
        authState.value = "error";
        statusMessage.value = autoRegenExhaustedMessage;
        return;
      }

      authState.value = "error";
      statusMessage.value = message;
    } finally {
      if (myGeneration === sessionGeneration) {
        isCreatingSession = false;
      }
    }
  }

  async function init(): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), STARTUP_TIMEOUT_MS);
    try {
      const restored = await restoreExistingToken(controller.signal);
      if (restored || controller.signal.aborted) return;
      await createSession(controller.signal);
      if (getStoredDeviceToken()) {
        statusMessage.value = savedLoginRetryMessage;
      }
    } catch (err) {
      authState.value = "error";
      statusMessage.value = getStoredDeviceToken()
        ? savedLoginRetryMessage
        : "Could not start device pairing. Try again.";
      logger.error("auth", "Device auth initialization failed", err);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function checkAuth(): Promise<void> {
    // A saved-but-unverified token (e.g. offline at startup) is re-verified
    // first so the user has a retry path through the existing button.
    if (!isAuthenticated.value && getStoredDeviceToken()) {
      if (await restoreExistingToken()) return;
    }

    if (!sessionId.value) {
      await createSession();
      return;
    }

    if (authState.value === "authorized") return;

    authState.value = "checking";
    statusMessage.value = "Checking authorization status...";

    try {
      const body = await checkDeviceAuthApi(sessionId.value);

      if (applyAuthorized(body)) return;
      if (body.status === "expired") {
        applyExpired();
      } else {
        authState.value = "pending";
        statusMessage.value =
          "Device not authorized yet. Scan QR code or enter the 6-character code on the web dashboard — this page updates on its own once authorized.";
        connectPairingSocket();
      }
    } catch (err) {
      authState.value = "pending";
      const message = err instanceof Error ? err.message : "Failed to check authorization";
      statusMessage.value = message;
      logger.error("auth", "Check auth failed", message);
    }
  }

  /**
   * Self-disconnect: the backend delete must confirm before anything
   * local is cleared, so "disconnected" here always means "deleted on
   * the backend". Already-gone responses (401/403/404) are the same
   * end state and count as confirmed; network/5xx failures keep the
   * session untouched and surface a retry message.
   */
  function requestDisconnect(): void {
    disconnectError.value = "";
    isConfirmingDisconnect.value = true;
  }

  function cancelDisconnect(): void {
    if (isDisconnecting.value) return;
    disconnectError.value = "";
    isConfirmingDisconnect.value = false;
  }

  async function disconnect(): Promise<void> {
    if (isDisconnecting.value) return;
    disconnectError.value = "";
    const token = getStoredDeviceToken();
    if (!token) {
      closeDeviceSocket();
      user.value = null;
      authState.value = "idle";
      statusMessage.value = "";
      isConfirmingDisconnect.value = false;
      await createSession();
      return;
    }

    isDisconnecting.value = true;
    try {
      await disconnectDeviceApi(token);
    } catch (err) {
      const alreadyGone =
        err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 404);
      if (!alreadyGone) {
        disconnectError.value =
          "Could not disconnect from the backend. Check your connection and try again.";
        logger.error("auth", "Backend disconnect failed; staying connected", err);
        isDisconnecting.value = false;
        return;
      }
      logger.info("auth", "Device already deleted on backend; finishing disconnect");
    }

    closeDeviceSocket();
    clearAutoRegenTimer();
    autoRetryCount = 0;
    removeStoredDeviceToken();
    user.value = null;
    authState.value = "idle";
    statusMessage.value = "";
    isDisconnecting.value = false;
    isConfirmingDisconnect.value = false;
    logger.info("auth", "Device disconnected");
    await createSession();
  }

  return {
    sessionId,
    shortCode,
    qrSvg,
    expiresAt,
    user,
    authState,
    statusMessage,
    isDisconnecting,
    isConfirmingDisconnect,
    disconnectError,
    isAuthenticated,
    subscribeDeviceSocket,
    init,
    createSession,
    handleLocalExpiry,
    checkAuth,
    requestDisconnect,
    cancelDisconnect,
    disconnect,
  };
}
