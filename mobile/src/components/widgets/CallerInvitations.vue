<script setup lang="ts">
import { useCaller, type CallerInvitation } from "../../composables/useWalkieTalkie";
import WalkieParticipantAvatar from "./WalkieParticipantAvatar.vue";

defineProps<{ calls: CallerInvitation[]; waiting?: boolean }>();
const { connect, decline, switching, busyElsewhere } = useCaller();
</script>

<template>
  <ul class="caller-invite-list flex flex-col" aria-label="Group calls">
    <li v-for="call in calls" :key="call.callId" class="caller-invite-card rounded-2xl border border-border bg-background">
      <div class="caller-invite-row flex items-center">
        <WalkieParticipantAvatar :name="call.starter" :picture-url="call.starterPicture" size-class="caller-invite-avatar" />
        <div class="min-w-0 flex-1">
          <p class="caller-invite-name [overflow-wrap:anywhere] font-semibold">{{ call.name }}</p>
          <p class="caller-invite-meta text-muted-foreground [overflow-wrap:anywhere]">{{ call.starter }} · {{ call.ringing ? 'Incoming call' : 'Call in progress' }} · {{ call.participants }} {{ call.participants === 1 ? 'participant' : 'participants' }}</p>
        </div>
      </div>
      <div class="caller-invite-actions flex flex-wrap">
        <button type="button" :disabled="switching || busyElsewhere" :aria-label="`${waiting ? 'Answer and switch to' : call.ringing ? 'Answer' : 'Join'} ${call.name}`" class="caller-invite-btn min-w-0 flex-[2_1_7rem] rounded-full bg-primary font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="connect(call.groupId, call.callId)">{{ waiting ? 'Answer and switch' : call.ringing ? 'Answer' : 'Join call' }}</button>
        <button v-if="call.ringing" type="button" :disabled="switching || busyElsewhere" :aria-label="`Decline ${call.name}`" class="caller-invite-btn flex-[1_1_4.5rem] rounded-full border border-border font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="decline(call)">Decline</button>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.caller-invite-list {
  gap: clamp(0.3rem, 1.8cqh, 0.5rem);
}

.caller-invite-card {
  padding: clamp(0.45rem, min(2.6cqw, 2.6cqh), 0.75rem);
}

.caller-invite-row {
  gap: clamp(0.45rem, 2.4cqw, 0.75rem);
}

.caller-invite-avatar {
  width: clamp(1.85rem, min(9cqw, 10.5cqh), 2.5rem);
  height: clamp(1.85rem, min(9cqw, 10.5cqh), 2.5rem);
  font-size: clamp(0.7rem, min(3.2cqw, 3.8cqh), 0.875rem);
}

.caller-invite-name {
  font-size: clamp(0.75rem, min(3.4cqw, 4cqh), 0.875rem);
  line-height: 1.25;
}

.caller-invite-meta {
  font-size: clamp(0.6rem, min(2.6cqw, 3cqh), 0.75rem);
  line-height: 1.25;
}

.caller-invite-actions {
  margin-top: clamp(0.35rem, 2cqh, 0.75rem);
  gap: clamp(0.3rem, 1.6cqw, 0.5rem);
}

.caller-invite-btn {
  min-height: clamp(1.85rem, 9cqh, 2.5rem);
  padding-inline: clamp(0.625rem, 2.8cqw, 1rem);
  font-size: clamp(0.65rem, min(2.8cqw, 3.3cqh), 0.75rem);
}
</style>
