import { useEffect, useRef, useState } from 'react'
import { InferenceResult, InferenceState, BBox } from '../types'

interface Props {
  result: InferenceResult | null
  inferenceState: InferenceState
}

export default function LocalizationViewer({ result, inferenceState }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const zoomCanvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [showZoom, setShowZoom] = useState(false)

  useEffect(() => {
    if (!result || inferenceState !== 'success') return
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const img = new Image()
    img.onload = () => {
      const dpr = window.devicePixelRatio || 1
      const wrapRect = wrap.getBoundingClientRect()
      const maxW = wrapRect.width - 20
      const maxH = wrapRect.height - 20

      // Contain fit: display image → canvas
      const canvasScale = Math.min(maxW / img.width, maxH / img.height, 1)
      const dw = Math.floor(img.width * canvasScale)
      const dh = Math.floor(img.height * canvasScale)

      // Original → display image scale
      // bbox coords are in original image space (sample.width/height)
      // but img is the resized display image
      const origW = result.sample.width || img.width
      const origH = result.sample.height || img.height
      const imgScaleX = img.width / origW
      const imgScaleY = img.height / origH

      // Combined: original coords → canvas coords
      const totalScaleX = imgScaleX * canvasScale
      const totalScaleY = imgScaleY * canvasScale

      canvas.style.width = dw + 'px'
      canvas.style.height = dh + 'px'
      canvas.width = dw * dpr
      canvas.height = dh * dpr

      const ctx = canvas.getContext('2d')!
      ctx.scale(dpr, dpr)
      ctx.drawImage(img, 0, 0, dw, dh)

      // ── bbox 설정: 여기서 조절 ──
      const BBOX_LINE_WIDTH = 1      // 선 굵기 (px)
      const BBOX_EXPAND = 0.3       // 원본 대비 확장 비율 (0.15 = 15% 크게)
      const BBOX_COLOR = '#f87171'   // 색상

      // Draw bboxes
      if (result.status === 'anomaly' && result.boxes.length > 0) {
        ctx.strokeStyle = BBOX_COLOR
        ctx.lineWidth = BBOX_LINE_WIDTH
        ctx.setLineDash([])

        let largestBox: BBox | null = null
        let largestArea = 0

        for (const box of result.boxes) {
          // 확장 적용
          const padX = box.width * BBOX_EXPAND
          const padY = box.height * BBOX_EXPAND
          const bx = (box.x - padX) * totalScaleX
          const by = (box.y - padY) * totalScaleY
          const bw = (box.width + padX * 2) * totalScaleX
          const bh = (box.height + padY * 2) * totalScaleY
          ctx.strokeRect(bx, by, bw, bh)

          // Corner markers
          const cs = Math.min(8, bw / 3, bh / 3)
          ctx.fillStyle = BBOX_COLOR
          ctx.fillRect(bx - 1, by - 1, cs, 3)
          ctx.fillRect(bx - 1, by - 1, 3, cs)
          ctx.fillRect(bx + bw - cs + 1, by - 1, cs, 3)
          ctx.fillRect(bx + bw - 1, by - 1, 3, cs)
          ctx.fillRect(bx - 1, by + bh - 2, cs, 3)
          ctx.fillRect(bx - 1, by + bh - cs + 1, 3, cs)
          ctx.fillRect(bx + bw - cs + 1, by + bh - 2, cs, 3)
          ctx.fillRect(bx + bw - 1, by + bh - cs + 1, 3, cs)

          const area = box.width * box.height
          if (area > largestArea) { largestArea = area; largestBox = box }
        }

        // Zoom inset for largest box
        if (largestBox && zoomCanvasRef.current) {
          setShowZoom(true)
          const zc = zoomCanvasRef.current
          const zSize = 110
          zc.width = zSize * dpr
          zc.height = zSize * dpr
          zc.style.width = zSize + 'px'
          zc.style.height = zSize + 'px'
          const zCtx = zc.getContext('2d')!
          zCtx.scale(dpr, dpr)

          // Crop coordinates in display-image space
          const pad = Math.max(largestBox.width, largestBox.height) * 0.8
          const sx = Math.max(0, largestBox.x - pad) * imgScaleX
          const sy = Math.max(0, largestBox.y - pad) * imgScaleY
          const sw = (largestBox.width + pad * 2) * imgScaleX
          const sh = (largestBox.height + pad * 2) * imgScaleY

          zCtx.drawImage(img, sx, sy, sw, sh, 0, 0, zSize, zSize)

          // Draw bbox in zoom (in display-image-crop space)
          const lbxInCrop = (largestBox.x * imgScaleX) - sx
          const lbyInCrop = (largestBox.y * imgScaleY) - sy
          const zScaleX = zSize / sw
          const zScaleY = zSize / sh
          zCtx.strokeStyle = '#f87171'
          zCtx.lineWidth = 2
          zCtx.strokeRect(
            lbxInCrop * zScaleX,
            lbyInCrop * zScaleY,
            largestBox.width * imgScaleX * zScaleX,
            largestBox.height * imgScaleY * zScaleY,
          )
        } else {
          setShowZoom(false)
        }
      } else {
        setShowZoom(false)
      }
    }
    // Use display-quality image
    img.src = result.sample.displayPath
  }, [result, inferenceState])

  return (
    <div className="viz panel">
      <div className="panel__header">
        <span className="panel__title">결함 위치 시각화</span>
      </div>
      <div className="viz__canvas-wrap" ref={wrapRef}>
        {inferenceState === 'success' && result ? (
          <>
            <canvas ref={canvasRef} className="viz__canvas" />
            {showZoom && result.status === 'anomaly' && (
              <div className="viz__zoom-inset">
                <canvas ref={zoomCanvasRef} />
              </div>
            )}
          </>
        ) : (
          <span className="viz__placeholder">
            {inferenceState === 'loading' ? '처리 중…' : '이미지를 입력하면 결과가 표시됩니다'}
          </span>
        )}
      </div>
    </div>
  )
}
