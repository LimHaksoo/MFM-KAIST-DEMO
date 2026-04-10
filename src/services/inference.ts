import { SampleItem, InferenceResult } from '../types'

const PHASES = ['추론중...', '특징 추출 중...', '결과 생성 중...']
const PHASE_DURATION = 1000

export type PhaseCallback = (phase: string) => void

/**
 * Simulated inference — reads pre-annotated labels.
 * Replace this function body with a real API call later.
 */
export async function simulateInference(
  sample: SampleItem,
  onPhase?: PhaseCallback,
): Promise<InferenceResult> {
  for (const phase of PHASES) {
    onPhase?.(phase)
    await new Promise(r => setTimeout(r, PHASE_DURATION))
  }
  return {
    sample,
    status: sample.status,
    displayLabel: sample.displayLabel,
    boxes: sample.boxes,
  }
}
