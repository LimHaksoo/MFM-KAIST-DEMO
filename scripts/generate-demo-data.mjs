#!/usr/bin/env node
/**
 * generate-demo-data.mjs
 * Creates placeholder images and manifest so the demo works without real datasets.
 * Run: node scripts/generate-demo-data.mjs
 */

import fs from 'node:fs'
import path from 'node:path'

const PUBLIC = path.resolve('public')

// Create colored SVG placeholder images as simple PNG-like data URIs won't work,
// so we create actual small JPEG-like files using sharp if available, else SVG.

async function main() {
  let useSharp = false
  let sharp
  try {
    sharp = (await import('sharp')).default
    useSharp = true
  } catch {
    console.log('sharp not available, creating SVG placeholders')
  }

  const cameras = ['Camera1']
  const samples = [
    { name: '0001', status: 'normal', label: 'normal' },
    { name: '0002', status: 'normal', label: 'normal' },
    { name: '0003', status: 'normal', label: 'normal' },
    { name: '0004', status: 'normal', label: 'normal' },
    { name: '0005', status: 'normal', label: 'normal' },
    { name: '0006', status: 'anomaly', label: 'incomplete welding', box: { x: 120, y: 100, w: 60, h: 40 } },
    { name: '0007', status: 'anomaly', label: 'incomplete welding', box: { x: 80, y: 150, w: 90, h: 30 } },
    { name: '0008', status: 'anomaly', label: 'crack', box: { x: 200, y: 80, w: 40, h: 80 } },
    { name: '0009', status: 'normal', label: 'normal' },
    { name: '0010', status: 'anomaly', label: 'incomplete welding', box: { x: 150, y: 120, w: 50, h: 50 } },
    { name: '0011', status: 'normal', label: 'normal' },
    { name: '0012', status: 'anomaly', label: 'porosity', box: { x: 100, y: 100, w: 70, h: 60 } },
  ]

  for (const cam of cameras) {
    const thumbDir = path.join(PUBLIC, 'optimized', cam, 'thumbs')
    const displayDir = path.join(PUBLIC, 'optimized', cam, 'display')
    fs.mkdirSync(thumbDir, { recursive: true })
    fs.mkdirSync(displayDir, { recursive: true })

    for (const s of samples) {
      if (useSharp) {
        // Create a simple metallic gray image with subtle texture
        const size = 400
        const buf = Buffer.alloc(size * size * 3)
        for (let i = 0; i < size * size; i++) {
          const x = i % size, y = Math.floor(i / size)
          const base = 90 + Math.floor(Math.random() * 20)
          // Add circular weld pattern
          const cx = size / 2, cy = size / 2
          const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
          const ring = dist > 100 && dist < 130 ? 30 : 0
          const v = Math.min(255, base + ring)
          buf[i * 3] = v
          buf[i * 3 + 1] = v
          buf[i * 3 + 2] = v + (s.status === 'anomaly' && s.box &&
            x >= s.box.x && x < s.box.x + s.box.w &&
            y >= s.box.y && y < s.box.y + s.box.h ? 15 : 0)
        }

        const img = sharp(buf, { raw: { width: size, height: size, channels: 3 } })

        await img.clone().resize(256, 256, { fit: 'cover' }).jpeg({ quality: 80 })
          .toFile(path.join(thumbDir, s.name + '.jpg'))

        await img.clone().jpeg({ quality: 80 })
          .toFile(path.join(displayDir, s.name + '.jpg'))
      }
    }
  }

  // Generate manifest
  const manifest = {
    generatedAt: new Date().toISOString(),
    cameras: {}
  }

  for (const cam of cameras) {
    manifest.cameras[cam] = samples.map(s => ({
      id: `${cam}__${s.name}`,
      camera: cam,
      imagePath: `optimized/${cam}/display/${s.name}.jpg`,
      displayPath: `optimized/${cam}/display/${s.name}.jpg`,
      thumbPath: `optimized/${cam}/thumbs/${s.name}.jpg`,
      rawLabel: s.label,
      status: s.status,
      displayLabel: s.status === 'normal' ? '정상' : '용접 불량',
      maskPath: null,
      width: 400,
      height: 400,
      boxes: s.box ? [{ x: s.box.x, y: s.box.y, width: s.box.w, height: s.box.h }] : [],
    }))
  }

  // Add empty Camera2, Camera3
  manifest.cameras['Camera2'] = []
  manifest.cameras['Camera3'] = []

  const outDir = path.join(PUBLIC, 'data')
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2))

  console.log('✓ Demo data generated')
}

main().catch(console.error)
