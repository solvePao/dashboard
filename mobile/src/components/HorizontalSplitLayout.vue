<script setup lang="ts">
import { computed } from "vue";
import type { SplitRatio } from "../types/layout";

export type { SplitRatio };

const props = withDefaults(
  defineProps<{
    ratio?: SplitRatio;
  }>(),
  {
    ratio: "50-50",
  }
);

const leftWidthClass = computed(() => {
  switch (props.ratio) {
    case "30-70":
      return "w-[30%]";
    case "70-30":
      return "w-[70%]";
    case "50-50":
    default:
      return "w-1/2";
  }
});

const rightWidthClass = computed(() => {
  switch (props.ratio) {
    case "30-70":
      return "w-[70%]";
    case "70-30":
      return "w-[30%]";
    case "50-50":
    default:
      return "w-1/2";
  }
});
</script>

<template>
  <div
    class="mo-split-root relative flex h-full w-full flex-row items-stretch overflow-hidden"
  >
    <!-- Left Box -->
    <section
      :class="[
        'mo-split-left mo-panel',
        leftWidthClass,
        'group relative flex h-full min-w-0 shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm transition-all duration-300 ease-in-out',
      ]"
      aria-label="Left Panel"
    >
      <slot name="left" />
    </section>

    <!-- Right Box -->
    <section
      :class="[
        'mo-split-right mo-panel',
        rightWidthClass,
        'group relative flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm transition-all duration-300 ease-in-out',
      ]"
      aria-label="Right Panel"
    >
      <slot name="right" />
    </section>
  </div>
</template>

<style scoped>
.mo-split-root {
  gap: 0.75rem;
  padding:
    max(0.75rem, var(--mo-safe-top, 0px))
    max(0.75rem, var(--mo-safe-right, 0px))
    max(0.75rem, var(--mo-safe-bottom, 0px))
    max(0.75rem, var(--mo-safe-left, 0px));
}

.mo-panel {
  container: mo-panel / size;
}

@container mo-app (max-height: 420px) or (max-width: 720px) {
  .mo-split-root {
    gap: 0.5rem;
    padding:
      max(0.5rem, var(--mo-safe-top, 0px))
      max(0.5rem, var(--mo-safe-right, 0px))
      max(0.5rem, var(--mo-safe-bottom, 0px))
      max(0.5rem, var(--mo-safe-left, 0px));
  }
}

@container mo-app (max-height: 330px) or (max-width: 600px) {
  .mo-split-root {
    gap: 0.375rem;
    padding:
      max(0.375rem, var(--mo-safe-top, 0px))
      max(0.375rem, var(--mo-safe-right, 0px))
      max(0.375rem, var(--mo-safe-bottom, 0px))
      max(0.375rem, var(--mo-safe-left, 0px));
  }

  .mo-panel {
    border-radius: 0.875rem;
  }
}
</style>
