<script setup lang="ts">
import { Settings } from "@lucide/vue";
import type { UserProfile } from "../../types/auth";

defineProps<{
  user: UserProfile;
}>();

const emit = defineEmits<{
  (e: "open-settings"): void;
}>();
</script>

<template>
  <div class="mo-settings-widget flex h-full w-full flex-col items-center justify-center overflow-hidden select-none">
    <button
      type="button"
      class="mo-settings-widget-btn group inline-flex items-center justify-center gap-2.5 rounded-2xl border border-border bg-primary text-primary-foreground font-semibold shadow-sm transition-all duration-150 hover:opacity-95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      aria-label="Open settings"
      @click="emit('open-settings')"
    >
      <Settings class="mo-settings-widget-icon shrink-0 transition-transform duration-300 group-hover:rotate-45" />
      <span class="mo-settings-widget-label">Open Settings</span>
    </button>
  </div>
</template>

<style scoped>
.mo-settings-widget {
  container: settings-widget / size;
  padding: clamp(0.75rem, 6cqh, 1.5rem) clamp(0.75rem, 6cqw, 1.5rem);
}

.mo-settings-widget-btn {
  padding: clamp(0.65rem, 4.5cqh, 1rem) clamp(1.1rem, 8cqw, 1.75rem);
  font-size: clamp(0.85rem, min(5.4cqw, 6cqh), 1.05rem);
  min-height: 2.75rem;
  max-width: 100%;
}

.mo-settings-widget-icon {
  width: clamp(1.1rem, min(6.5cqw, 7.5cqh), 1.35rem);
  height: clamp(1.1rem, min(6.5cqw, 7.5cqh), 1.35rem);
}
</style>
