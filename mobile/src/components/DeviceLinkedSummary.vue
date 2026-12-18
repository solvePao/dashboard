<script setup lang="ts">
import { CheckCircle2 } from "@lucide/vue";
</script>

<template>
  <div class="mo-linked-root flex flex-col">
    <div class="mo-linked-success flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-xs">
      <CheckCircle2 class="mo-linked-success-icon mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
      <div class="mo-linked-success-text min-w-0">
        <p class="mo-linked-success-title font-medium text-emerald-600 dark:text-emerald-400">Pairing Complete</p>
        <p class="mo-linked-success-desc text-muted-foreground mt-0.5">
          This device is successfully authenticated. A secure 6-month token is stored for all future API requests.
        </p>
      </div>
    </div>

    <div class="mo-linked-facts rounded-lg border border-border/80 bg-muted/30 text-xs">
      <div class="mo-linked-fact-status-row flex justify-between gap-2 text-muted-foreground">
        <span class="mo-linked-fact-status-key">Status:</span>
        <span class="mo-linked-fact-status-value font-medium text-foreground truncate">Active</span>
      </div>
      <div class="mo-linked-fact-validity-row flex justify-between gap-2 text-muted-foreground">
        <span class="mo-linked-fact-validity-key">Token Validity:</span>
        <span class="mo-linked-fact-validity-value font-medium text-foreground truncate">6 Months</span>
      </div>
      <div class="mo-linked-fact-env-row flex justify-between gap-2 text-muted-foreground">
        <span class="mo-linked-fact-env-key">Environment:</span>
        <span class="mo-linked-fact-env-value font-medium text-foreground truncate">Mobile Dashboard</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mo-linked-root {
  gap: 0.5rem;
}

.mo-linked-success {
  padding: 0.625rem;
}

.mo-linked-facts {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.625rem;
}

@container settings (max-height: 410px) or (max-width: 600px) {
  .mo-linked-root {
    gap: 0.3rem;
  }

  .mo-linked-success {
    align-items: center;
    padding: 0.325rem 0.45rem;
  }

  .mo-linked-success-icon {
    margin-top: 0;
  }

  .mo-linked-success-title {
    font-size: 0.675rem;
  }

  .mo-linked-success-desc {
    display: none;
  }

  .mo-linked-facts {
    gap: 0.15rem;
    padding: 0.35rem 0.45rem;
    font-size: 0.65rem;
  }
}
</style>

