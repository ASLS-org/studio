<template>
  <uk-flex class="modifier">
    <!-- The panels not in view are hidden and stop refreshing, as a hidden mode's -->
    <app-live-region :shown="$view.panel === 'group'">
      <group-modifier />
    </app-live-region>
    <app-live-region :shown="$view.panel === 'universe'">
      <universe-modifier />
    </app-live-region>
    <app-live-region :shown="$view.panel === 'chase'">
      <chase-modifier />
    </app-live-region>
  </uk-flex>
</template>

<script>
import GroupModifier from '@/views/activities/app/fragments/modifiers/group/group.modifier.fragment.vue';
import UniverseModifier from '@/views/activities/app/fragments/modifiers/universe/universe.modifier.fragment.vue';
import ChaseModifier from '@/views/activities/app/fragments/modifiers/chase/chase.modifier.fragment.vue';
import AppLiveRegion from '@/views/activities/app/app.live.region.vue';

export default {
  name: 'ModifierFragment',
  compatConfig: {
    MODE: 3,
  },
  components: {
    GroupModifier,
    UniverseModifier,
    ChaseModifier,
    AppLiveRegion,
  },
};
</script>

<style scoped>
.modifier {
  position: relative;
  flex: 1;
  width: 100%;
  background: var(--primary-light) var(--idle-stripes);
  border-top: var(--border-width) solid var(--primary-dark);
  overflow: hidden;
  overflow-x: auto;
  z-index: 20;
}
</style>
