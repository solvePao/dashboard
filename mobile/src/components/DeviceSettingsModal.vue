<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import {
  ArrowLeft,
  LayoutGrid,
  Loader2,
  LogOut,
  Maximize,
  Minimize,
  Monitor,
  Moon,
  ShieldCheck,
  UserRound,
} from "@lucide/vue";
import WidgetLayoutSettings from "./WidgetLayoutSettings.vue";
import { useDeviceAuth } from "../composables/useDeviceAuth";
import type { WidgetKey, WidgetSide } from "../types/layout";
import type { DashboardWidgetPanels } from "../widgets/registry";

const props = defineProps<{
  open: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  fullscreenPending: boolean;
  fullscreenError: string | null;
  widgetPanels: DashboardWidgetPanels;
  layoutSaveFailed: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "toggle-fullscreen"): void;
  (e: "move-widget", key: WidgetKey, side: WidgetSide, index: number): void;
  (e: "reset-layout"): void;
}>();

type SettingsTab = "layout" | "display" | "account";
const activeTab = ref<SettingsTab>("layout");

const tabs: { id: SettingsTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: "layout", label: "Layout", icon: LayoutGrid },
  { id: "display", label: "Display", icon: Monitor },
  { id: "account", label: "Account", icon: UserRound },
];

const {
  user,
  isAuthenticated,
  isDisconnecting,
  isConfirmingDisconnect,
  disconnectError,
  requestDisconnect,
  cancelDisconnect,
  disconnect,
} = useDeviceAuth();

async function handleDisconnect(): Promise<void> {
  await disconnect();
  if (!isAuthenticated.value) emit("close");
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === "Escape" && props.open) {
    if (isConfirmingDisconnect.value) {
      cancelDisconnect();
    } else {
      emit("close");
    }
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      window.addEventListener("keydown", handleKeydown);
    } else {
      window.removeEventListener("keydown", handleKeydown);
      cancelDisconnect();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Transition name="settings-page">
    <div
      v-if="open && isAuthenticated"
      class="mo-settings-page fixed inset-0 z-50 flex h-full w-full flex-col bg-background text-foreground overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-page-title"
      @touchmove.stop
      @wheel.stop
    >
      <!-- Top Bar -->
      <header class="mo-sp-header flex shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-card/70 backdrop-blur-sm">
        <div class="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            class="mo-sp-back inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition hover:bg-accent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Back to dashboard"
            @click="emit('close')"
          >
            <ArrowLeft class="h-4 w-4 shrink-0" />
            <span class="mo-sp-back-label">Back</span>
          </button>
          <h1 id="settings-page-title" class="mo-sp-title truncate font-semibold tracking-tight text-foreground">
            Settings
          </h1>
        </div>

        <div v-if="user" class="mo-sp-user-chip flex min-w-0 items-center gap-2 rounded-full border border-border/70 bg-background/70 pl-1 pr-2.5 py-0.5">
          <img
            v-if="user.picture_url"
            :src="user.picture_url"
            :alt="user.name || 'User avatar'"
            class="h-6 w-6 shrink-0 rounded-full object-cover"
          />
          <span v-else class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
            {{ (user.name || "U").charAt(0).toUpperCase() }}
          </span>
          <span class="truncate text-xs font-medium text-foreground">{{ user.name || user.email }}</span>
        </div>
      </header>

      <!-- Full-Width Body: Category Sidebar + Workspace -->
      <div class="mo-sp-body flex min-h-0 flex-1 flex-row overflow-hidden">
        <!-- Sidebar Navigation -->
        <nav class="mo-sp-nav flex shrink-0 flex-col gap-1 border-r border-border/70 bg-card/40" aria-label="Settings sections">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="mo-sp-tab flex w-full items-center gap-2.5 rounded-xl font-medium transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            "
            :aria-current="activeTab === tab.id ? 'page' : undefined"
            @click="activeTab = tab.id"
          >
            <component :is="tab.icon" class="h-4 w-4 shrink-0" />
            <span class="truncate">{{ tab.label }}</span>
          </button>
        </nav>

        <!-- Content Area -->
        <main class="mo-sp-main flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <!-- Tab: Layout -->
          <WidgetLayoutSettings
            v-if="activeTab === 'layout'"
            :panels="widgetPanels"
            :save-failed="layoutSaveFailed"
            @move="(key, side, index) => emit('move-widget', key, side, index)"
            @reset="emit('reset-layout')"
          />

          <!-- Tab: Display -->
          <section v-else-if="activeTab === 'display'" class="mo-sp-section flex flex-col gap-3" aria-label="Display settings">
            <div class="mo-sp-card flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card">
              <div class="flex min-w-0 items-center gap-3">
                <span class="mo-sp-card-icon flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Minimize v-if="isFullscreen" class="h-4 w-4" />
                  <Maximize v-else class="h-4 w-4" />
                </span>
                <div class="min-w-0">
                  <h2 class="mo-sp-card-title font-semibold text-foreground">Fullscreen Mode</h2>
                  <p class="mo-sp-card-desc text-muted-foreground truncate">
                    {{
                      fullscreenError ||
                      (!fullscreenSupported && !isFullscreen
                        ? 'Not supported in this browser'
                        : isFullscreen
                        ? 'Filling the entire screen'
                        : 'Hide browser bars for a clean display')
                    }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                class="mo-sp-action-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary font-semibold text-primary-foreground shadow-xs transition hover:opacity-95 active:scale-95 disabled:opacity-50"
                :disabled="fullscreenPending || (!fullscreenSupported && !isFullscreen)"
                @click="emit('toggle-fullscreen')"
              >
                <Loader2 v-if="fullscreenPending" class="h-4 w-4 animate-spin" />
                <span>{{ fullscreenPending ? 'Working…' : isFullscreen ? 'Exit' : 'Enter' }}</span>
              </button>
            </div>

            <div class="mo-sp-card flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card">
              <div class="flex min-w-0 items-center gap-3">
                <span class="mo-sp-card-icon flex shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                  <Moon class="h-4 w-4" />
                </span>
                <div class="min-w-0">
                  <h2 class="mo-sp-card-title font-semibold text-foreground">Appearance</h2>
                  <p class="mo-sp-card-desc text-muted-foreground truncate">OLED-friendly dark black interface</p>
                </div>
              </div>
              <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-medium text-foreground">
                Black Mode
              </span>
            </div>
          </section>

          <!-- Tab: Account -->
          <section v-else class="mo-sp-section flex flex-col gap-3" aria-label="Account and device connection">
            <!-- Profile & Connection Overview -->
            <div v-if="user" class="mo-sp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card">
              <div class="flex min-w-0 items-center gap-3">
                <img
                  v-if="user.picture_url"
                  :src="user.picture_url"
                  :alt="user.name || 'User avatar'"
                  class="mo-sp-avatar shrink-0 rounded-full border border-border object-cover"
                />
                <div v-else class="mo-sp-avatar flex shrink-0 items-center justify-center rounded-full bg-primary/15 text-base font-bold text-primary">
                  {{ (user.name || "U").charAt(0).toUpperCase() }}
                </div>
                <div class="min-w-0">
                  <h2 class="mo-sp-card-title font-semibold text-foreground truncate">{{ user.name || "Authorized User" }}</h2>
                  <p v-if="user.email" class="mo-sp-card-desc text-muted-foreground truncate">{{ user.email }}</p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <span class="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
                  <ShieldCheck class="h-3.5 w-3.5" />
                  Active
                </span>
                <span class="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-foreground">
                  6-Month Token
                </span>
              </div>
            </div>

            <!-- Disconnect Device Card -->
            <div class="mo-sp-card flex flex-col gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0">
                  <h2 class="mo-sp-card-title font-semibold text-foreground">Disconnect This Device</h2>
                  <p class="mo-sp-card-desc text-muted-foreground">
                    Removes the saved token and returns to the QR pairing screen.
                  </p>
                </div>

                <button
                  v-if="!isConfirmingDisconnect"
                  type="button"
                  class="mo-sp-action-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 font-semibold text-destructive transition hover:bg-destructive hover:text-white active:scale-95"
                  @click="requestDisconnect"
                >
                  <LogOut class="h-4 w-4 shrink-0" />
                  <span>Disconnect</span>
                </button>

                <div v-else class="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    :disabled="isDisconnecting"
                    class="mo-sp-action-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-destructive font-semibold text-white transition hover:bg-destructive/90 active:scale-95 disabled:opacity-50"
                    @click="handleDisconnect"
                  >
                    <Loader2 v-if="isDisconnecting" class="h-4 w-4 animate-spin shrink-0" />
                    <span>{{ isDisconnecting ? "Removing…" : "Confirm" }}</span>
                  </button>
                  <button
                    type="button"
                    :disabled="isDisconnecting"
                    class="mo-sp-action-btn inline-flex items-center justify-center rounded-xl border border-border bg-background font-medium text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-50"
                    @click="cancelDisconnect"
                  >
                    Cancel
                  </button>
                </div>
              </div>

              <p v-if="disconnectError" role="alert" class="text-xs font-medium text-destructive">
                {{ disconnectError }}
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.mo-settings-page {
  container: settings-page / size;
}

.mo-sp-header {
  padding:
    max(0.5rem, var(--mo-safe-top, 0px))
    max(0.875rem, var(--mo-safe-right, 0px))
    0.5rem
    max(0.875rem, var(--mo-safe-left, 0px));
}

.mo-sp-back {
  min-height: 2.125rem;
}

.mo-sp-title {
  font-size: 0.95rem;
}

.mo-sp-nav {
  width: clamp(7.25rem, 23cqw, 11.5rem);
  padding:
    0.75rem
    0.625rem
    max(0.75rem, var(--mo-safe-bottom, 0px))
    max(0.75rem, var(--mo-safe-left, 0px));
}

.mo-sp-tab {
  min-height: 2.5rem;
  padding: 0 0.75rem;
  font-size: 0.8rem;
}

.mo-sp-main {
  padding:
    0.75rem
    max(0.875rem, var(--mo-safe-right, 0px))
    max(0.75rem, var(--mo-safe-bottom, 0px))
    0.875rem;
  touch-action: pan-y;
}

.mo-sp-card {
  padding: 0.875rem 1rem;
}

.mo-sp-card-icon,
.mo-sp-avatar {
  width: 2.5rem;
  height: 2.5rem;
}

.mo-sp-card-title {
  font-size: 0.875rem;
}

.mo-sp-card-desc {
  font-size: 0.75rem;
}

.mo-sp-action-btn {
  min-height: 2.25rem;
  padding: 0 0.9rem;
  font-size: 0.78rem;
}

@container settings-page (max-height: 360px) or (max-width: 600px) {
  .mo-sp-header {
    padding:
      max(0.375rem, var(--mo-safe-top, 0px))
      max(0.625rem, var(--mo-safe-right, 0px))
      0.375rem
      max(0.625rem, var(--mo-safe-left, 0px));
  }

  .mo-sp-back {
    min-height: 1.95rem;
    padding-inline: 0.625rem;
  }

  .mo-sp-title {
    font-size: 0.875rem;
  }

  .mo-sp-nav {
    width: clamp(6.75rem, 22cqw, 8.75rem);
    padding:
      0.5rem
      0.5rem
      max(0.5rem, var(--mo-safe-bottom, 0px))
      max(0.5rem, var(--mo-safe-left, 0px));
  }

  .mo-sp-tab {
    min-height: 2.25rem;
    padding: 0 0.625rem;
    font-size: 0.75rem;
  }

  .mo-sp-main {
    padding:
      0.5rem
      max(0.625rem, var(--mo-safe-right, 0px))
      max(0.5rem, var(--mo-safe-bottom, 0px))
      0.625rem;
  }

  .mo-sp-card {
    padding: 0.65rem 0.75rem;
    border-radius: 0.875rem;
  }

  .mo-sp-card-icon,
  .mo-sp-avatar {
    width: 2.125rem;
    height: 2.125rem;
  }

  .mo-sp-card-title {
    font-size: 0.8rem;
  }

  .mo-sp-card-desc {
    font-size: 0.7rem;
  }

  .mo-sp-action-btn {
    min-height: 2rem;
    padding: 0 0.75rem;
    font-size: 0.725rem;
  }
}

.settings-page-enter-active,
.settings-page-leave-active {
  transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.settings-page-enter-from,
.settings-page-leave-to {
  opacity: 0;
  transform: scale(0.985);
}
</style>
