<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { Check, Clock, Copy, QrCode, RefreshCw } from "@lucide/vue";
import type { AuthState } from "../types/auth";
import { formatExpiryCountdown } from "../lib/format";

const props = defineProps<{
  authState: AuthState;
  qrSvg: string;
  shortCode: string;
  expiresAt: string;
}>();

const emit = defineEmits<{
  (e: "refresh"): void;
  (e: "expired"): void;
}>();

const copied = ref(false);
let lastExpiredSessionKey = "";

// Render backend SVG through <img> so embedded scripts can never execute.
const qrImgSrc = computed(() =>
  props.qrSvg ? `data:image/svg+xml;utf8,${encodeURIComponent(props.qrSvg)}` : "",
);

const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;

const expiryMs = computed(() => {
  const parsed = Date.parse(props.expiresAt);
  return Number.isNaN(parsed) ? null : parsed;
});

function checkLocalExpiry(): void {
  if (props.authState !== "pending" || !props.expiresAt || expiryMs.value === null) return;
  if (now.value >= expiryMs.value && lastExpiredSessionKey !== props.expiresAt) {
    lastExpiredSessionKey = props.expiresAt;
    emit("expired");
  }
}

watch(
  () => [props.expiresAt, props.authState] as const,
  ([nextExpires, nextState]) => {
    if (nextState !== "pending") return;
    if (nextExpires && nextExpires !== lastExpiredSessionKey) {
      now.value = Date.now();
      checkLocalExpiry();
    }
  },
);

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now();
    checkLocalExpiry();
  }, 1000);
  checkLocalExpiry();
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

const countdownText = computed(() =>
  expiryMs.value === null ? "" : formatExpiryCountdown(expiryMs.value - now.value),
);

async function copyCode(): Promise<void> {
  if (!props.shortCode) return;
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(props.shortCode);
    } else {
      throw new Error("Clipboard API unavailable");
    }
  } catch {
    // Fallback for non-secure contexts where navigator.clipboard is missing.
    try {
      const area = document.createElement("textarea");
      area.value = props.shortCode;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    } catch {
      // Clipboard unavailable; the code stays visible for manual entry.
    }
  }
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
}
</script>

<template>
  <div class="mo-pairing-root flex h-full w-full flex-col justify-between overflow-hidden">
    <!-- Header: Aligns with DeviceLeftPanel header -->
    <div class="mo-pairing-header flex shrink-0 items-center justify-between border-b border-border/60">
      <div class="flex min-w-0 items-center gap-2">
        <span class="mo-pairing-header-icon flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <QrCode class="h-4 w-4" />
        </span>
        <span class="mo-pairing-title truncate font-semibold tracking-tight text-foreground">
          Pairing Code &amp; QR
        </span>
      </div>
    </div>

    <!-- Body: QR Code & 6-character code pill -->
    <div class="mo-pairing-body my-auto flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden">
      <!-- QR Code Display with container-relative bounds -->
      <div
        class="mo-pairing-qr-box relative flex shrink-0 aspect-square items-center justify-center rounded-xl border border-border/80 bg-white shadow-xs transition hover:shadow-sm dark:bg-white"
      >
        <!-- Auto-regenerating / Loading overlay -->
        <div
          v-if="authState === 'loading' || authState === 'expired'"
          class="mo-pairing-loading flex flex-col items-center justify-center gap-1.5 text-center text-xs text-neutral-600"
        >
          <RefreshCw class="mo-pairing-loading-icon h-5 w-5 animate-spin text-primary" />
          <span class="mo-pairing-loading-text text-[11px] leading-tight">
            {{ authState === 'expired' ? 'Refreshing…' : 'Generating…' }}
          </span>
        </div>

        <!-- Backend SVG via <img>: scripts inside cannot execute -->
        <img
          v-else-if="qrImgSrc"
          :src="qrImgSrc"
          alt="Device pairing QR code"
          class="mo-pairing-qr-img h-full w-full object-contain"
        />

        <!-- Error overlay -->
        <div
          v-else-if="authState === 'error'"
          class="mo-pairing-error flex flex-col items-center justify-center gap-1.5 p-1 text-center text-xs text-neutral-600"
        >
          <p class="mo-pairing-error-title font-semibold text-destructive leading-tight">Could not load QR</p>
          <button
            type="button"
            class="mo-pairing-retry-btn inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground shadow-xs"
            @click="emit('refresh')"
          >
            <RefreshCw class="mo-pairing-retry-icon h-3 w-3" />
            <span>Retry</span>
          </button>
        </div>

        <!-- Idle placeholder -->
        <div
          v-else
          class="mo-pairing-idle flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-600"
        >
          <span class="mo-pairing-idle-text text-[11px]">Preparing…</span>
        </div>
      </div>

      <!-- 6-Character Short Pairing Code -->
      <div class="mo-pairing-code-block flex shrink-0 flex-col items-center">
        <span class="mo-pairing-code-label text-muted-foreground">Pairing Code</span>
        <div class="mo-pairing-code-row flex items-center gap-1.5">
          <div
            class="mo-pairing-code-value flex items-center justify-center rounded-lg border border-primary/30 bg-primary/5 font-mono font-bold tracking-widest text-primary shadow-xs"
          >
            {{ shortCode || "------" }}
          </div>
          <button
            type="button"
            class="mo-pairing-copy-btn inline-flex shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-accent hover:text-foreground active:scale-95 shadow-xs"
            :title="copied ? 'Copied' : 'Copy code'"
            :aria-label="copied ? 'Copied pairing code' : 'Copy pairing code'"
            @click="copyCode"
          >
            <Check v-if="copied" class="mo-pairing-copied-icon h-3.5 w-3.5 text-emerald-500" />
            <Copy v-else class="mo-pairing-copy-icon h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Footer: Expiry countdown on left, Refresh on right -->
    <div class="mo-pairing-footer flex shrink-0 items-center justify-between gap-2 border-t border-border/60 text-muted-foreground">
      <span class="mo-pairing-countdown flex min-w-0 items-center gap-1 truncate">
        <Clock class="h-3 w-3 shrink-0 text-muted-foreground/80" />
        <span v-if="authState === 'expired'" class="truncate">Regenerating code…</span>
        <span v-else-if="countdownText" class="truncate">
          <span class="mo-pairing-expiry-prefix">Code expires in </span>{{ countdownText }}
        </span>
        <span v-else class="truncate">
          <span class="mo-pairing-expiry-prefix">Code expires in </span>2m
        </span>
      </span>

      <button
        type="button"
        class="mo-pairing-refresh-btn inline-flex shrink-0 items-center gap-1 rounded-md font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50"
        :disabled="authState === 'loading'"
        @click="emit('refresh')"
      >
        <RefreshCw class="mo-pairing-refresh-icon h-3 w-3 shrink-0" :class="authState === 'loading' && 'animate-spin'" />
        <span class="mo-pairing-refresh-label-full">Refresh Code</span>
        <span class="mo-pairing-refresh-label-short">Refresh</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.mo-pairing-root {
  container: pairing / size;
  padding: clamp(0.5rem, 3.2cqh, 1.25rem) clamp(0.5rem, 3.2cqw, 1.25rem);
}

.mo-pairing-header {
  padding-bottom: clamp(0.375rem, 2.2cqh, 0.75rem);
}

.mo-pairing-header-icon {
  width: clamp(1.375rem, 7cqh, 1.75rem);
  height: clamp(1.375rem, 7cqh, 1.75rem);
}

.mo-pairing-title {
  font-size: clamp(0.75rem, min(4.2cqw, 4.2cqh), 0.9rem);
}

.mo-pairing-body {
  padding-block: clamp(0.25rem, 1.8cqh, 0.625rem);
  gap: clamp(0.3rem, 2.2cqh, 0.75rem);
}

.mo-pairing-qr-box {
  width: clamp(5rem, min(62cqw, 50cqh), 12.5rem);
  height: auto;
  max-width: 100%;
  max-height: 100%;
  padding: clamp(0.25rem, 1.6cqh, 0.5rem);
}

.mo-pairing-code-block {
  gap: clamp(0.125rem, 0.8cqh, 0.25rem);
}

.mo-pairing-code-label {
  font-size: clamp(0.575rem, 2.8cqh, 0.7rem);
  line-height: 1.1;
}

.mo-pairing-code-value {
  padding: clamp(0.125rem, 0.9cqh, 0.3rem) clamp(0.45rem, 3cqw, 0.875rem);
  font-size: clamp(0.875rem, min(6.2cqw, 6cqh), 1.3rem);
  line-height: 1.25;
}

.mo-pairing-copy-btn {
  width: clamp(1.625rem, 7.5cqh, 2.125rem);
  height: clamp(1.625rem, 7.5cqh, 2.125rem);
}

.mo-pairing-footer {
  padding-top: clamp(0.35rem, 2cqh, 0.75rem);
  font-size: clamp(0.625rem, min(3.2cqw, 3.2cqh), 0.7rem);
}

.mo-pairing-refresh-btn {
  padding: clamp(0.15rem, 0.8cqh, 0.25rem) clamp(0.35rem, 1.8cqw, 0.5rem);
}

.mo-pairing-refresh-label-short {
  display: none;
}

@container pairing (max-width: 310px) {
  .mo-pairing-expiry-prefix {
    display: none;
  }

  .mo-pairing-refresh-label-full {
    display: none;
  }

  .mo-pairing-refresh-label-short {
    display: inline;
  }
}

@container pairing (max-height: 295px) {
  .mo-pairing-code-label {
    display: none;
  }
}
</style>
