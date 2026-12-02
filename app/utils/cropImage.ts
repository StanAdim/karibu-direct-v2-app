/** Center-crop an image file to a fixed aspect ratio and optionally downscale. */

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load image'))
    img.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob)
          resolve(blob)
        else
          reject(new Error('Could not encode image'))
      },
      mimeType,
      quality
    )
  })
}

export async function cropImageFileToAspect(
  file: File,
  aspectRatio: number,
  options?: { maxWidth?: number, quality?: number }
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif')
    return file

  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const srcW = img.naturalWidth
    const srcH = img.naturalHeight
    if (!srcW || !srcH)
      return file

    const srcAspect = srcW / srcH
    let cropW = srcW
    let cropH = srcH
    if (srcAspect > aspectRatio)
      cropW = Math.round(srcH * aspectRatio)
    else
      cropH = Math.round(srcW / aspectRatio)

    const sx = Math.max(0, Math.round((srcW - cropW) / 2))
    const sy = Math.max(0, Math.round((srcH - cropH) / 2))

    const maxW = options?.maxWidth ?? (aspectRatio >= 1.4 ? 1920 : 1080)
    let outW = cropW
    let outH = cropH
    if (outW > maxW) {
      outW = maxW
      outH = Math.max(1, Math.round(maxW / aspectRatio))
    }

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx)
      return file
    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH)

    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const blob = await canvasToBlob(canvas, mimeType, options?.quality ?? 0.9)
    const base = file.name.replace(/\.[^.]+$/, '')
    const ext = mimeType === 'image/png' ? 'png' : 'jpg'
    return new File([blob], `${base}.${ext}`, { type: mimeType, lastModified: Date.now() })
  }
  finally {
    URL.revokeObjectURL(url)
  }
}
