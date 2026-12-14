<template>
  <section class="duty" aria-labelledby="duty-heading">
    <header>
      <PageHeading id="duty-heading" title="助手执勤" description="为一天中的不同时段安排助手" />
      <div v-if="sections.length > 1" class="section-switch" role="group" aria-label="执勤设置分区">
        <button
          v-for="section in sections"
          :key="section.id"
          type="button"
          :aria-pressed="activeSection === section"
          @click="activeSection = section"
        >
          {{ section.label }}
        </button>
      </div>
    </header>
    <div :key="activeSection.id" class="duty-scroll">
      <component :is="activeSection.component" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { shallowRef } from 'vue'
import DutySchedulePanel from '../components/main/DutySchedulePanel.vue'
import PageHeading from '../components/main/PageHeading.vue'

const schedule = { id: 'schedule', label: '每日排班', component: DutySchedulePanel }
const sections = [schedule]
const activeSection = shallowRef(schedule)
</script>

<style scoped>
.duty {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: clamp(12px, 1.8vh, 22px);
  height: 100%;
  padding: var(--page-padding);
  text-align: left;
}
.duty > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.duty-scroll {
  min-height: 0;
  overflow: auto;
  margin-inline: -8px;
}
.section-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--glass-line, white);
  border-radius: 15px;
  background: var(--sheet, white);
  box-shadow: var(--glass-shadow);
}
.section-switch button {
  border: 0;
  border-radius: 10px;
  padding: 7px 16px;
  color: #6e6379;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.section-switch button:hover,
.section-switch button[aria-pressed='true'] {
  color: var(--theme-text-color-dark);
  background: color-mix(in srgb, var(--theme-color) 22%, white);
}
</style>
