import type { EnvironmentCheckResult, KernelUpdateState } from '@shared/types/kernel'

export interface KernelApi {
  getState(): Promise<KernelUpdateState>
  onStateUpdate(callback: (state: KernelUpdateState) => void): () => void
  checkEnvironment(): Promise<{ success: boolean; data?: EnvironmentCheckResult; error?: string }>
  bootstrapKernel(): Promise<{ success: boolean; error?: string }>
  openLogDir(): Promise<{ success: boolean; error?: string }>
}
