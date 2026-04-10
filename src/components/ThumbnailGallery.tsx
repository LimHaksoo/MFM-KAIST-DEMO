import { SampleItem } from '../types'

interface Props {
  samples: SampleItem[]
  selectedSample: SampleItem | null
  onRefresh: () => void
  onClickSelect: (s: SampleItem) => void
  disabled: boolean
}

export default function ThumbnailGallery({ samples, selectedSample, onRefresh, onClickSelect, disabled }: Props) {
  const handleDragStart = (e: React.DragEvent, sample: SampleItem) => {
    e.dataTransfer.setData('application/json', JSON.stringify(sample))
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div className="gallery panel">
      <div className="panel__header">
        <span className="panel__title">입력 이미지</span>
        <button className="gallery__refresh" onClick={onRefresh} disabled={disabled}>새 샘플 보기</button>
      </div>
      <div className="gallery__grid">
        {samples.map((s, i) => (
          <div
            key={s.id + '-' + i}
            className={`gallery__thumb${selectedSample?.id === s.id ? ' gallery__thumb--selected' : ''}`}
            draggable={!disabled}
            onDragStart={e => handleDragStart(e, s)}
            onClick={() => !disabled && onClickSelect(s)}
            title="드래그하여 모델로 이동"
          >
            <img src={s.thumbPath} alt="" loading="lazy" />
            <span className="gallery__thumb-idx">{String(i + 1).padStart(2, '0')}</span>
          </div>
        ))}
        {samples.length === 0 && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-dim)', fontSize: 13, padding: 20 }}>
            데이터 없음
          </div>
        )}
      </div>
    </div>
  )
}
