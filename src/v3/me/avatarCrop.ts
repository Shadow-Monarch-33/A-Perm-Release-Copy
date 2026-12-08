export const AVATAR_OUTPUT_SIZE = 256;
export const AVATAR_CROP_STAGE_SIZE = 260;
export const MAX_AVATAR_SOURCE_BYTES = 12 * 1024 * 1024; // 12 MB
export const MIN_AVATAR_DIMENSION = 32;
export const MAX_AVATAR_DIMENSION = 8192;
export const MAX_AVATAR_PIXELS = 36_000_000;

export const SUPPORTED_AVATAR_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export interface AvatarCropState {
  zoom: number; // 1..3
  offsetX: number; // px in crop-stage coordinates relative to centered image
  offsetY: number;
}

export function validateAvatarFile(file: File): string | null {
  if (!file) return "Please choose an image file.";
  const mime = (file.type || "").toLowerCase();
  if (mime === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    return "SVG files are not supported. Choose a JPEG, PNG, or WebP image.";
  }
  if (!SUPPORTED_AVATAR_MIME_TYPES.has(mime)) {
    return "Unsupported image format. Please choose a JPEG, PNG, or WebP photo.";
  }
  if (file.size <= 0) {
    return "This image file is empty.";
  }
  if (file.size > MAX_AVATAR_SOURCE_BYTES) {
    return "Image is too large (max 12 MB).";
  }
  return null;
}

export function validateAvatarDimensions(
  naturalWidth: number,
  naturalHeight: number,
): string | null {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    return "Could not read image dimensions. The file may be corrupted.";
  }
  if (
    naturalWidth < MIN_AVATAR_DIMENSION ||
    naturalHeight < MIN_AVATAR_DIMENSION
  ) {
    return `Image is too small (minimum ${MIN_AVATAR_DIMENSION}×${MIN_AVATAR_DIMENSION} px).`;
  }
  if (
    naturalWidth > MAX_AVATAR_DIMENSION ||
    naturalHeight > MAX_AVATAR_DIMENSION ||
    naturalWidth * naturalHeight > MAX_AVATAR_PIXELS
  ) {
    return "Image resolution is too large (max 8192 px per side).";
  }
  return null;
}

export function computeCoverScale(
  naturalWidth: number,
  naturalHeight: number,
  stageSize: number = AVATAR_CROP_STAGE_SIZE,
): number {
  const minSide = Math.min(naturalWidth, naturalHeight);
  if (minSide <= 0) return 1;
  return stageSize / minSide;
}

export function clampCropOffset(
  offsetX: number,
  offsetY: number,
  naturalWidth: number,
  naturalHeight: number,
  zoom: number,
  stageSize: number = AVATAR_CROP_STAGE_SIZE,
): { offsetX: number; offsetY: number } {
  const clampedZoom = Math.max(1, Math.min(3, zoom));
  const scale = computeCoverScale(naturalWidth, naturalHeight, stageSize) * clampedZoom;
  const renderedW = naturalWidth * scale;
  const renderedH = naturalHeight * scale;
  const maxOffsetX = Math.max(0, (renderedW - stageSize) / 2);
  const maxOffsetY = Math.max(0, (renderedH - stageSize) / 2);
  return {
    offsetX: Math.max(-maxOffsetX, Math.min(maxOffsetX, offsetX)) || 0,
    offsetY: Math.max(-maxOffsetY, Math.min(maxOffsetY, offsetY)) || 0,
  };
}

export function computeSourceCropRect({
  naturalWidth,
  naturalHeight,
  zoom,
  offsetX,
  offsetY,
  stageSize = AVATAR_CROP_STAGE_SIZE,
}: {
  naturalWidth: number;
  naturalHeight: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
  stageSize?: number;
}): { sx: number; sy: number; sSize: number } {
  const clampedZoom = Math.max(1, Math.min(3, zoom));
  const scale = computeCoverScale(naturalWidth, naturalHeight, stageSize) * clampedZoom;
  const clamped = clampCropOffset(
    offsetX,
    offsetY,
    naturalWidth,
    naturalHeight,
    clampedZoom,
    stageSize,
  );
  const renderedW = naturalWidth * scale;
  const renderedH = naturalHeight * scale;
  const imgLeft = (stageSize - renderedW) / 2 + clamped.offsetX;
  const imgTop = (stageSize - renderedH) / 2 + clamped.offsetY;

  const sx = Math.max(0, -imgLeft / scale);
  const sy = Math.max(0, -imgTop / scale);
  const sSize = Math.min(
    stageSize / scale,
    naturalWidth - sx,
    naturalHeight - sy,
  );
  return { sx, sy, sSize };
}

export async function renderCroppedAvatarBlob(
  image: HTMLImageElement,
  crop: AvatarCropState,
  stageSize: number = AVATAR_CROP_STAGE_SIZE,
  outputSize: number = AVATAR_OUTPUT_SIZE,
): Promise<{ blob: Blob; dataUrl: string }> {
  const { sx, sy, sSize } = computeSourceCropRect({
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    zoom: crop.zoom,
    offsetX: crop.offsetX,
    offsetY: crop.offsetY,
    stageSize,
  });

  const canvas = document.createElement("canvas");
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize image canvas.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, outputSize, outputSize);
  ctx.drawImage(image, sx, sy, sSize, sSize, 0, 0, outputSize, outputSize);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) {
          resolve(b);
          return;
        }
        canvas.toBlob(
          (fallback) => {
            if (fallback) resolve(fallback);
            else reject(new Error("Could not encode cropped avatar."));
          },
          "image/png",
        );
      },
      "image/webp",
      0.88,
    );
  });

  const dataUrl = await blobToDataUrl(blob);
  return { blob, dataUrl };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to read image data."));
    };
    reader.onerror = () => reject(new Error("Failed to read image data."));
    reader.readAsDataURL(blob);
  });
}

export async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return loadImageFromDataUrl(await blobToDataUrl(file));
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Could not decode this image. It may be malformed or unsupported."));
    img.src = dataUrl;
  });
}
