import { defineEvent, defineInvoke } from './helpers'

export const kernelChannels = {
  KERNEL_GET_STATE: defineInvoke('kernel:get-state'),
  KERNEL_CHECK_ENVIRONMENT: defineInvoke('kernel:check-environment'),
  KERNEL_BOOTSTRAP: defineInvoke('kernel:bootstrap'),
  KERNEL_OPEN_LOG_DIR: defineInvoke('kernel:open-log-dir'),
  KERNEL_STATE_UPDATE_EVENT: defineEvent('kernel:state-update')
} as const
