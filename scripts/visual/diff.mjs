#!/usr/bin/env node
/**
 * Pixel diff for the screenshots made by capture.mjs.
 *
 *   node scripts/visual/diff.mjs tests/visual/baseline tests/visual/after
 *
 * Compares every PNG name present in both folders, prints the number of differing pixels, and
 * writes a red overlay into <b>/diff/<name> when a pair differs. Exits 1 when anything differs
 * or a dimension changes, so it can be a CI gate.
 */
import {
  mkdir, readFile, readdir, writeFile 
} from 'node:fs/promises'
import {
  basename, extname, join, resolve 
} from 'node:path'
import { chromium } from 'playwright'

const dirA = resolve(process.argv[2] ?? 'tests/visual/baseline')
const dirB = resolve(process.argv[3] ?? 'tests/visual/after')
const overlayDir = join(dirB, 'diff')

const pngs = async dir =>
  (await readdir(dir)).filter(file => extname(file) === '.png').sort()

async function main() {
  const [a, b] = await Promise.all([pngs(dirA), pngs(dirB)])
  const names = a.filter(name => b.includes(name))
  if (!names.length) throw new Error(`no overlapping PNGs in ${dirA} and ${dirB}`)
  const onlyA = a.filter(name => !b.includes(name))
  const onlyB = b.filter(name => !a.includes(name))

  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.setContent('<canvas id="c"></canvas>')
  let failures = 0

  for (const name of names) {
    const left = (await readFile(join(dirA, name))).toString('base64')
    const right = (await readFile(join(dirB, name))).toString('base64')
    const result = await page.evaluate(async ({
      left, right 
    }) => {
      const load = source => new Promise((done, fail) => {
        const image = new Image()
        image.onload = () => done(image)
        image.onerror = fail
        image.src = `data:image/png;base64,${source}`
      })
      const [imageA, imageB] = await Promise.all([load(left), load(right)])
      if (imageA.width !== imageB.width || imageA.height !== imageB.height) {
        return { size: [imageA.width, imageA.height, imageB.width, imageB.height] }
      }
      const canvas = document.getElementById('c')
      canvas.width = imageA.width
      canvas.height = imageA.height
      const context = canvas.getContext('2d', { willReadFrequently: true })
      context.drawImage(imageA, 0, 0)
      const pixelsA = context.getImageData(0, 0, canvas.width, canvas.height).data
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.drawImage(imageB, 0, 0)
      const pixelsB = context.getImageData(0, 0, canvas.width, canvas.height).data

      let diff = 0
      let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1
      for (let index = 0; index < pixelsA.length; index += 4) {
        if (pixelsA[index] === pixelsB[index] &&
            pixelsA[index + 1] === pixelsB[index + 1] &&
            pixelsA[index + 2] === pixelsB[index + 2]) continue
        diff += 1
        const pixel = index / 4
        const x = pixel % canvas.width
        const y = Math.floor(pixel / canvas.width)
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
      if (!diff) return { diff: 0 }

      /* the overlay: the new shot washed out, every differing pixel in red */
      const rgba = new Uint8ClampedArray(pixelsB)
      for (let index = 0; index < rgba.length; index += 4) {
        const grey = Math.round((rgba[index] + rgba[index + 1] + rgba[index + 2]) / 3)
        rgba[index] = rgba[index + 1] = rgba[index + 2] = 200 + Math.round(grey * 0.2)
      }
      for (let index = 0; index < pixelsA.length; index += 4) {
        if (pixelsA[index] === pixelsB[index] &&
            pixelsA[index + 1] === pixelsB[index + 1] &&
            pixelsA[index + 2] === pixelsB[index + 2]) continue
        rgba[index] = 220; rgba[index + 1] = 20; rgba[index + 2] = 60; rgba[index + 3] = 255
      }
      context.putImageData(new ImageData(rgba, canvas.width, canvas.height), 0, 0)
      return {
        diff,
        total: canvas.width * canvas.height,
        bbox: [minX, minY, maxX, maxY],
        overlay: canvas.toDataURL('image/png'),
      }
    }, {
      left,
      right 
    })

    if (result.size) {
      failures += 1
      console.log(`FAIL ${name}: size ${result.size.slice(0, 2).join('x')} vs ${result.size.slice(2).join('x')}`)
      continue
    }
    if (result.diff) {
      failures += 1
      await mkdir(overlayDir, { recursive: true })
      await writeFile(
        join(overlayDir, basename(name)),
        Buffer.from(result.overlay.split(',')[1], 'base64'),
      )
      const percent = (result.diff / result.total * 100).toFixed(4)
      console.log(`FAIL ${name}: ${result.diff} px differ (${percent}%), bbox ${result.bbox.join(',')}`)
    } else {
      console.log(`ok   ${name}`)
    }
  }

  if (onlyA.length || onlyB.length) {
    console.log(`note: only in ${dirA}: ${onlyA.length ? onlyA.join(', ') : '—'}`)
    console.log(`note: only in ${dirB}: ${onlyB.length ? onlyB.join(', ') : '—'}`)
  }

  await browser.close()
  if (failures) {
    console.error(`\n${failures} of ${names.length} screenshots differ`)
    process.exitCode = 1
  } else {
    console.log(`\nall ${names.length} screenshots are identical`)
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
