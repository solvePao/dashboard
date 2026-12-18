<script setup lang="ts">
import { ref } from "vue";
import { X, KeyRound, Copy, Check, RotateCcw } from "@lucide/vue";
import { useWalkieDeviceCode } from "../../composables/useWalkieDeviceCode";

const props = defineProps<{
  open: boolean;
  unassigned?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { activeCode, expiry, busy, error, message, generate, cancel, copy } = useWalkieDeviceCode(() => props.open);
const copied = ref(false);

async function handleCopy(): Promise<void> {
  await copy();
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
}
</script>

<template>
  <transition name="sheet-backdrop">
    <div
      v-if="open"
      class="absolute inset-0 z-40 flex flex-col justify-end bg-black/60 backdrop-blur-xs"
      @click.self="emit('close')"
      @touchstart.stop
      @touchend.stop
      @wheel.stop
    >
      <transition name="sheet-content" appear>
        <div
          class="relative z-10 mx-auto flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border-t border-border bg-card text-card-foreground shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="device-code-title"
        >
          <!-- Header -->
          <div class="caller-code-header flex shrink-0 items-center justify-between gap-2 border-b border-border/60">
            <div class="flex min-w-0 items-center gap-2">
              <div class="caller-code-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <KeyRound class="h-3.5 w-3.5" />
              </div>
              <div class="min-w-0">
                <h3 id="device-code-title" class="caller-code-title truncate font-semibold">Add device to group</h3>
                <p class="caller-code-subtitle truncate text-muted-foreground">Share code with group owner</p>
              </div>
            </div>
            <button
              type="button"
              class="caller-code-close flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <div class="min-h-0 overflow-y-auto overscroll-contain">
            <div class="caller-code-body flex flex-col">
              <!-- Code display card -->
              <div v-if="activeCode" class="caller-code-card relative overflow-hidden rounded-xl border border-primary/25 bg-muted/40 text-center">
                <p class="caller-code-label font-medium uppercase tracking-wider text-muted-foreground">6-digit pairing code</p>
                <p class="caller-code-digits font-mono font-bold tracking-[0.22em] text-foreground select-all" aria-label="Device code">
                  {{ activeCode.code }}
                </p>
                <div class="caller-code-expiry flex items-center justify-center gap-2 text-muted-foreground">
                  <span class="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>Single use · expires at {{ expiry }}</span>
                </div>
              </div>

              <!-- Helper text when no code is active -->
              <div v-else class="caller-code-empty rounded-xl border border-dashed border-border text-center">
                <KeyRound class="caller-code-empty-icon mx-auto text-muted-foreground/50" />
                <p class="text-xs font-medium text-foreground">No active code</p>
                <p class="caller-code-helper mt-1 text-muted-foreground leading-relaxed">
                  Generate a 10-minute code to let a group owner admit this device to their Caller group.
                </p>
              </div>

              <!-- Alert messages -->
              <p v-if="error" role="alert" class="rounded-lg border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
                {{ error }}
              </p>
              <p v-if="message" role="status" class="rounded-lg border border-border bg-muted/50 p-2 text-xs text-muted-foreground">
                {{ message }}
              </p>

              <!-- Actions -->
              <div class="flex flex-col gap-1.5">
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    :disabled="busy"
                    class="caller-code-btn inline-flex flex-[2_1_7.5rem] items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50 transition active:scale-95"
                    @click="generate"
                  >
                    <RotateCcw v-if="activeCode" class="h-3.5 w-3.5" />
                    <span>{{ activeCode ? 'Generate new code' : 'Generate device code' }}</span>
                  </button>

                  <button
                    v-if="activeCode"
                    type="button"
                    :disabled="busy"
                    class="caller-code-btn inline-flex flex-[1_1_4.5rem] items-center justify-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 transition active:scale-95"
                    @click="handleCopy"
                  >
                    <Check v-if="copied" class="h-3.5 w-3.5 text-emerald-500" />
                    <Copy v-else class="h-3.5 w-3.5" />
                    <span>{{ copied ? 'Copied' : 'Copy' }}</span>
                  </button>
                </div>

                <button
                  v-if="activeCode"
                  type="button"
                  :disabled="busy"
                  class="min-h-9 rounded-full py-1 text-center text-xs text-muted-foreground hover:text-destructive disabled:opacity-50 transition"
                  @click="cancel"
                >
                  Cancel active code
                </button>
              </div>

              <!-- Footnote -->
              <p class="caller-code-footnote text-center text-[10px] leading-relaxed text-muted-foreground">
                Generating a code does not transmit audio. Your microphone stays off until you explicitly enable it.
              </p>
            </div>
          </div>
        </div>
      </transition>
    </div>
  </transition>
</template>

<style scoped>
.caller-code-header {
  padding: 0.5rem 0.875rem;
}

.caller-code-title {
  font-size: 0.8rem;
}

.caller-code-subtitle {
  font-size: 0.65rem;
}

.caller-code-body {
  gap: 0.625rem;
  padding: 0.75rem 0.875rem;
}

.caller-code-card {
  padding: 0.75rem;
}

.caller-code-label {
  font-size: 0.625rem;
}

.caller-code-digits {
  margin-top: 0.2rem;
  font-size: clamp(1.375rem, 8cqw, 1.875rem);
}

.caller-code-expiry {
  margin-top: 0.25rem;
  font-size: 0.65rem;
}

.caller-code-empty {
  padding: 0.875rem;
}

.caller-code-empty-icon {
  width: 1.75rem;
  height: 1.75rem;
  margin-bottom: 0.375rem;
}

.caller-code-helper {
  font-size: 0.65rem;
}

.caller-code-btn {
  min-height: 2.5rem;
}

@container caller (max-width: 340px) or (max-height: 340px) {
  .caller-code-header { padding: 0.25rem 0.625rem; }
  .caller-code-body { gap: 0.45rem; padding: 0.5rem 0.625rem; }
  .caller-code-card,
  .caller-code-empty { padding: 0.5rem; }
  .caller-code-btn { min-height: 2.25rem; }
  .caller-code-footnote { display: none; }
}


.sheet-backdrop-enter-active,
.sheet-backdrop-leave-active {
  transition: opacity 0.25s ease;
}

.sheet-backdrop-enter-from,
.sheet-backdrop-leave-to {
  opacity: 0;
}

.sheet-content-enter-active {
  transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.sheet-content-leave-active {
  transition: transform 0.22s ease-in;
}

.sheet-content-enter-from,
.sheet-content-leave-to {
  transform: translateY(100%);
}
</style>
