import { InferenceResult, InferenceState } from '../types'

interface Props {
  result: InferenceResult | null
  inferenceState: InferenceState
}

export default function ResultCard({ result, inferenceState }: Props) {
  const cls = [
    'result-card panel',
    result ? `result-card--${result.status}` : '',
  ].filter(Boolean).join(' ')

  return (
    <div className={cls}>
      <div className="panel__header" style={{ width: '100%' }}>
        <span className="panel__title">판정 결과</span>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        {inferenceState === 'success' && result ? (
          <>
            <span className="result-card__status">{result.displayLabel}</span>
            <span className="result-card__meta">{result.sample.camera} / {result.sample.id.split('__')[1]}</span>
            {result.sample.rawLabel !== 'normal' && result.sample.rawLabel !== result.displayLabel && (
              <span className="result-card__meta">({result.sample.rawLabel})</span>
            )}
          </>
        ) : (
          <span className="result-card__placeholder">
            {inferenceState === 'loading' ? '분석 중…' : '대기 중'}
          </span>
        )}
      </div>
    </div>
  )
}
