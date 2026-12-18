<script setup lang="ts">
import { computed, watch } from "vue";
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from "reka-ui";

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  variant?: "dialog" | "drawer";
}>(), {
  variant: "dialog",
});
const emit = defineEmits<{ close: [] }>();
let returnFocusTo: HTMLElement | null = null;

const contentClass = computed(() => {
  const base =
    "fe-dialog fixed inset-x-0 bottom-0 z-[61] w-full rounded-t-2xl rounded-b-none border-t border-border bg-card text-card-foreground shadow-2xl outline-none duration-200 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom";

  if (props.variant === "drawer") {
    return `${base} flex max-h-[90dvh] flex-col overflow-hidden p-0 sm:inset-y-0 sm:right-0 sm:left-auto sm:bottom-0 sm:h-dvh sm:max-h-dvh sm:w-full sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:slide-in-from-right sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:slide-out-to-right`;
  }

  return `${base} max-h-[88dvh] overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:inset-x-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:p-6 sm:pb-6 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95 sm:data-[state=closed]:zoom-out-95`;
});

watch(() => props.open, (open) => {
  if (open) returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
}, { flush: "sync" });

function restoreFocus(event: Event): void {
  if (returnFocusTo?.isConnected) {
    event.preventDefault();
    returnFocusTo.focus();
  }
}
</script>

<template>
  <DialogRoot :open="open" @update:open="(value) => { if (!value) emit('close'); }">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />
      <DialogContent
        :aria-describedby="undefined"
        @close-auto-focus="restoreFocus"
        :class="contentClass"
      >
        <div
          v-if="variant !== 'drawer'"
          class="mx-auto mb-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden"
          aria-hidden="true"
        ></div>
        <DialogTitle as="span" class="sr-only">{{ title }}</DialogTitle>
        <slot />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
