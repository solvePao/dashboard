<script setup lang="ts">
import {
  AlertCircle,
  Clock,
  Loader2,
  Maximize,
  Minimize,
  Radio,
  RefreshCw,
  Smartphone,
} from "@lucide/vue";
import { useDeviceAuth } from "../composables/useDeviceAuth";
import { useOrientationLock } from "../composables/useOrientationLock";
import DevicePairingSteps from "./DevicePairingSteps.vue";

const { authState, statusMessage, checkAuth, createSession } = useDeviceAuth();
const { isFullscreen, fullscreenSupported, toggleFullscreen } = useOrientationLock();
</script>

<template>
  <div class="mo-pairing-instr-root flex h-full w-full flex-col justify-between overflow-hidden">
    <!-- Header -->
    <div class="mo-instr-header flex shrink-0 items-center justify-between gap-2 border-b border-border/60">
      <div class="flex min-w-0 items-center gap-2">
        <span class="mo-instr-header-icon flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Smartphone class="h-4 w-4" />
        </span>
        <span class="mo-instr-title truncate font-semibold tracking-tight text-foreground">
          Device Pairing
        </span>
      </div>

      <!-- Header Right: Quick Fullscreen & Reactive Status Pill -->
      <div class="flex shrink-0 items-center gap-1.5">
        <button
          v-if="fullscreenSupported"
          type="button"
          class="mo-instr-fs-btn inline-flex items-center justify-center rounded-lg border border-border/70 bg-card text-muted-foreground transition hover:bg-accent hover:text-foreground active:scale-95"
          :title="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
          :aria-label="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
          @click="toggleFullscreen"
        >
          <Minimize v-if="isFullscreen" class="h-3.5 w-3.5" />
          <Maximize v-else class="h-3.5 w-3.5" />
        </button>

        <!-- Status Pill -->
        <div
          v-if="authState === 'pending'"
          class="mo-instr-pill inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 font-medium text-emerald-400"
        >
          <span class="relative flex h-1.5 w-1.5 shrink-0">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
          </span>
          <span class="mo-instr-pill-label-full">Ready to Pair</span>
          <span class="mo-instr-pill-label-short">Ready</span>
        </div>

        <div
          v-else-if="authState === 'checking'"
          class="mo-instr-pill inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 font-medium text-primary"
        >
          <Loader2 class="h-3 w-3 shrink-0 animate-spin text-primary" />
          <span>Checking…</span>
        </div>

        <div
          v-else-if="authState === 'loading'"
          class="mo-instr-pill inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 font-medium text-primary"
        >
          <Loader2 class="h-3 w-3 shrink-0 animate-spin text-primary" />
          <span>Connecting…</span>
        </div>

        <div
          v-else-if="authState === 'expired'"
          class="mo-instr-pill inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 font-medium text-primary"
        >
          <RefreshCw class="h-3 w-3 shrink-0 animate-spin" />
          <span>Refreshing…</span>
        </div>

        <div
          v-else-if="authState === 'error'"
          class="mo-instr-pill inline-flex items-center gap-1 rounded-full border border-destructive/20 bg-destructive/10 font-medium text-destructive"
        >
          <AlertCircle class="h-3 w-3 shrink-0" />
          <span>Offline</span>
        </div>
      </div>
    </div>

    <!-- Body: Pairing steps -->
    <div class="mo-instr-body my-auto flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
      <DevicePairingSteps
        :auth-state="authState"
        :status-message="statusMessage"
        @refresh="() => createSession()"
        @check="checkAuth"
      />
    </div>

    <!-- Footer: Real-time status & Check Auth button -->
    <div class="mo-instr-footer flex shrink-0 items-center justify-between gap-2 border-t border-border/60 text-muted-foreground">
      <!-- Left: Real-time Connection State -->
      <div class="flex min-w-0 items-center gap-1.5 truncate">
        <template v-if="authState === 'checking'">
          <Loader2 class="h-3 w-3 animate-spin text-primary shrink-0" />
          <span class="truncate">Verifying…</span>
        </template>
        <template v-else-if="authState === 'loading'">
          <Loader2 class="h-3 w-3 animate-spin text-primary shrink-0" />
          <span class="truncate">Preparing session…</span>
        </template>
        <template v-else-if="authState === 'expired'">
          <Clock class="h-3 w-3 text-primary shrink-0" />
          <span class="truncate text-primary font-medium">Refreshing code…</span>
        </template>
        <template v-else-if="authState === 'error'">
          <AlertCircle class="h-3 w-3 text-destructive shrink-0" />
          <span class="truncate text-destructive font-medium">Connection failed</span>
        </template>
        <template v-else>
          <Radio class="h-3 w-3 text-emerald-400 shrink-0 animate-pulse" />
          <span class="mo-instr-status-full truncate">Listening for web authorization…</span>
          <span class="mo-instr-status-short truncate">Listening…</span>
        </template>
      </div>

      <!-- Right: Check Status Button -->
      <button
        type="button"
        class="mo-pairing-check-btn inline-flex shrink-0 items-center gap-1 rounded-md font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground active:scale-95 disabled:opacity-50"
        :disabled="authState === 'checking' || authState === 'loading'"
        aria-label="Check authorization status"
        title="Check authorization status"
        @click="checkAuth"
      >
        <Loader2 v-if="authState === 'checking' || authState === 'loading'" class="h-3 w-3 animate-spin text-primary" />
        <RefreshCw v-else class="h-3 w-3" />
        <span class="mo-instr-check-full">Check Status</span>
        <span class="mo-instr-check-short">Status</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.mo-pairing-instr-root {
  container: pairing-left / size;
  padding: clamp(0.5rem, 3.2cqh, 1.25rem) clamp(0.5rem, 3.2cqw, 1.25rem);
}

.mo-instr-header {
  padding-bottom: clamp(0.375rem, 2.2cqh, 0.75rem);
}

.mo-instr-header-icon,
.mo-instr-fs-btn {
  width: clamp(1.375rem, 7cqh, 1.75rem);
  height: clamp(1.375rem, 7cqh, 1.75rem);
}

.mo-instr-title {
  font-size: clamp(0.75rem, min(4.2cqw, 4.2cqh), 0.9rem);
}

.mo-instr-pill {
  padding: 0.125rem clamp(0.375rem, 2cqw, 0.625rem);
  font-size: clamp(0.6rem, min(3cqw, 3cqh), 0.7rem);
}

.mo-instr-body {
  padding-block: clamp(0.25rem, 1.8cqh, 0.5rem);
}

.mo-instr-footer {
  padding-top: clamp(0.35rem, 2cqh, 0.75rem);
  font-size: clamp(0.625rem, min(3.2cqw, 3.2cqh), 0.7rem);
}

.mo-pairing-check-btn {
  padding: clamp(0.15rem, 0.8cqh, 0.25rem) clamp(0.35rem, 1.8cqw, 0.625rem);
}

.mo-instr-pill-label-short,
.mo-instr-status-short,
.mo-instr-check-short {
  display: none;
}

@container pairing-left (max-width: 315px) {
  .mo-instr-pill-label-full,
  .mo-instr-status-full,
  .mo-instr-check-full {
    display: none;
  }

  .mo-instr-pill-label-short,
  .mo-instr-status-short,
  .mo-instr-check-short {
    display: inline;
  }
}
</style>
