<script setup lang="ts">
import type { WalkieMember } from "../../types/walkieTalkie";
import WalkieParticipantAvatar from "./WalkieParticipantAvatar.vue";

defineProps<{
  members: WalkieMember[];
  speakerId?: string | null;
}>();
</script>

<template>
  <div v-if="members.length" class="flex w-full flex-col items-center" aria-label="Group members">
    <div class="caller-cluster flex max-w-full flex-wrap items-center justify-center">
      <div
        v-for="member in members"
        :key="member.device_id"
        :title="`${member.first_name || member.name} · ${member.online ? 'Online' : 'Offline'}`"
        class="relative transition-transform duration-200"
        :class="{ 'scale-110 z-10': speakerId === member.device_id }"
      >
        <!-- Speaking halo/ring -->
        <span
          v-if="speakerId === member.device_id"
          class="absolute -inset-1 rounded-full border-2 border-emerald-400 animate-ping opacity-60"
        />
        <span
          v-if="speakerId === member.device_id"
          class="absolute -inset-0.5 rounded-full ring-2 ring-emerald-500 ring-offset-2 ring-offset-card"
        />

        <div class="rounded-full ring-2 ring-card bg-card overflow-hidden">
          <WalkieParticipantAvatar
            :name="member.first_name || member.name"
            :picture-url="member.picture_url"
            size-class="caller-cluster-avatar"
            :class="['transition-opacity duration-200', !member.online ? 'opacity-40' : '']"
          />
        </div>

        <!-- Online status indicator dot -->
        <span
          class="caller-cluster-dot absolute bottom-0 right-0 rounded-full ring-2 ring-card"
          :class="member.online ? 'bg-emerald-500' : 'bg-muted-foreground/40'"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.caller-cluster {
  gap: clamp(0.25rem, 1.4cqw, 0.4rem);
  padding-block: clamp(0.05rem, 0.6cqh, 0.25rem);
}

.caller-cluster-avatar {
  width: clamp(1.55rem, min(7.5cqw, 8.8cqh), 2.125rem);
  height: clamp(1.55rem, min(7.5cqw, 8.8cqh), 2.125rem);
  font-size: clamp(0.58rem, min(2.6cqw, 3cqh), 0.7rem);
}

.caller-cluster-dot {
  width: clamp(0.45rem, min(2cqw, 2.4cqh), 0.625rem);
  height: clamp(0.45rem, min(2cqw, 2.4cqh), 0.625rem);
}
</style>

