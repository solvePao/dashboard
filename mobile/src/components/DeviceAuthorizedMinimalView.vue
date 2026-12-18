<script setup lang="ts">
import { ref } from "vue";
import {
  CalendarDays,
  Clock,
  Timer,
} from "@lucide/vue";
import type { UserProfile } from "../types/auth";
import DigitalClockView from "./clock/DigitalClockView.vue";
import AnalogClockView from "./clock/AnalogClockView.vue";
import MonthCalendarView from "./clock/MonthCalendarView.vue";

defineProps<{
  user: UserProfile;
}>();

type ClockViewMode = "digital" | "analog" | "calendar";

const STORAGE_KEY_MODE = "mo_clock_view_mode";
const STORAGE_KEY_ANIM = "mo_clock_smooth_anim";

// 1. View Mode Persistence
const savedMode = (typeof localStorage !== "undefined" &&
  localStorage.getItem(STORAGE_KEY_MODE)) as ClockViewMode | null;
const activeMode = ref<ClockViewMode>(
  savedMode && ["digital", "analog", "calendar"].includes(savedMode)
    ? savedMode
    : "digital"
);

function setMode(mode: ClockViewMode): void {
  activeMode.value = mode;
  try {
    localStorage.setItem(STORAGE_KEY_MODE, mode);
  } catch {
    // Ignore
  }
}

// 2. Animation Preference Persistence
const savedAnim = typeof localStorage !== "undefined" &&
  localStorage.getItem(STORAGE_KEY_ANIM);
const smoothAnimation = ref<boolean>(savedAnim !== "false"); // Default to true

function toggleAnimation(): void {
  smoothAnimation.value = !smoothAnimation.value;
  try {
    localStorage.setItem(STORAGE_KEY_ANIM, String(smoothAnimation.value));
  } catch {
    // Ignore
  }
}
</script>

<template>
  <div class="mo-minimal-root flex h-full w-full flex-col justify-between overflow-hidden select-none">
    <!-- Streamlined Header: Ultra-compact Status dot + View Switcher -->
    <div class="mo-minimal-header flex shrink-0 items-center justify-between gap-2 border-b border-border/50">
      <!-- Minimal status indicator: pulsing dot only -->
      <div class="flex items-center min-w-0 pr-1" title="Connected">
        <span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
      </div>

      <!-- Segmented View Mode Switcher -->
      <div class="flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5 shrink-0">
        <button
          type="button"
          class="mo-minimal-mode-btn inline-flex items-center gap-1 rounded-md text-[11px] font-medium transition-all"
          :class="
            activeMode === 'digital'
              ? 'bg-background text-foreground shadow-xs font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          "
          title="Digital Clock"
          aria-label="Digital Clock"
          @click="setMode('digital')"
        >
          <Clock class="h-3 w-3 shrink-0" />
          <span class="mo-minimal-mode-label">Digital</span>
        </button>

        <button
          type="button"
          class="mo-minimal-mode-btn inline-flex items-center gap-1 rounded-md text-[11px] font-medium transition-all"
          :class="
            activeMode === 'analog'
              ? 'bg-background text-foreground shadow-xs font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          "
          title="Analog Clock"
          aria-label="Analog Clock"
          @click="setMode('analog')"
        >
          <Timer class="h-3 w-3 shrink-0" />
          <span class="mo-minimal-mode-label">Analog</span>
        </button>

        <button
          type="button"
          class="mo-minimal-mode-btn inline-flex items-center gap-1 rounded-md text-[11px] font-medium transition-all"
          :class="
            activeMode === 'calendar'
              ? 'bg-background text-foreground shadow-xs font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          "
          title="Month Calendar"
          aria-label="Month Calendar"
          @click="setMode('calendar')"
        >
          <CalendarDays class="h-3 w-3 shrink-0" />
          <span class="mo-minimal-mode-label">Calendar</span>
        </button>
      </div>
    </div>

    <!-- Center Display: Active View with Transition Animation -->
    <div class="mo-minimal-clock flex-1 min-h-0 min-w-0 w-full flex flex-col items-center justify-center py-1 overflow-hidden">
      <Transition name="clock-fade" mode="out-in">
        <DigitalClockView
          v-if="activeMode === 'digital'"
          key="digital"
        />

        <AnalogClockView
          v-else-if="activeMode === 'analog'"
          key="analog"
          :smooth-animation="smoothAnimation"
          @toggle-animation="toggleAnimation"
        />

        <MonthCalendarView
          v-else-if="activeMode === 'calendar'"
          key="calendar"
        />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.mo-minimal-root {
  container: clock-panel / size;
  padding: clamp(0.45rem, 2.5cqh, 0.75rem) clamp(0.5rem, 2.5cqw, 0.875rem);
}

.mo-minimal-header {
  padding-bottom: clamp(0.3rem, 1.5cqh, 0.5rem);
}

.mo-minimal-mode-btn {
  padding: clamp(0.2rem, 1cqh, 0.3rem) clamp(0.375rem, 1.8cqw, 0.5rem);
}

.mo-minimal-mode-label {
  display: none;
}

@container clock-panel (min-width: 340px) {
  .mo-minimal-mode-label {
    display: inline;
  }
}

.clock-fade-enter-active,
.clock-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.clock-fade-enter-from {
  opacity: 0;
  transform: scale(0.97);
}

.clock-fade-leave-to {
  opacity: 0;
  transform: scale(1.03);
}
</style>
