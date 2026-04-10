import { useEffect, useRef } from 'react'
import { SampleItem } from '../types'

export function useAutoDemo(
  enabled: boolean,
  inferenceIdle: boolean,
  visibleSamples: SampleItem[],
  onSelect: (s: SampleItem) => void,
  idleTimeout: number = 10000,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastActivity = useRef(Date.now())

  // Reset idle on any user interaction
  useEffect(() => {
    const reset = () => { lastActivity.current = Date.now() }
    window.addEventListener('pointerdown', reset)
    window.addEventListener('keydown', reset)
    return () => {
      window.removeEventListener('pointerdown', reset)
      window.removeEventListener('keydown', reset)
    }
  }, [])

  useEffect(() => {
    if (!enabled || !inferenceIdle || visibleSamples.length === 0) {
      if (timer.current) clearTimeout(timer.current)
      return
    }
    timer.current = setTimeout(() => {
      if (Date.now() - lastActivity.current >= idleTimeout) {
        const idx = Math.floor(Math.random() * visibleSamples.length)
        onSelect(visibleSamples[idx])
      }
    }, idleTimeout)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [enabled, inferenceIdle, visibleSamples, onSelect, idleTimeout])
}
