<script setup lang="ts">
import { ArrowLeft, ArrowRight, RotateCcw } from "@lucide/vue";
import { WIDGET_SIDES, type WidgetKey, type WidgetSide } from "../types/layout";
import type { DashboardWidgetPanels } from "../widgets/registry";

const props = defineProps<{ panels: DashboardWidgetPanels; saveFailed: boolean }>();
const emit = defineEmits<{
  move: [key: WidgetKey, side: WidgetSide, index: number];
  reset: [];
}>();

const sideLabel: Record<WidgetSide, string> = { left: "Left Panel", right: "Right Panel" };

function moveToOpposite(key: WidgetKey, currentSide: WidgetSide): void {
  const target: WidgetSide = currentSide === "left" ? "right" : "left";
  emit("move", key, target, props.panels[target].length);
}
</script>

<template>
  <section aria-labelledby="widget-layout-heading" class="mo-wl-root flex min-h-0 flex-1 flex-col gap-2.5">
    <div class="flex shrink-0 items-center justify-between gap-2">
      <div class="min-w-0">
        <h2 id="widget-layout-heading" class="mo-wl-title font-semibold text-foreground">Widget Layout</h2>
        <p class="mo-wl-subtitle text-muted-foreground">Tap an arrow to move a widget to the other panel.</p>
      </div>
      <button
        type="button"
        class="mo-wl-reset inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground active:scale-95"
        @click="emit('reset')"
      >
        <RotateCcw class="h-3.5 w-3.5 shrink-0" />
        <span>Reset</span>
      </button>
    </div>

    <div class="mo-wl-columns grid min-h-0 flex-1 gap-2.5">
      <div
        v-for="side in WIDGET_SIDES"
        :key="side"
        class="mo-wl-panel flex min-h-0 min-w-0 flex-col rounded-2xl border border-border/80 bg-card overflow-hidden"
      >
        <div class="mo-wl-panel-head flex shrink-0 items-center justify-between border-b border-border/60 bg-muted/30">
          <h3 :id="`widget-layout-${side}`" class="mo-wl-panel-title font-semibold uppercase tracking-wider text-muted-foreground">
            {{ sideLabel[side] }}
          </h3>
          <span class="rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {{ panels[side].length }}
          </span>
        </div>

        <ol
          v-if="panels[side].length"
          :aria-labelledby="`widget-layout-${side}`"
          class="mo-wl-list flex flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain"
        >
          <li
            v-for="widget in panels[side]"
            :key="widget.key"
            class="mo-wl-item flex min-w-0 items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/80"
          >
            <span class="min-w-0 flex-1 truncate font-medium text-foreground">{{ widget.label }}</span>
            <button
              type="button"
              class="mo-wl-move inline-flex shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-primary hover:border-primary hover:text-primary-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :aria-label="`Move ${widget.label} to ${side === 'left' ? 'right' : 'left'} panel`"
              :title="`Move to ${side === 'left' ? 'Right' : 'Left'} panel`"
              @click="moveToOpposite(widget.key, side)"
            >
              <ArrowRight v-if="side === 'left'" class="h-3.5 w-3.5" />
              <ArrowLeft v-else class="h-3.5 w-3.5" />
            </button>
          </li>
        </ol>

        <div v-else class="flex flex-1 items-center justify-center p-4 text-center text-xs text-muted-foreground">
          No widgets
        </div>
      </div>
    </div>

    <p v-if="saveFailed" role="status" class="shrink-0 text-xs text-muted-foreground">
      This browser couldn’t save the layout. Your changes will last for this session.
    </p>
  </section>
</template>

<style scoped>
.mo-wl-title {
  font-size: 0.9rem;
}

.mo-wl-subtitle {
  font-size: 0.725rem;
}

.mo-wl-reset {
  min-height: 2.125rem;
  font-size: 0.75rem;
}

.mo-wl-columns {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.mo-wl-panel-head {
  padding: 0.45rem 0.75rem;
}

.mo-wl-panel-title {
  font-size: 0.65rem;
}

.mo-wl-list {
  padding: 0.5rem;
}

.mo-wl-item {
  padding: 0.4rem 0.5rem 0.4rem 0.65rem;
  font-size: 0.8rem;
}

.mo-wl-move {
  width: 2rem;
  height: 2rem;
}

@container settings-page (max-height: 360px) or (max-width: 600px) {
  .mo-wl-title {
    font-size: 0.825rem;
  }

  .mo-wl-subtitle {
    display: none;
  }

  .mo-wl-reset {
    min-height: 1.9rem;
    font-size: 0.7rem;
  }

  .mo-wl-panel-head {
    padding: 0.35rem 0.625rem;
  }

  .mo-wl-list {
    padding: 0.375rem;
    gap: 0.325rem;
  }

  .mo-wl-item {
    padding: 0.275rem 0.375rem 0.275rem 0.55rem;
    font-size: 0.75rem;
    border-radius: 0.625rem;
  }

  .mo-wl-move {
    width: 1.75rem;
    height: 1.75rem;
  }
}

@container settings-page (max-width: 420px) {
  .mo-wl-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
