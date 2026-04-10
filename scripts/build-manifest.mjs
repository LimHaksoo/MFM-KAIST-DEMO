#!/usr/bin/env node
/**
 * build-manifest.mjs
 * Reads CSV + scans directories, validates files, computes bboxes, writes manifest.
 * Usage: node scripts/build-manifest.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'csv-parse/sync'
import sharp from 'sharp'

const PUBLIC = path.resolve('public')
const DATASETS = path.join(PUBLIC, 'datasets')
const OPTIMIZED = path.join(PUBLIC, 'optimized')
const OUT = path.join(PUBLIC, 'data', 'manifest.json')

const MIN_COMPONENT_AREA = 20

// ── Helpers ──

function isImage(f) { return /\.(jpe?g|png|bmp|tiff?)$/i.test(f) }

/** Case-insensitive file lookup */
function resolveFile(absPath) {
  try { fs.accessSync(absPath); return absPath } catch {}
  const dir = path.dirname(absPath)
  const target = path.basename(absPath).toLowerCase()
  try {
    const match = fs.readdirSync(dir).find(e => e.toLowerCase() === target)
    if (match) return path.join(dir, match)
  } catch {}
  return null
}

/** Try multiple path strategies to find an image */
function resolveImagePath(csvPath, cameraDir, cameraName) {
  if (!csvPath) return null
  const normalized = csvPath.replace(/\\/g, '/')

  const strategies = [
    // 1) Relative to public/
    path.join(PUBLIC, normalized),
    // 2) Relative to public/datasets/
    path.join(DATASETS, normalized),
    // 3) Relative to cameraDir
    path.join(cameraDir, normalized),
    // 4) Strip camera prefix, relative to cameraDir
    path.join(cameraDir, normalized.replace(new RegExp(`^${cameraName}/`, 'i'), '')),
    // 5) Strip "datasets/" prefix
    path.join(PUBLIC, normalized.replace(/^datasets\//i, 'datasets/')),
  ]

  for (const s of strategies) {
    const found = resolveFile(s)
    if (found) return found
  }
  return null
}

function relPath(abs) { return path.relative(PUBLIC, abs).replace(/\\/g, '/') }

/** Recursively find all image files */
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

// ── BBox computation ──

async function computeBoxes(maskPath) {
  try {
    const { data, info } = await sharp(maskPath)
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const w = info.width, h = info.height, ch = info.channels
    const grid = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < Math.min(ch, 3); c++) {
        if (data[i * ch + c] > 0) { grid[i] = 1; break }
      }
    }

    // Connected components
    const label = new Int32Array(w * h)
    let next = 1
    const parent = [0]
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x] } return x }
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[Math.max(a,b)] = Math.min(a,b) }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x
        if (!grid[idx]) continue
        const up = y > 0 ? label[(y-1)*w+x] : 0
        const left = x > 0 ? label[y*w+x-1] : 0
        if (up && left) { label[idx] = Math.min(up, left); union(up, left) }
        else if (up) label[idx] = up
        else if (left) label[idx] = left
        else { label[idx] = next; parent.push(next); next++ }
      }
    }

    const bboxes = new Map()
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const l = label[y * w + x]
        if (!l) continue
        const root = find(l)
        if (!bboxes.has(root)) bboxes.set(root, { minX: x, minY: y, maxX: x, maxY: y, area: 0 })
        const b = bboxes.get(root)
        b.minX = Math.min(b.minX, x); b.minY = Math.min(b.minY, y)
        b.maxX = Math.max(b.maxX, x); b.maxY = Math.max(b.maxY, y)
        b.area++
      }
    }

    return [...bboxes.values()]
      .filter(b => b.area >= MIN_COMPONENT_AREA)
      .map(b => ({ x: b.minX, y: b.minY, width: b.maxX - b.minX + 1, height: b.maxY - b.minY + 1 }))
  } catch (e) {
    console.warn(`    ⚠ mask bbox 실패: ${e.message}`)
    return []
  }
}

async function getDims(p) {
  try { const m = await sharp(p).metadata(); return { width: m.width || 0, height: m.height || 0 } }
  catch { return { width: 0, height: 0 } }
}

// ── Build item from file ──

function findOptimized(cameraName, basename) {
  const thumbRel = `optimized/${cameraName}/thumbs/${basename}.jpg`
  const displayRel = `optimized/${cameraName}/display/${basename}.jpg`
  return {
    thumbPath: fs.existsSync(path.join(PUBLIC, thumbRel)) ? thumbRel : null,
    displayPath: fs.existsSync(path.join(PUBLIC, displayRel)) ? displayRel : null,
  }
}

// ── Process camera ──

async function processCamera(cameraName) {
  const cameraDir = path.join(DATASETS, cameraName)
  if (!fs.existsSync(cameraDir)) return []

  const items = []
  const seen = new Set()

  // ─ Try CSV first ─
  const csvCandidates = ['image_anno.csv', 'Image_anno.csv', 'image_Anno.csv']
  let csvPath = null
  for (const c of csvCandidates) {
    const p = path.join(cameraDir, c)
    if (fs.existsSync(p)) { csvPath = p; break }
  }
  // Also check case-insensitive
  if (!csvPath) {
    try {
      const match = fs.readdirSync(cameraDir).find(f => f.toLowerCase() === 'image_anno.csv')
      if (match) csvPath = path.join(cameraDir, match)
    } catch {}
  }

  if (csvPath) {
    console.log(`  📄 CSV: ${path.relative(PUBLIC, csvPath)}`)
    const raw = fs.readFileSync(csvPath, 'utf-8')
    let rows
    try {
      rows = parse(raw, { columns: true, skip_empty_lines: true, trim: true, bom: true })
    } catch (e) {
      console.warn(`  ⚠ CSV 파싱 실패: ${e.message}`)
      rows = []
    }
    console.log(`  CSV rows: ${rows.length}`)

    // Detect column names (case-insensitive)
    if (rows.length > 0) {
      const cols = Object.keys(rows[0])
      console.log(`  CSV 컬럼: ${cols.join(', ')}`)
    }

    let resolved = 0, skipped = 0
    for (const row of rows) {
      const imgCol = row.image || row.Image || row.IMAGE || row.img || ''
      const labelCol = (row.label || row.Label || row.LABEL || 'normal').trim()
      const maskCol = row.mask || row.Mask || row.MASK || ''

      if (!imgCol) { skipped++; continue }

      const imgAbs = resolveImagePath(imgCol, cameraDir, cameraName)
      if (!imgAbs) { skipped++; continue }

      const basename = path.basename(imgAbs, path.extname(imgAbs))
      const baseKey = basename.toLowerCase()
      if (seen.has(baseKey)) continue
      seen.add(baseKey)

      const labelLower = labelCol.toLowerCase()
      const isNormal = labelLower === 'normal'
      const status = isNormal ? 'normal' : 'anomaly'

      let maskAbs = null
      let boxes = []
      if (!isNormal && maskCol) {
        maskAbs = resolveImagePath(maskCol, cameraDir, cameraName)
        if (maskAbs) boxes = await computeBoxes(maskAbs)
      }

      const opt = findOptimized(cameraName, basename)
      const dims = await getDims(imgAbs)

      items.push({
        id: `${cameraName}__${basename}`,
        camera: cameraName,
        imagePath: relPath(imgAbs),
        displayPath: opt.displayPath || relPath(imgAbs),
        thumbPath: opt.thumbPath || relPath(imgAbs),
        rawLabel: labelCol,
        status,
        displayLabel: isNormal ? '정상' : '용접 불량',
        maskPath: maskAbs ? relPath(maskAbs) : null,
        width: dims.width,
        height: dims.height,
        boxes,
      })
      resolved++
    }
    console.log(`  CSV → 유효 ${resolved}개, 스킵 ${skipped}개`)
  }

  // ─ Fallback: directory scan ─
  if (items.length === 0) {
    console.log(`  📂 디렉토리 스캔 fallback`)

    // Find Normal / Anomaly directories recursively
    const normalDirs = []
    const anomalyDirs = []
    const maskDirs = []

    function scanForDirs(dir) {
      if (!fs.existsSync(dir)) return
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isDirectory()) continue
        const full = path.join(dir, e.name)
        const lower = e.name.toLowerCase()
        if (lower === 'normal') normalDirs.push(full)
        else if (lower === 'anomaly') anomalyDirs.push(full)
        else if (lower === 'masks') maskDirs.push(full)
        else scanForDirs(full)
      }
    }
    scanForDirs(cameraDir)

    console.log(`    Normal dirs: ${normalDirs.length}, Anomaly dirs: ${anomalyDirs.length}, Mask dirs: ${maskDirs.length}`)

    // Process Normal
    for (const nd of normalDirs) {
      for (const f of fs.readdirSync(nd).filter(isImage)) {
        const abs = path.join(nd, f)
        const basename = path.basename(f, path.extname(f))
        if (seen.has(basename.toLowerCase())) continue
        seen.add(basename.toLowerCase())
        const opt = findOptimized(cameraName, basename)
        const dims = await getDims(abs)
        items.push({
          id: `${cameraName}__${basename}`, camera: cameraName,
          imagePath: relPath(abs),
          displayPath: opt.displayPath || relPath(abs),
          thumbPath: opt.thumbPath || relPath(abs),
          rawLabel: 'normal', status: 'normal', displayLabel: '정상',
          maskPath: null, width: dims.width, height: dims.height, boxes: [],
        })
      }
    }

    // Process Anomaly
    for (const ad of anomalyDirs) {
      // Skip if this is under Masks/
      if (ad.toLowerCase().includes('masks')) continue
      for (const f of fs.readdirSync(ad).filter(isImage)) {
        const abs = path.join(ad, f)
        const basename = path.basename(f, path.extname(f))
        if (seen.has(basename.toLowerCase())) continue
        seen.add(basename.toLowerCase())

        // Find mask
        let maskAbs = null
        let boxes = []
        for (const md of maskDirs) {
          const anomDir = path.join(md, 'Anomaly')
          const altDir = md
          for (const checkDir of [anomDir, altDir]) {
            if (!fs.existsSync(checkDir)) continue
            const mf = fs.readdirSync(checkDir).find(m =>
              path.basename(m, path.extname(m)).toLowerCase() === basename.toLowerCase()
            )
            if (mf) { maskAbs = path.join(checkDir, mf); break }
          }
          if (maskAbs) break
        }
        if (maskAbs) boxes = await computeBoxes(maskAbs)

        const opt = findOptimized(cameraName, basename)
        const dims = await getDims(abs)
        items.push({
          id: `${cameraName}__${basename}`, camera: cameraName,
          imagePath: relPath(abs),
          displayPath: opt.displayPath || relPath(abs),
          thumbPath: opt.thumbPath || relPath(abs),
          rawLabel: 'anomaly', status: 'anomaly', displayLabel: '용접 불량',
          maskPath: maskAbs ? relPath(maskAbs) : null,
          width: dims.width, height: dims.height, boxes,
        })
      }
    }
  }

  const nAnomaly = items.filter(i => i.status === 'anomaly').length
  const nWithBox = items.filter(i => i.boxes.length > 0).length
  const nOptimized = items.filter(i => i.thumbPath.startsWith('optimized/')).length
  console.log(`  ✓ ${cameraName}: 총 ${items.length}개 (anomaly ${nAnomaly}, bbox ${nWithBox}, optimized ${nOptimized})`)

  return items
}

// ── Main ──

async function main() {
  console.log('=== 매니페스트 빌드 ===')
  console.log(`datasets: ${DATASETS}`)

  if (!fs.existsSync(DATASETS)) {
    console.log('⚠ datasets/ 없음 — 빈 매니페스트 생성')
    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), cameras: {} }, null, 2))
    return
  }

  // Find all Camera dirs
  const cameraDirs = fs.readdirSync(DATASETS)
    .filter(d => fs.statSync(path.join(DATASETS, d)).isDirectory())
    .filter(d => /^Camera\d+$/i.test(d))
    .sort()

  console.log('카메라:', cameraDirs.join(', ') || '없음')

  // Show directory structure for debugging
  for (const cam of cameraDirs) {
    const dir = path.join(DATASETS, cam)
    const entries = fs.readdirSync(dir)
    console.log(`\n[${cam}] 최상위: ${entries.join(', ')}`)
  }

  const cameras = {}
  for (const cam of cameraDirs) {
    console.log(`\n── ${cam} 처리 ──`)
    cameras[cam] = await processCamera(cam)
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), cameras }, null, 2))

  const total = Object.values(cameras).reduce((s, a) => s + a.length, 0)
  console.log(`\n✓ manifest.json → ${total}개 항목`)

  // Sanity check: 첫 항목 미리보기
  for (const [cam, arr] of Object.entries(cameras)) {
    if (arr.length > 0) {
      const first = arr[0]
      console.log(`  [${cam} 샘플] thumb=${first.thumbPath} display=${first.displayPath} status=${first.status}`)
    }
  }
}

main().catch(e => { console.error(e); process.exit(1) })
