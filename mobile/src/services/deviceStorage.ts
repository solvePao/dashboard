import { logger } from "../lib/logger";

const DEVICE_TOKEN_KEY = "dashboard.mobile.device_token";

export function getStoredDeviceToken(): string | null {
  try {
    return localStorage.getItem(DEVICE_TOKEN_KEY);
  } catch (error) {
    logger.error("storage", "could not read saved device session", error);
    return null;
  }
}

export function setStoredDeviceToken(token: string): void {
  try {
    localStorage.setItem(DEVICE_TOKEN_KEY, token);
  } catch (error) {
    logger.error("storage", "could not save device session", error);
  }
}

export function removeStoredDeviceToken(): void {
  try {
    localStorage.removeItem(DEVICE_TOKEN_KEY);
  } catch (error) {
    logger.error("storage", "could not remove saved device session", error);
  }
}

