const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB input cap
const MAX_DATA_URL_LENGTH = 55000; // Fits safely inside CREATOR_AVATAR_MAX (60000)

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = src;
  });
}

function renderSquareJpeg(img: HTMLImageElement, targetPx: number, quality: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetPx;
  canvas.height = targetPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable in this browser.');
  }

  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.max(0, Math.floor((img.naturalWidth - side) / 2));
  const sy = Math.max(0, Math.floor((img.naturalHeight - side) / 2));

  // White matte behind transparent PNG/WebP before JPEG encoding
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetPx, targetPx);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetPx, targetPx);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Center-crops and compresses a user-selected image file into a crisp square JPEG
 * data URL sized safely for Firestore creator profiles.
 */
export async function processProfileImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, or WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image file must be smaller than 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const attempts: Array<[number, number]> = [
      [224, 0.86],
      [224, 0.76],
      [224, 0.64],
      [192, 0.7],
      [160, 0.65],
      [128, 0.58],
    ];

    for (const [size, quality] of attempts) {
      const dataUrl = renderSquareJpeg(img, size, quality);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return dataUrl;
      }
    }

    throw new Error('Image could not be compressed enough. Try a simpler photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
