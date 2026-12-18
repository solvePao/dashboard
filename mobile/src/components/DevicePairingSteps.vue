<script setup lang="ts">
import { computed } from "vue";
import { AlertCircle, Laptop, Plus, Radio, RefreshCw, ScanLine } from "@lucide/vue";
import type { AuthState } from "../types/auth";

const props = defineProps<{
  authState: AuthState;
  statusMessage: string;
}>();

const emit = defineEmits<{
  (e: "refresh"): void;
  (e: "check"): void;
}>();

const isNotableStatusMessage = computed(() => {
  if (!props.statusMessage) return false;
  if (props.authState === "expired" || props.authState === "error") return true;
  const lower = props.statusMessage.toLowerCase();
  return (
    lower.includes("revoked") ||
    lower.includes("error") ||
    lower.includes("failed") ||
    lower.includes("saved login kept")
  );
});
</script>

<template>
  <div class="mo-steps-root flex w-full flex-col">
    <!-- Intro / Cue -->
    <div class="mo-steps-intro-row flex items-center justify-between">
      <p class="mo-steps-intro font-medium text-muted-foreground">
        Connect this companion screen in 3 quick steps:
      </p>
    </div>

    <!-- 3 Actionable Step Cards -->
    <div class="mo-steps-list flex flex-col">
      <!-- Step 1 -->
      <div
        class="mo-steps-item-1 mo-step-card flex items-center rounded-xl border border-border/70 bg-card/60 transition hover:bg-accent/40 shadow-2xs"
      >
        <span
          class="mo-steps-num-1 mo-step-icon flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Laptop class="h-3.5 w-3.5" />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-mono text-[10px] font-semibold text-primary shrink-0">01</span>
            <span class="mo-steps-text-1 mo-step-title font-semibold text-foreground tracking-tight truncate">Open Web Dashboard</span>
          </div>
          <p class="mo-step-desc text-[11px] text-muted-foreground truncate">
            Sign in with Google on your computer or tablet
          </p>
        </div>
      </div>

      <!-- Step 2 -->
      <div
        class="mo-steps-item-2 mo-step-card flex items-center rounded-xl border border-border/70 bg-card/60 transition hover:bg-accent/40 shadow-2xs"
      >
        <span
          class="mo-steps-num-2 mo-step-icon flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Plus class="h-3.5 w-3.5" />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-mono text-[10px] font-semibold text-primary shrink-0">02</span>
            <span class="mo-steps-text-2 mo-step-title font-semibold text-foreground tracking-tight truncate">Click "Add Device"</span>
          </div>
          <p class="mo-step-desc text-[11px] text-muted-foreground truncate">
            Found in the top navigation bar of the dashboard
          </p>
        </div>
      </div>

      <!-- Step 3 -->
      <div
        class="mo-steps-item-3 mo-step-card flex items-center rounded-xl border border-border/70 bg-card/60 transition hover:bg-accent/40 shadow-2xs"
      >
        <span
          class="mo-steps-num-3 mo-step-icon flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <ScanLine class="h-3.5 w-3.5" />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-mono text-[10px] font-semibold text-primary shrink-0">03</span>
            <span class="mo-steps-text-3 mo-step-title font-semibold text-foreground tracking-tight truncate">Scan QR or Enter Code</span>
          </div>
          <p class="mo-step-desc text-[11px] text-muted-foreground truncate">
            Point camera at the QR or type the 6-character code
          </p>
        </div>
      </div>
    </div>

    <!-- Real-time Auto-Pairing Notice -->
    <div
      v-if="authState !== 'expired' && authState !== 'error'"
      class="mo-steps-live-cue flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 text-primary"
    >
      <Radio class="h-3.5 w-3.5 shrink-0 animate-pulse text-primary" />
      <span class="mo-steps-live-full truncate">Auto-pairs in real time — keep this screen open while approving</span>
      <span class="mo-steps-live-short truncate">Auto-pairs live — keep screen open</span>
    </div>

    <!-- Expired Auto-Regenerating Notice -->
    <div
      v-else-if="authState === 'expired'"
      class="mo-steps-feedback mo-steps-expired-cue flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/10 text-primary"
    >
      <div class="flex items-center gap-2 min-w-0">
        <RefreshCw class="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
        <span class="text-[11px] truncate">Code expired — regenerating…</span>
      </div>
    </div>

    <!-- Error or Special Status Banner -->
    <div
      v-else-if="isNotableStatusMessage"
      class="mo-steps-feedback mo-steps-status-cue flex items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/10 text-destructive"
    >
      <div class="flex items-center gap-2 min-w-0">
        <AlertCircle class="h-3.5 w-3.5 shrink-0 text-destructive" />
        <span class="text-[11px] truncate">{{ statusMessage }}</span>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded bg-destructive px-2 py-1 text-[11px] font-medium text-white shadow-2xs transition hover:bg-destructive/90 shrink-0 active:scale-95"
        @click="emit('refresh')"
      >
        <RefreshCw class="h-3 w-3" />
        <span>Retry</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.mo-steps-root {
  gap: clamp(0.35rem, 2.2cqh, 0.625rem);
}

.mo-steps-intro {
  font-size: clamp(0.65rem, min(3.2cqw, 3.2cqh), 0.75rem);
}

.mo-steps-list {
  gap: clamp(0.3rem, 1.8cqh, 0.5rem);
}

.mo-step-card {
  gap: clamp(0.45rem, 2.4cqw, 0.625rem);
  padding: clamp(0.35rem, 2cqh, 0.625rem) clamp(0.45rem, 2.4cqw, 0.625rem);
}

.mo-step-icon {
  width: clamp(1.45rem, 7cqh, 1.75rem);
  height: clamp(1.45rem, 7cqh, 1.75rem);
}

.mo-step-title {
  font-size: clamp(0.68rem, min(3.6cqw, 3.8cqh), 0.78rem);
}

.mo-steps-live-cue,
.mo-steps-feedback {
  padding: clamp(0.3rem, 1.6cqh, 0.5rem) clamp(0.45rem, 2.2cqw, 0.625rem);
  font-size: clamp(0.6rem, min(3cqw, 3cqh), 0.7rem);
}

.mo-steps-live-short {
  display: none;
}

@container pairing-left (max-width: 320px) {
  .mo-steps-live-full {
    display: none;
  }

  .mo-steps-live-short {
    display: inline;
  }
}

@container pairing-left (max-height: 340px) {
  .mo-steps-intro-row,
  .mo-step-desc {
    display: none;
  }

  .mo-step-card {
    border-radius: 0.625rem;
    padding: 0.375rem 0.5rem;
  }
}

@container pairing-left (max-height: 270px) {
  .mo-steps-live-cue {
    display: none;
  }
}
</style>
