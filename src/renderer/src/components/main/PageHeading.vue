<template>
  <div class="heading">
    <h1 :id="id" class="page-title">{{ title }}</h1>
    <p class="page-title-description">{{ description }}</p>
  </div>
</template>

<script setup lang="ts">
defineProps<{ id?: string; title: string; description: string }>()
</script>

<style scoped>
.heading {
  text-align: left;
  align-self: center;
}
.page-title,
.page-title-description {
  margin: 0;
  line-height: 1.15;
}
.page-title {
  font-size: clamp(30px, 4.35vh, 40px);
  letter-spacing: 0.045em;
  color: var(--theme-color);
}
.page-title-description {
  font-size: clamp(14px, 1.9vh, 17px);
  margin-top: 4px;
  color: #867989;
}
</style>
