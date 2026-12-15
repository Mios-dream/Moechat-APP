<template>
  <section class="duty" aria-labelledby="duty-heading">
    <header>
      <PageHeading id="duty-heading" title="助手执勤" description="为一天中的不同时段安排助手" />
    </header>
    <DutySchedulePanel />
  </section>
</template>

<script setup lang="ts">
import DutySchedulePanel from '../components/main/DutySchedulePanel.vue'
import PageHeading from '../components/main/PageHeading.vue'
</script>

<style scoped>
.duty {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: clamp(12px, 1.8vh, 22px);
  height: 100%;
  padding: var(--page-padding);
  text-align: left;
  overflow: auto;
}
.duty :deep(.page-title) {
  color: var(--theme-color);
}
@media (max-width: 880px) {
  .duty {
    grid-template-rows: auto auto;
  }
}
</style>
