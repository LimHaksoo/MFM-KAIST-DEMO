import { useState, useEffect, useCallback } from 'react'
import { Manifest, SampleItem, InferenceResult, InferenceState } from './types'
import { loadManifest } from './data/loadManifest'
import { simulateInference } from './services/inference'
import { pickRandomSamples } from './utils/randomSample'
import { useAutoDemo } from './hooks/useAutoDemo'
import Header from './components/Header'
import CameraSceneMap from './components/CameraSceneMap'
import ThumbnailGallery from './components/ThumbnailGallery'
import ModelDropZone from './components/ModelDropZone'
import LocalizationViewer from './components/LocalizationViewer'
import ResultCard from './components/ResultCard'
import FooterNote from './components/FooterNote'

const SAMPLE_COUNT = 10

export default function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [cameraNames, setCameraNames] = useState<string[]>([])
  const [selectedCamera, setSelectedCamera] = useState<string>('')
  const [visibleSamples, setVisibleSamples] = useState<SampleItem[]>([])
  const [selectedSample, setSelectedSample] = useState<SampleItem | null>(null)
  const [inferenceState, setInferenceState] = useState<InferenceState>('idle')
  const [phase, setPhase] = useState('')
  const [result, setResult] = useState<InferenceResult | null>(null)
  const [autoDemo, setAutoDemo] = useState(false)

  // Load manifest
  useEffect(() => {
    loadManifest().then(m => {
      setManifest(m)
      const names = Object.keys(m.cameras).sort()
      setCameraNames(names)
      const first = names.find(n => m.cameras[n].length > 0) || names[0] || ''
      setSelectedCamera(first)
    }).catch(e => console.error('Failed to load manifest:', e))
  }, [])

  // Refresh samples when camera changes
  useEffect(() => {
    if (!manifest || !selectedCamera) return
    const items = manifest.cameras[selectedCamera] || []
    setVisibleSamples(pickRandomSamples(items, SAMPLE_COUNT))
    setResult(null)
    setInferenceState('idle')
    setSelectedSample(null)
  }, [manifest, selectedCamera])

  const refreshSamples = useCallback(() => {
    if (!manifest || !selectedCamera) return
    const items = manifest.cameras[selectedCamera] || []
    setVisibleSamples(pickRandomSamples(items, SAMPLE_COUNT))
  }, [manifest, selectedCamera])

  const runInference = useCallback(async (sample: SampleItem) => {
    if (inferenceState === 'loading') return
    setSelectedSample(sample)
    setInferenceState('loading')
    setResult(null)
    const res = await simulateInference(sample, setPhase)
    setResult(res)
    setInferenceState('success')
  }, [inferenceState])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const name = cameraNames.find(n => n.endsWith(e.key))
        if (name && manifest && manifest.cameras[name]?.length > 0) setSelectedCamera(name)
      }
      if (e.key === 'r' || e.key === 'R') refreshSamples()
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()
        else document.exitFullscreen?.()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [cameraNames, manifest, refreshSamples])

  // Auto demo
  useAutoDemo(autoDemo, inferenceState !== 'loading', visibleSamples, runInference)

  if (!manifest) {
    return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', color:'#8899b4' }}>데이터 로딩 중…</div>
  }

  return (
    <div className="app">
      <Header />

      <ThumbnailGallery
        samples={visibleSamples}
        selectedSample={selectedSample}
        onRefresh={refreshSamples}
        onClickSelect={(s) => { if (inferenceState !== 'loading') setSelectedSample(s) }}
        disabled={inferenceState === 'loading'}
      />

      <div className="center">
        <CameraSceneMap
          cameraNames={cameraNames}
          selectedCamera={selectedCamera}
          cameraData={manifest.cameras}
          onSelect={setSelectedCamera}
        />
        <ModelDropZone
          inferenceState={inferenceState}
          phase={phase}
          inputSample={selectedSample}
          onDrop={runInference}
          manifest={manifest}
        />
      </div>

      <div className="result-col">
        <LocalizationViewer result={result} inferenceState={inferenceState} />
        <ResultCard result={result} inferenceState={inferenceState} />
      </div>

      <FooterNote autoDemo={autoDemo} onToggleAuto={() => setAutoDemo(p => !p)} />
    </div>
  )
}
