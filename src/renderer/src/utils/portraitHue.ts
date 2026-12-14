// 按色相分桶，让围巾、发饰等小面积高彩度细节优先于肤色、白发与阴影。
export async function portraitHue(src: string): Promise<number> {
  const fallback = 342
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (!ctx) return fallback
    ctx.drawImage(image, 0, 0, 64, 64)
    const pixels = ctx.getImageData(0, 0, 64, 64).data
    const weights = new Float32Array(36)
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 180) continue
      const [r, g, b] = pixels.subarray(i, i + 3)
      const max = Math.max(r, g, b)
      const delta = max - Math.min(r, g, b)
      if (delta < 30 || max < 75) continue
      const sector =
        max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta
      const hue = (sector * 60 + 360) % 360
      const weight = delta ** 2 * (hue > 12 && hue < 42 && max > 210 ? 0.23 : 1)
      weights[Math.round(hue / 10) % 36] += weight
    }
    const peak = Math.max(...weights)
    return peak ? weights.indexOf(peak) * 10 : fallback
  } catch {
    // 未能读取像素时仍保留角色原图。
    return fallback
  }
}
