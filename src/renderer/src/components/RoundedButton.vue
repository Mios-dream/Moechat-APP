<template>
  <button
    class="app-button"
    :class="[
      `app-button--${variant}`,
      `app-button--${size}`,
      { 'app-button--block': block, 'app-button--icon': iconOnly }
    ]"
    :type="type"
    :disabled="disabled"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    type?: 'button' | 'submit' | 'reset'
    variant?: 'primary' | 'soft' | 'secondary' | 'outline' | 'ghost' | 'danger'
    size?: 'small' | 'medium'
    disabled?: boolean
    block?: boolean
    iconOnly?: boolean
  }>(),
  { type: 'button', variant: 'outline', size: 'medium' }
)
</script>

<style scoped>
.app-button {
  --button-height: 34px;
  --button-padding: 14px;
  --button-color: var(--ui-ink);
  --button-background: transparent;
  --button-border: var(--ui-accent-line);
  --button-hover-background: var(--ui-accent-tint);
  --button-hover-border: var(--ui-accent-line);
  --button-hover-color: var(--ui-accent-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-shrink: 0;
  min-height: var(--button-height);
  padding: 4px var(--button-padding);
  border: 1px solid var(--button-border);
  border-radius: 10px;
  background: var(--button-background);
  color: var(--button-color);
  font: inherit;
  font-family: 'LoliFont';
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  transition:
    background var(--ui-motion-fast) var(--ui-ease),
    color var(--ui-motion-fast) var(--ui-ease),
    border-color var(--ui-motion-fast) var(--ui-ease),
    scale var(--ui-motion-fast) var(--ui-ease);
}

.app-button--primary {
  --button-color: white;
  --button-background: var(--theme-color);
  --button-border: transparent;
  --button-hover-background: var(--theme-color-dark);
  --button-hover-border: transparent;
  --button-hover-color: white;
}

.app-button--soft {
  --button-color: var(--ui-accent-text);
  --button-background: var(--ui-accent-tint);
  --button-border: transparent;
  --button-hover-background: var(--theme-color);
  --button-hover-border: transparent;
  --button-hover-color: white;
}

.app-button--secondary {
  --button-color: var(--ui-ink);
  --button-background: white;
  --button-border: var(--ui-line);
  --button-hover-color: var(--ui-accent-text);
}

.app-button--ghost {
  --button-color: var(--ui-muted);
  --button-border: transparent;
  --button-hover-color: var(--ui-accent-text);
  --button-hover-border: transparent;
}

.app-button--danger {
  --button-color: var(--ui-danger);
  --button-background: var(--ui-danger-tint);
  --button-border: transparent;
  --button-hover-background: color-mix(in srgb, var(--ui-danger) 15%, white);
  --button-hover-border: transparent;
  --button-hover-color: var(--ui-danger);
}

.app-button--small {
  --button-height: 28px;
  --button-padding: 10px;
  gap: 4px;
  font-size: 12px;
}

.app-button--block {
  width: 100%;
}

.app-button--icon {
  width: var(--button-height);
  padding: 0;
}

.app-button:enabled:hover {
  background: var(--button-hover-background);
  border-color: var(--button-hover-border);
  color: var(--button-hover-color);
}

.app-button:enabled:active {
  scale: 0.97;
}

.app-button:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 2px;
}

.app-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .app-button {
    transition: none;
    scale: none;
  }
}
</style>
