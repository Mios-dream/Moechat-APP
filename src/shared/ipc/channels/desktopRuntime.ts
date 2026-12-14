import { defineEvent, defineInvoke, defineSend } from './helpers'

export const desktopRuntimeChannels = {
  DESKTOP_READ_CONFIG: defineInvoke('desktop:read-config'),
  DESKTOP_UPDATE_CONFIG: defineInvoke('desktop:update-config'),
  DESKTOP_COMPLETE_TEXT: defineInvoke('desktop:complete-text'),
  DESKTOP_SYNTHESIZE: defineInvoke('desktop:synthesize'),
  DESKTOP_VOICE_PRESETS: defineInvoke('desktop:voice-presets'),
  DESKTOP_READ_DIARY: defineInvoke('desktop:read-diary'),
  DESKTOP_SAVE_DIARY_NOTE: defineInvoke('desktop:save-diary-note'),
  DESKTOP_WORLDBOOK: defineInvoke('desktop:worldbook'),
  DESKTOP_VOICE_OPEN: defineInvoke('desktop:voice-open'),
  DESKTOP_VOICE_CLOSE: defineSend('desktop:voice-close'),
  DESKTOP_VOICE_SEND: defineSend('desktop:voice-send'),
  DESKTOP_VOICE_EVENT: defineEvent('desktop:voice-event')
} as const
