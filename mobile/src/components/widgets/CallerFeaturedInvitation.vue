<script setup lang="ts">
import { Phone, PhoneOff } from "@lucide/vue";
import { useCaller, type CallerInvitation } from "../../composables/useWalkieTalkie";
import WalkieParticipantAvatar from "./WalkieParticipantAvatar.vue";

defineProps<{ call: CallerInvitation; actions?: boolean }>();
const { connect, decline, switching, busyElsewhere } = useCaller();
</script>

<template>
  <div v-if="actions" class="caller-actions-group flex items-center justify-center">
    <div class="caller-action-item flex flex-col items-center">
      <button type="button" :disabled="switching || busyElsewhere" :aria-label="`Decline ${call.name}`" class="caller-round-action flex items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="decline(call)"><PhoneOff class="caller-round-svg" /></button>
      <span class="caller-action-label font-medium">Decline</span>
    </div>
    <div class="caller-action-item flex flex-col items-center">
      <button type="button" :disabled="switching || busyElsewhere" :aria-label="`Answer ${call.name}`" class="caller-round-action flex items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="connect(call.groupId, call.callId)"><Phone class="caller-round-svg" /></button>
      <span class="caller-action-label font-medium">Answer</span>
    </div>
  </div>
  <div v-else class="caller-featured-person flex flex-col items-center rounded-3xl bg-primary/5 text-center [overflow-wrap:anywhere]">
    <p class="caller-featured-status font-semibold uppercase tracking-wider text-primary">Incoming call</p>
    <WalkieParticipantAvatar :name="call.starter" :picture-url="call.starterPicture" size-class="caller-featured-avatar" class="ring-2 ring-primary/10" />
    <div class="min-w-0">
      <p class="caller-featured-name font-semibold">{{ call.starter }}</p>
      <p class="caller-featured-meta text-muted-foreground">{{ call.name }} · {{ call.participants }} {{ call.participants === 1 ? 'participant' : 'participants' }}</p>
    </div>
  </div>
</template>

<style scoped>
.caller-featured-person {
  gap: clamp(0.15rem, 1.2cqh, 0.375rem);
  padding: clamp(0.5rem, min(3cqw, 3.2cqh), 1rem);
}

.caller-featured-status {
  font-size: clamp(0.58rem, min(2.6cqw, 3cqh), 0.75rem);
  line-height: 1.2;
}

.caller-featured-avatar {
  margin-block: clamp(0.15rem, 1.2cqh, 0.5rem);
  width: clamp(2.5rem, min(16cqw, 20cqh), 5rem);
  height: clamp(2.5rem, min(16cqw, 20cqh), 5rem);
  font-size: clamp(0.95rem, min(5.5cqw, 6.5cqh), 1.375rem);
}

.caller-featured-name {
  font-size: clamp(0.875rem, min(4.2cqw, 5cqh), 1.125rem);
  line-height: 1.2;
}

.caller-featured-meta {
  margin-top: clamp(0.05rem, 0.5cqh, 0.25rem);
  font-size: clamp(0.625rem, min(2.6cqw, 3.1cqh), 0.75rem);
  line-height: 1.25;
}

@container caller (max-width: 260px) or (max-height: 250px) {
  .caller-featured-person {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.25rem 0.625rem;
    padding: 0.5rem 0.625rem;
    text-align: start;
  }

  .caller-featured-status { grid-column: 1 / -1; }
  .caller-featured-avatar { width: 2.25rem; height: 2.25rem; margin: 0; font-size: 0.875rem; }
  .caller-featured-name { font-size: 0.875rem; line-height: 1.2; }
}
</style>
