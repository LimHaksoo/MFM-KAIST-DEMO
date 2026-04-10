import { SampleItem } from '../types'

export function pickRandomSamples(items: SampleItem[], count: number): SampleItem[] {
  if (items.length <= count) return [...items]
  const shuffled = [...items].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}
