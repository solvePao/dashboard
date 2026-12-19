<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watchPostEffect } from "vue";
import { Phone, PhoneOff, Mic, MicOff, KeyRound, Volume2, Users } from "@lucide/vue";
import { DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle, DialogDescription, DialogClose } from "reka-ui";
import { useCaller } from "../../composables/useWalkieTalkie";
import WalkieAvatarCluster from "./WalkieAvatarCluster.vue";
import WalkieParticipantAvatar from "./WalkieParticipantAvatar.vue";
import CallerInvitations from "./CallerInvitations.vue";
import CallerFeaturedInvitation from "./CallerFeaturedInvitation.vue";

defineProps<{ config: Record<string, unknown> }>();
const WalkieDeviceCodePanel = defineAsyncComponent(() => import("./WalkieDeviceCodePanel.vue"));
const { state, groups, currentGroup, currentGroupId, participants, currentCall, invitations, activityError, switching,
  busyElsewhere, ringBlocked, previousCall, pendingCalls, waitingModalOpen, inLiveCall, canEndForEveryone,
  connect, switchGroup, leave, markInvitationVisible, toggleMute, enableSound, rejoinPrevious } = useCaller();
const codeSheetOpen = ref(false);
const codeSheetRequested = ref(false);
const confirmEndOpen = ref(false);
const ringingCalls = pendingCalls;
const featuredCall = computed(() => !inLiveCall.value ? ringingCalls.value[0] : undefined);
const ongoingCalls = computed(() => invitations.value.filter(call => !call.ringing));
const pickedUp = computed(() => currentCall.value?.established || state.value.status === "talking");
const callStatus = computed(() => {
  if (switching.value || state.value.status === "connecting") return "Connecting call…";
  if (state.value.status === "reconnecting") return "Reconnecting…";
  if (!pickedUp.value) return "Calling group…";
  if (state.value.playbackBlocked) return "Call audio blocked";
  return state.value.audioPlaying ? "In call" : "Connecting audio…";
});
watchPostEffect(() => {
  for (const call of ringingCalls.value) markInvitationVisible(call);
});
function openCodeSheet(): void {
  codeSheetRequested.value = true;
  codeSheetOpen.value = true;
}
function endForEveryone(): void {
  confirmEndOpen.value = false;
  void leave(true);
}
</script>

<template>
  <section class="caller-widget-root relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-card text-card-foreground" aria-label="Caller">
    <header class="caller-header flex shrink-0 items-center justify-between border-b border-border/70">
      <div class="caller-header-group flex min-w-0 items-center">
        <span class="caller-header-icon flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Phone class="caller-header-svg" /></span>
        <div class="min-w-0"><p class="caller-header-eyebrow font-semibold uppercase tracking-wider text-muted-foreground">Caller</p><h2 class="caller-header-title truncate font-semibold">{{ currentGroup?.name || 'Group calls' }}</h2></div>
      </div>
      <button type="button" class="caller-header-action flex shrink-0 items-center justify-center rounded-full border border-border transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Add this device to a group" @click="openCodeSheet"><KeyRound class="caller-header-svg" /></button>
    </header>

    <div
      class="caller-stage min-h-0 flex-1"
      :class="{ 'caller-stage--with-actions': inLiveCall || featuredCall }"
    >
      <div data-pager-scroll-area class="min-h-0 min-w-0 overflow-y-auto overscroll-contain">
        <div class="caller-body mx-auto flex min-h-full w-full max-w-md flex-col">
          <p v-if="busyElsewhere" role="status" class="caller-alert rounded-2xl border border-amber-500/40 bg-amber-500/10">This device is already on a call in another tab.</p>
          <div v-if="activityError || state.status === 'error'" role="alert" class="caller-alert rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">{{ activityError || state.message }}</div>
          <button v-if="previousCall" type="button" class="caller-secondary-btn rounded-full border border-primary font-semibold text-primary disabled:opacity-50" :disabled="switching || busyElsewhere" @click="rejoinPrevious">Rejoin previous call</button>

          <template v-if="inLiveCall">
            <button v-if="pendingCalls.length" type="button" class="caller-secondary-btn rounded-full border border-primary/30 bg-primary/10 font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="waitingModalOpen = true">Incoming {{ pendingCalls.length === 1 ? 'call' : 'calls' }} ({{ pendingCalls.length }}) · View</button>
            <div class="caller-summary flex min-w-0 flex-1 flex-col items-center justify-center text-center" role="status" aria-live="polite">
              <div class="max-w-full"><p class="caller-eyebrow font-semibold uppercase tracking-wider text-primary">{{ callStatus }}</p><h3 class="caller-name font-semibold [overflow-wrap:anywhere]">{{ currentGroup?.name || state.groupName }}</h3></div>
              <div v-if="participants.length" class="caller-participants flex max-w-full flex-wrap justify-center" aria-label="Call participants">
                <div v-for="person in participants" :key="person.connection_id" class="caller-participant flex flex-col items-center">
                  <WalkieParticipantAvatar :name="person.first_name || person.name || person.device_name" :picture-url="person.picture_url" size-class="caller-participant-avatar" class="ring-2 ring-primary/10" />
                  <span class="caller-participant-name w-full font-medium [overflow-wrap:anywhere]">{{ person.first_name || person.name || person.device_name }}</span>
                </div>
              </div>
              <div v-else class="caller-empty-icon flex items-center justify-center rounded-full bg-primary/10 text-primary"><Users class="caller-empty-svg" /></div>
              <p class="caller-meta text-muted-foreground">{{ !pickedUp ? 'Waiting for someone to pick up' : state.muted ? 'Your microphone is muted' : 'Your microphone is on' }}</p>
            </div>
          </template>
          <template v-else>
            <p v-if="switching" class="caller-meta text-center text-muted-foreground" role="status">Connecting call…</p>
            <template v-if="featuredCall">
              <CallerFeaturedInvitation :call="featuredCall" />
              <CallerInvitations v-if="ringingCalls.length > 1" :calls="ringingCalls.slice(1)" />
            </template>
            <template v-else>
              <nav v-if="groups.length > 1" class="caller-group-nav flex shrink-0 overflow-x-auto" aria-label="Caller groups">
                <button v-for="group in groups" :key="group.id" type="button" :disabled="switching || busyElsewhere" :aria-pressed="group.id === currentGroupId" class="caller-group-pill max-w-[90%] shrink-0 rounded-full font-medium [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60" :class="group.id === currentGroupId ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'" @click="switchGroup(group.id)">{{ group.name }}</button>
              </nav>
              <div v-if="currentGroup" class="caller-summary flex flex-1 flex-col items-center justify-center text-center">
                <p class="caller-eyebrow font-semibold uppercase tracking-wider text-muted-foreground">Your group</p>
                <h3 class="caller-name max-w-full font-semibold [overflow-wrap:anywhere]">{{ currentGroup.name }}</h3>
                <WalkieAvatarCluster :members="currentGroup.members" />
                <p class="caller-meta text-muted-foreground">{{ currentGroup.members.filter(member => member.online).length }} of {{ currentGroup.members.length }} devices online</p>
                <button v-if="!currentCall" type="button" :disabled="switching || busyElsewhere" class="caller-primary-btn flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="currentGroupId && connect(currentGroupId)"><Phone class="caller-btn-svg" />Call group</button>
              </div>
              <div v-else-if="!groups.length" class="caller-summary flex flex-1 flex-col items-center justify-center text-center">
                <span class="caller-empty-icon flex items-center justify-center rounded-full bg-primary/10 text-primary"><Users class="caller-empty-svg" /></span>
                <p class="caller-empty-title font-semibold">Join a group to call</p><p class="caller-meta text-muted-foreground">Share your device code with a group owner.</p>
                <button type="button" class="caller-secondary-btn caller-empty-cta rounded-full bg-primary font-semibold text-primary-foreground" @click="openCodeSheet">Get device code</button>
              </div>
            </template>
            <div v-if="ongoingCalls.length" class="caller-ongoing"><p class="caller-eyebrow font-semibold text-muted-foreground">Calls in progress</p><CallerInvitations :calls="ongoingCalls" /></div>
          </template>
          <button v-if="state.playbackBlocked || ringBlocked" type="button" class="caller-secondary-btn flex items-center justify-center gap-2 rounded-full border border-primary/30 font-semibold text-primary" @click="enableSound"><Volume2 class="caller-btn-svg" />{{ state.playbackBlocked ? 'Enable call audio' : 'Enable ringtone' }}</button>
          <button v-if="inLiveCall && canEndForEveryone" type="button" :disabled="switching" class="caller-secondary-btn self-center rounded-full font-semibold text-rose-500 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="confirmEndOpen = true">End for everyone</button>
          <p class="caller-footnote mt-auto text-center text-muted-foreground">{{ inLiveCall ? 'You can browse other widgets during your call.' : 'Keep this dashboard open to receive calls.' }}</p>
        </div>
      </div>
      <div v-if="inLiveCall || featuredCall" class="caller-action-bar bg-card">
        <div v-if="inLiveCall" class="caller-actions-group flex items-center justify-center">
          <div class="caller-action-item flex flex-col items-center">
            <button type="button" class="caller-round-action flex items-center justify-center rounded-full border border-border bg-muted transition hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-pressed="state.muted" :aria-label="state.muted ? 'Unmute microphone' : 'Mute microphone'" @click="toggleMute"><MicOff v-if="state.muted" class="caller-round-svg" /><Mic v-else class="caller-round-svg" /></button>
            <span class="caller-action-label font-medium">{{ state.muted ? 'Unmute' : 'Mute' }}</span>
          </div>
          <div class="caller-action-item flex flex-col items-center">
            <button type="button" :disabled="switching" aria-label="Leave call" class="caller-round-action flex items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" @click="leave()"><PhoneOff class="caller-round-svg" /></button>
            <span class="caller-action-label font-medium">Leave</span>
          </div>
        </div>
        <CallerFeaturedInvitation v-else-if="featuredCall" :call="featuredCall" actions />
      </div>
    </div>
    <WalkieDeviceCodePanel v-if="codeSheetRequested" :open="codeSheetOpen" :unassigned="!groups.length" @close="codeSheetOpen = false" />
    <DialogRoot v-if="inLiveCall" v-model:open="confirmEndOpen">
      <DialogPortal to=".caller-widget-root">
        <DialogOverlay class="absolute inset-0 z-50 bg-black/60" @touchstart.stop @touchend.stop @wheel.stop />
        <DialogContent class="absolute left-1/2 top-1/2 z-50 w-[calc(100%_-_2rem)] max-h-[calc(100%_-_1rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl border border-border bg-card p-4 text-card-foreground shadow-xl focus:outline-none"
          @touchstart.stop @touchend.stop @wheel.stop
        >
          <DialogTitle class="text-base font-semibold">End call for everyone?</DialogTitle>
          <DialogDescription class="mt-2 text-sm text-muted-foreground">Everyone will be disconnected from this group call.</DialogDescription>
          <div class="mt-4 flex flex-wrap gap-2"><DialogClose class="min-h-11 flex-[1_1_5rem] rounded-full border border-border px-4 text-sm font-medium">Cancel</DialogClose><button type="button" class="min-h-11 flex-[1_1_5rem] rounded-full bg-rose-600 px-4 text-sm font-semibold text-white" @click="endForEveryone">End call</button></div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </section>
</template>

<style scoped>
.caller-widget-root {
  container: caller / size;
}

.caller-header {
  gap: clamp(0.375rem, 2cqw, 0.5rem);
  padding: clamp(0.25rem, 1.8cqh, 0.45rem) clamp(0.5rem, 2.8cqw, 0.875rem);
}

.caller-header-group {
  gap: clamp(0.375rem, 2cqw, 0.625rem);
}

.caller-header-icon {
  width: clamp(1.65rem, min(8cqw, 9cqh), 2.25rem);
  height: clamp(1.65rem, min(8cqw, 9cqh), 2.25rem);
}

.caller-header-action {
  width: clamp(1.85rem, min(8.5cqw, 10cqh), 2.5rem);
  height: clamp(1.85rem, min(8.5cqw, 10cqh), 2.5rem);
}

.caller-header-svg {
  width: clamp(0.85rem, min(4cqw, 4.5cqh), 1.05rem);
  height: clamp(0.85rem, min(4cqw, 4.5cqh), 1.05rem);
}

.caller-header-eyebrow {
  font-size: clamp(0.52rem, min(2.4cqw, 2.8cqh), 0.625rem);
  line-height: 1.15;
}

.caller-header-title {
  font-size: clamp(0.75rem, min(3.6cqw, 4.2cqh), 0.875rem);
  line-height: 1.25;
}

.caller-stage {
  --caller-round-size: clamp(2.35rem, min(11.5cqw, 14.5cqh), 3.5rem);
  display: grid;
  grid-template-rows: minmax(0, 1fr);
}

.caller-stage--with-actions {
  grid-template-rows: minmax(0, 1fr) auto;
}

.caller-body {
  gap: clamp(0.25rem, 1.8cqh, 0.625rem);
  padding: clamp(0.35rem, 2cqh, 0.75rem) clamp(0.5rem, 3cqw, 1rem);
}

.caller-alert {
  padding: clamp(0.375rem, 1.8cqh, 0.625rem) clamp(0.625rem, 2.8cqw, 0.75rem);
  font-size: clamp(0.625rem, min(2.8cqw, 3.2cqh), 0.75rem);
  line-height: 1.3;
}

.caller-summary {
  gap: clamp(0.2rem, 1.6cqh, 0.625rem);
  padding-block: clamp(0.1rem, 1cqh, 0.45rem);
}

.caller-eyebrow {
  font-size: clamp(0.58rem, min(2.6cqw, 3cqh), 0.75rem);
  line-height: 1.2;
}

.caller-name {
  margin-top: clamp(0.05rem, 0.6cqh, 0.25rem);
  font-size: clamp(0.9rem, min(4.8cqw, 5.8cqh), 1.3rem);
  line-height: 1.15;
}

.caller-meta {
  font-size: clamp(0.625rem, min(2.8cqw, 3.2cqh), 0.75rem);
  line-height: 1.25;
}

.caller-group-nav {
  gap: clamp(0.3rem, 1.6cqw, 0.5rem);
  padding-bottom: clamp(0.1rem, 0.6cqh, 0.25rem);
}

.caller-group-pill {
  min-height: clamp(1.75rem, 8.5cqh, 2.35rem);
  padding: clamp(0.15rem, 0.8cqh, 0.3rem) clamp(0.6rem, 2.6cqw, 0.9rem);
  font-size: clamp(0.65rem, min(2.8cqw, 3.3cqh), 0.75rem);
}

.caller-primary-btn {
  min-height: clamp(2.1rem, 11.5cqh, 2.9rem);
  margin-top: clamp(0.15rem, 1.4cqh, 0.5rem);
  padding-inline: clamp(0.75rem, 3.5cqw, 1.125rem);
  font-size: clamp(0.72rem, min(3.4cqw, 4cqh), 0.875rem);
}

.caller-secondary-btn {
  min-height: clamp(1.8rem, 8.8cqh, 2.4rem);
  padding-inline: clamp(0.65rem, 3cqw, 1rem);
  font-size: clamp(0.65rem, min(2.8cqw, 3.3cqh), 0.75rem);
}

.caller-empty-cta {
  margin-top: clamp(0.15rem, 1.4cqh, 0.5rem);
}

.caller-btn-svg {
  width: clamp(0.85rem, min(3.6cqw, 4.2cqh), 1rem);
  height: clamp(0.85rem, min(3.6cqw, 4.2cqh), 1rem);
}

.caller-empty-icon {
  width: clamp(2.25rem, min(13cqw, 15cqh), 4rem);
  height: clamp(2.25rem, min(13cqw, 15cqh), 4rem);
}

.caller-empty-svg {
  width: clamp(1.05rem, min(6cqw, 7cqh), 1.75rem);
  height: clamp(1.05rem, min(6cqw, 7cqh), 1.75rem);
}

.caller-empty-title {
  font-size: clamp(0.85rem, min(4.2cqw, 5cqh), 1rem);
  line-height: 1.2;
}

.caller-participants {
  gap: clamp(0.25rem, 1.5cqh, 0.625rem) clamp(0.45rem, 2.4cqw, 1rem);
  padding-block: clamp(0.1rem, 1cqh, 0.375rem);
}

.caller-participant {
  width: clamp(2.75rem, 14.5cqw, 4.25rem);
  gap: clamp(0.15rem, 1cqh, 0.375rem);
}

.caller-participant-name {
  font-size: clamp(0.6rem, min(2.6cqw, 3.1cqh), 0.75rem);
  line-height: 1.2;
}

.caller-participant-avatar {
  font-size: clamp(0.75rem, min(3.8cqw, 4.5cqh), 1.125rem);
}

.caller-ongoing {
  display: flex;
  flex-direction: column;
  gap: clamp(0.25rem, 1.4cqh, 0.5rem);
}

.caller-footnote {
  font-size: clamp(0.55rem, min(2.2cqw, 2.5cqh), 0.625rem);
  line-height: 1.2;
}

.caller-action-bar {
  border-top: 1px solid var(--border);
  padding: clamp(0.3rem, 2cqh, 0.625rem) clamp(0.5rem, 3cqw, 0.75rem);
}

.caller-stage :deep(.caller-actions-group) {
  gap: clamp(1rem, 6cqw, 1.75rem);
}

.caller-stage :deep(.caller-action-item) {
  gap: clamp(0.125rem, 0.9cqh, 0.25rem);
}

.caller-stage :deep(.caller-action-label) {
  font-size: clamp(0.6rem, min(2.6cqw, 3cqh), 0.75rem);
  line-height: 1.15;
}

.caller-stage :deep(.caller-round-svg) {
  width: clamp(0.95rem, min(4.8cqw, 5.5cqh), 1.25rem);
  height: clamp(0.95rem, min(4.8cqw, 5.5cqh), 1.25rem);
}

@container caller (max-height: 360px) or (max-width: 320px) {
  .caller-footnote { display: none; }
}

@container caller ((min-width: 340px) and (max-height: 380px)) or ((min-width: 290px) and (max-height: 280px)) {
  .caller-stage--with-actions {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: minmax(0, 1fr);
  }

  .caller-action-bar {
    display: grid;
    align-items: center;
    border-top: 0;
    border-inline-start: 1px solid var(--border);
    padding: clamp(0.375rem, 2cqh, 0.625rem) clamp(0.45rem, 2.2cqw, 0.75rem);
  }

  .caller-stage :deep(.caller-actions-group) {
    flex-direction: column;
    gap: clamp(0.5rem, 3.5cqh, 1rem);
  }
}

.caller-stage :deep(.caller-round-action),
.caller-participant-avatar {
  width: var(--caller-round-size);
  height: var(--caller-round-size);
}
</style>
