import { SampleItem } from '../types'

interface Props {
  cameraNames: string[]
  selectedCamera: string
  cameraData: Record<string, SampleItem[]>
  onSelect: (name: string) => void
}

// Positions for camera labels around the schematic
const CAM_POSITIONS: Record<string, { x: number; y: number; labelX: number; labelY: number; lineX: number; lineY: number }> = {
  Camera1: { x: 80, y: 55, labelX: 80, labelY: 42, lineX: 180, lineY: 80 },
  Camera2: { x: 380, y: 55, labelX: 380, labelY: 42, lineX: 280, lineY: 80 },
  Camera3: { x: 230, y: 180, labelX: 230, labelY: 200, lineX: 230, lineY: 135 },
}

// ── 여기서 조절 ──
const BOX_W = 100   // 감싸는 박스 가로
const BOX_H = 80   // 감싸는 박스 세로
const IMG_PAD = 1   // 박스 안쪽 여백 (이미지는 박스 - 여백*2)
const BOX_X = 230 - BOX_W / 2
const BOX_Y = 95 - BOX_H / 2

export default function CameraSceneMap({ cameraNames, selectedCamera, cameraData, onSelect }: Props) {
  return (
    <div className="camera-scene">
      <div className="camera-scene__svg-wrap">
        <svg viewBox="0 0 460 210" xmlns="http://www.w3.org/2000/svg">
          {/* WELD 이미지 (public/assets/weld.png) */}
          <rect x={BOX_X} y={BOX_Y} width={BOX_W} height={BOX_H}
                rx="6" fill="none" stroke="#2a3654" strokeWidth="1.5" />
          <image href="./assets/weld.png" x={BOX_X + IMG_PAD} y={BOX_Y + IMG_PAD}
                 width={BOX_W - IMG_PAD * 2} height={BOX_H - IMG_PAD * 2}
                 preserveAspectRatio="xMidYMid meet" />

          {/* Camera nodes */}
          {cameraNames.map(name => {
            const pos = CAM_POSITIONS[name]
            if (!pos) return null
            const isActive = name === selectedCamera
            const hasData = (cameraData[name]?.length || 0) > 0
            const fill = isActive ? '#38bdf8' : hasData ? '#2a3654' : '#1a1f2e'
            const textColor = isActive ? '#fff' : hasData ? '#8899b4' : '#3a4560'
            const num = name.replace('Camera', '')

            return (
              <g key={name}
                 onClick={() => hasData && onSelect(name)}
                 style={{ cursor: hasData ? 'pointer' : 'not-allowed' }}
              >
                {/* Connection line */}
                <line x1={pos.x} y1={pos.y} x2={pos.lineX} y2={pos.lineY}
                      stroke={isActive ? '#38bdf8' : '#2a3654'} strokeWidth="1.5"
                      strokeDasharray={isActive ? 'none' : '4 3'} />
                {/* Glow */}
                {isActive && <circle cx={pos.x} cy={pos.y} r="22" fill="none" stroke="#38bdf8" strokeWidth="1" opacity="0.3">
                  <animate attributeName="r" values="22;28;22" dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.3;0.1;0.3" dur="2s" repeatCount="indefinite" />
                </circle>}
                {/* Node */}
                <circle cx={pos.x} cy={pos.y} r="18" fill={fill}
                        stroke={isActive ? '#38bdf8' : '#2a3654'} strokeWidth="2" />
                {/* Camera icon (simple) */}
                <rect x={pos.x - 8} y={pos.y - 5} width="16" height="10" rx="2" fill="none" stroke={textColor} strokeWidth="1.2" />
                <circle cx={pos.x} cy={pos.y} r="3" fill="none" stroke={textColor} strokeWidth="1" />
                {/* Label */}
                <text x={pos.labelX} y={pos.labelY} textAnchor="middle" fill={textColor}
                      fontSize="11" fontWeight={isActive ? '700' : '400'}
                      fontFamily="var(--font-sans)">
                  Camera {num}
                </text>
                {!hasData && (
                  <text x={pos.labelX} y={pos.labelY - 12} textAnchor="middle" fill="#3a4560" fontSize="8">
                    준비중
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
