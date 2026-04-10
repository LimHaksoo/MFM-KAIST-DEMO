#!/usr/bin/env node
/**
 * prepare-assets.mjs
 * Generates optimized thumbnail and display images from raw dataset images.
 * Usage: node scripts/prepare-assets.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const PUBLIC = path.resolve('public')
const DATASETS = path.join(PUBLIC, 'datasets')
const OPTIMIZED = path.join(PUBLIC, 'optimized')

const THUMB_SIZE = 256
const DISPLAY_MAX_SIZE = 1024
const JPEG_QUALITY = 80
const MAX_IMAGES_PER_CAMERA = 200
const FORCE = true

function isImage(f) { return /\.(jpe?g|png|bmp|tiff?)$/i.test(f) }

function findImagesRecursive(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...findImagesRecursive(full))
    else if (e.isFile() && isImage(e.name)) out.push(full)
  }
  return out
}

async function resize(src, dest, maxSize) {
  if (!FORCE && fs.existsSync(dest)) return true
  try {
    await sharp(src)
      .resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
      .toFile(dest)
    return true
  } catch (e) {
    console.warn(`  ⚠ ${path.basename(src)}: ${e.message}`)
    return false
  }
}

async function main() {
  console.log('=== 최적화 이미지 생성 ===')
  if (!fs.existsSync(DATASETS)) { console.log('datasets/ 없음'); return }

  const cameras = fs.readdirSync(DATASETS)
    .filter(d => /^Camera\d+$/i.test(d) && fs.statSync(path.join(DATASETS, d)).isDirectory())
    .sort()

  console.log('카메라:', cameras.join(', ') || '없음')

  for (const cam of cameras) {
    const allImages = findImagesRecursive(path.join(DATASETS, cam))
    // basename 기준 중복 제거
    const seen = new Set()
    const unique = []
    for (const f of allImages) {
      const base = path.basename(f, path.extname(f)).toLowerCase()
      if (!seen.has(base)) { seen.add(base); unique.push(f) }
    }

    console.log(`\n${cam}: ${unique.length}개 이미지 발견`)
    if (unique.length === 0) continue

    const td = path.join(OPTIMIZED, cam, 'thumbs')
    const dd = path.join(OPTIMIZED, cam, 'display')
    fs.mkdirSync(td, { recursive: true })
    fs.mkdirSync(dd, { recursive: true })

    const batch = unique.slice(0, MAX_IMAGES_PER_CAMERA)
    let ok = 0
    for (const src of batch) {
      const base = path.basename(src, path.extname(src))
      const a = await resize(src, path.join(td, base + '.jpg'), THUMB_SIZE)
      const b = await resize(src, path.join(dd, base + '.jpg'), DISPLAY_MAX_SIZE)
      if (a && b) ok++
      if (ok % 100 === 0 && ok > 0) console.log(`  ${ok}/${batch.length}`)
    }
    console.log(`  ✓ ${ok} 완료`)
  }
  console.log('\n✓ 전체 완료')
}

main().catch(e => { console.error(e); process.exit(1) })
