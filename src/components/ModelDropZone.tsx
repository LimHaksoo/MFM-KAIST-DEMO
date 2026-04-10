import { useState, useCallback } from 'react'
import { SampleItem, InferenceState, Manifest } from '../types'

interface Props {
  inferenceState: InferenceState
  phase: string
  inputSample: SampleItem | null
  onDrop: (s: SampleItem) => void
  manifest: Manifest
}

export default function ModelDropZone({ inferenceState, phase, inputSample, onDrop, manifest }: Props) {
  const [hover, setHover] = useState(false)
  const loading = inferenceState === 'loading'

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    if (!loading) setHover(true)
  }, [loading])

  const handleDragLeave = useCallback(() => setHover(false), [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setHover(false)
    if (loading) return
    try {
      const sample: SampleItem = JSON.parse(e.dataTransfer.getData('application/json'))
      // Verify sample exists in manifest
      const items = manifest.cameras[sample.camera] || []
      const found = items.find(i => i.id === sample.id)
      if (found) onDrop(found)
    } catch { /* ignore bad drops */ }
  }, [loading, onDrop, manifest])

  const cls = [
    'dropzone',
    hover && !loading ? 'dropzone--hover' : '',
    loading ? 'dropzone--disabled' : '',
  ].filter(Boolean).join(' ')

  return (
    <div className="dropzone-wrap" style={{ backgroundImage: 'url(./assets/model.png)' }}>
      <div className={cls} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
        <span className="dropzone__model-badge">MFM Model</span>

        {loading && inputSample && (
          <img className="dropzone__preview" src={inputSample.thumbPath} alt="" />
        )}

        {!loading && !inputSample && (
          <span className="dropzone__label">
            {hover ? '여기에 놓으면 추론 시작' : '이미지를 이곳으로\n끌어오세요'}
          </span>
        )}

        {!loading && inputSample && inferenceState === 'success' && (
          <>
            <img className="dropzone__preview" src={inputSample.thumbPath} alt="" />
            <span className="dropzone__label" style={{ fontSize: 12 }}>
              다음 이미지를 입력하세요
            </span>
          </>
        )}

        {!loading && inputSample && inferenceState === 'idle' && (
          <>
            <img className="dropzone__preview" src={inputSample.thumbPath} alt="" />
            <span className="dropzone__label" style={{ fontSize: 12 }}>
              드래그하여 추론 시작
            </span>
          </>
        )}

        {loading && (
          <div className="processing">
            <div className="processing__spinner" />
            <span className="processing__text">{phase}</span>
          </div>
        )}
      </div>
    </div>
  )
}
