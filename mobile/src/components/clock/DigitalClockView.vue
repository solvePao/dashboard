<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { CalendarDays, Sparkles } from "@lucide/vue";

const now = ref(new Date());
let timer: ReturnType<typeof setInterval> | undefined;

const is24Hour = ref(false);

// Load 24h preference from localStorage if available
try {
  const saved = localStorage.getItem("mo_clock_24h");
  if (saved !== null) {
    is24Hour.value = saved === "true";
  }
} catch {
  // Ignore localStorage issues
}

function toggle24Hour(): void {
  is24Hour.value = !is24Hour.value;
  try {
    localStorage.setItem("mo_clock_24h", String(is24Hour.value));
  } catch {
    // Ignore
  }
}

function updateTime(): void {
  now.value = new Date();
}

onMounted(() => {
  updateTime();
  timer = setInterval(updateTime, 1000);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

const hours = computed(() => {
  const h = now.value.getHours();
  if (is24Hour.value) {
    return String(h).padStart(2, "0");
  }
  const h12 = h % 12 || 12;
  return String(h12).padStart(2, "0");
});

const minutes = computed(() => {
  return String(now.value.getMinutes()).padStart(2, "0");
});

const seconds = computed(() => {
  return String(now.value.getSeconds()).padStart(2, "0");
});

const ampm = computed(() => {
  return now.value.getHours() >= 12 ? "PM" : "AM";
});

const fullDateString = computed(() => {
  return now.value.toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
});

const dayOfYear = computed(() => {
  const start = new Date(now.value.getFullYear(), 0, 0);
  const diff = now.value.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
});

const totalDaysInYear = computed(() => {
  const y = now.value.getFullYear();
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
});
</script>

<template>
  <div class="mo-digital-clock-root flex h-full w-full flex-col items-center justify-center text-center select-none p-1.5 my-auto overflow-hidden">
    <!-- Center Time Display -->
    <div
      class="group relative inline-flex items-baseline justify-center cursor-pointer transition-transform duration-200 active:scale-95 max-w-full"
      title="Click to toggle 12h / 24h format"
      @click="toggle24Hour"
    >
      <div class="mo-digital-time flex items-baseline font-mono font-extrabold tracking-tight text-foreground leading-none">
        <span>{{ hours }}</span>
        <span class="animate-pulse text-primary mx-0.5 opacity-80">:</span>
        <span>{{ minutes }}</span>
        <span class="animate-pulse text-primary mx-0.5 opacity-80">:</span>
        <span class="mo-digital-seconds text-foreground/80 font-semibold leading-none">{{ seconds }}</span>
      </div>

      <!-- AM / PM Indicator in 12h Mode -->
      <span
        v-if="!is24Hour"
        class="mo-digital-badge self-start rounded-md border border-primary/20 bg-primary/10 px-1.5 py-0.5 font-bold text-primary tracking-wider shrink-0"
      >
        {{ ampm }}
      </span>
      <span
        v-else
        class="mo-digital-badge self-start rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 font-semibold text-muted-foreground tracking-wider shrink-0"
      >
        24H
      </span>
    </div>

    <!-- Date Badge -->
    <div class="mo-digital-date flex items-center gap-1.5 rounded-full border border-border/70 bg-card/80 font-medium text-foreground shadow-xs backdrop-blur-xs max-w-full">
      <CalendarDays class="h-3 w-3 text-primary shrink-0" />
      <span class="truncate">{{ fullDateString }}</span>
    </div>

    <!-- Sub-info: Day of Year Progress -->
    <div class="mo-digital-sub flex items-center gap-1.5 text-muted-foreground/90">
      <Sparkles class="h-2.5 w-2.5 text-amber-500/80 shrink-0" />
      <span>Day {{ dayOfYear }} of {{ totalDaysInYear }}</span>
    </div>
  </div>
</template>

<style scoped>
.mo-digital-time {
  font-size: clamp(1.75rem, min(17cqw, 28cqh), 4.5rem);
}

.mo-digital-seconds {
  font-size: clamp(1.1rem, min(10.5cqw, 17cqh), 2.75rem);
}

.mo-digital-badge {
  margin-left: clamp(0.25rem, 1.5cqw, 0.625rem);
  font-size: clamp(0.55rem, min(3cqw, 3.6cqh), 0.7rem);
}

.mo-digital-date {
  margin-top: clamp(0.5rem, 3.5cqh, 0.875rem);
  padding: clamp(0.2rem, 1.2cqh, 0.375rem) clamp(0.6rem, 3cqw, 0.875rem);
  font-size: clamp(0.65rem, min(3.6cqw, 4.2cqh), 0.8rem);
}

.mo-digital-sub {
  margin-top: clamp(0.35rem, 2cqh, 0.5rem);
  font-size: clamp(0.6rem, min(3cqw, 3.5cqh), 0.7rem);
}

@container clock-panel (max-height: 260px) {
  .mo-digital-sub {
    display: none;
  }
}
</style>

