import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import {
  AVATAR_CROP_STAGE_SIZE,
  clampCropOffset,
  computeCoverScale,
  renderCroppedAvatarBlob,
  type AvatarCropState,
} from "./avatarCrop";

const INITIAL_CROP: AvatarCropState = { zoom: 1, offsetX: 0, offsetY: 0 };

export function AvatarCropModal({
  open,
  image,
  onCancel,
  onSave,
}: {
  open: boolean;
  image: HTMLImageElement | null;
  onCancel: () => void;
  onSave: (result: { blob: Blob; dataUrl: string }) => Promise<void> | void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [crop, setCrop] = useState<AvatarCropState>(INITIAL_CROP);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && image) {
      setCrop(INITIAL_CROP);
      setError("");
      setSaving(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, image]);

  if (!image) {
    return (
      <dialog
        ref={dialogRef}
        className="v3-dialog v3-avatar-crop-dialog"
        aria-label="Crop profile photo"
      />
    );
  }

  const natW = image.naturalWidth;
  const natH = image.naturalHeight;
  const coverScale = computeCoverScale(natW, natH, AVATAR_CROP_STAGE_SIZE);
  const effectiveScale = coverScale * crop.zoom;
  const renderedW = natW * effectiveScale;
  const renderedH = natH * effectiveScale;

  function updateCrop(nextZoom: number, rawOffsetX: number, rawOffsetY: number) {
    const zoom = Math.max(1, Math.min(3, Number(nextZoom.toFixed(2))));
    const clamped = clampCropOffset(
      rawOffsetX,
      rawOffsetY,
      natW,
      natH,
      zoom,
      AVATAR_CROP_STAGE_SIZE,
    );
    setCrop({ zoom, offsetX: clamped.offsetX, offsetY: clamped.offsetY });
  }

  function nudge(dx: number, dy: number) {
    updateCrop(crop.zoom, crop.offsetX + dx, crop.offsetY + dy);
  }

  async function handleConfirm() {
    if (!image || saving) return;
    setSaving(true);
    setError("");
    try {
      const encoded = await renderCroppedAvatarBlob(
        image,
        crop,
        AVATAR_CROP_STAGE_SIZE,
      );
      await onSave(encoded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save photo.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="v3-dialog v3-avatar-crop-dialog"
      aria-labelledby="v3-avatar-crop-title"
      data-testid="v3-avatar-crop-dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onCancel();
      }}
    >
      <div className="v3-avatar-crop-shell">
        <header className="v3-avatar-crop-head">
          <h2 id="v3-avatar-crop-title">Adjust profile photo</h2>
          <button
            type="button"
            className="v3-icon-btn"
            onClick={onCancel}
            disabled={saving}
            aria-label="Cancel photo crop"
            data-testid="v3-avatar-crop-close"
          >
            <X size={16} />
          </button>
        </header>

        <p className="v3-profile-hint">
          Drag or use arrow keys to position your photo inside the circle.
        </p>

        <div
          className="v3-avatar-crop-stage"
          style={{
            width: AVATAR_CROP_STAGE_SIZE,
            height: AVATAR_CROP_STAGE_SIZE,
          }}
          tabIndex={0}
          role="application"
          aria-label="Circular photo crop area. Use arrow keys to reposition, or drag with pointer."
          data-testid="v3-avatar-crop-stage"
          onKeyDown={(e) => {
            const step = e.shiftKey ? 16 : 6;
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              nudge(-step, 0);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              nudge(step, 0);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              nudge(0, -step);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              nudge(0, step);
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              baseOffsetX: crop.offsetX,
              baseOffsetY: crop.offsetY,
            };
          }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            if (!d || d.pointerId !== e.pointerId) return;
            updateCrop(
              crop.zoom,
              d.baseOffsetX + (e.clientX - d.startX),
              d.baseOffsetY + (e.clientY - d.startY),
            );
          }}
          onPointerUp={(e) => {
            if (dragRef.current?.pointerId === e.pointerId) {
              dragRef.current = null;
            }
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          <img
            src={image.src}
            alt="Crop preview"
            draggable={false}
            className="v3-avatar-crop-img"
            style={{
              width: `${renderedW}px`,
              height: `${renderedH}px`,
              transform: `translate(${(AVATAR_CROP_STAGE_SIZE - renderedW) / 2 + crop.offsetX}px, ${(AVATAR_CROP_STAGE_SIZE - renderedH) / 2 + crop.offsetY}px)`,
            }}
          />
          <div className="v3-avatar-crop-mask" aria-hidden="true" />
        </div>

        <div className="v3-avatar-crop-zoom">
          <button
            type="button"
            className="v3-icon-btn"
            onClick={() => updateCrop(crop.zoom - 0.15, crop.offsetX, crop.offsetY)}
            disabled={saving || crop.zoom <= 1}
            aria-label="Zoom out"
            data-testid="v3-avatar-zoom-out"
          >
            <Minus size={14} />
          </button>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={crop.zoom}
            onChange={(e) =>
              updateCrop(Number(e.target.value), crop.offsetX, crop.offsetY)
            }
            aria-label="Zoom"
            className="v3-avatar-zoom-slider"
            data-testid="v3-avatar-zoom-slider"
          />
          <button
            type="button"
            className="v3-icon-btn"
            onClick={() => updateCrop(crop.zoom + 0.15, crop.offsetX, crop.offsetY)}
            disabled={saving || crop.zoom >= 3}
            aria-label="Zoom in"
            data-testid="v3-avatar-zoom-in"
          >
            <Plus size={14} />
          </button>
        </div>

        {error && (
          <p className="v3-inline-error" role="alert">
            {error}
          </p>
        )}

        <footer className="v3-avatar-crop-actions">
          <button
            type="button"
            className="v3-pill-btn"
            onClick={() => setCrop(INITIAL_CROP)}
            disabled={saving}
            data-testid="v3-avatar-crop-reset"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
          <div className="v3-avatar-crop-actions-right">
            <button
              type="button"
              className="v3-pill-btn"
              onClick={onCancel}
              disabled={saving}
              data-testid="v3-avatar-crop-cancel"
            >
              Cancel
            </button>
            <button
              type="button"
              className="v3-btn-primary"
              onClick={() => void handleConfirm()}
              disabled={saving}
              data-testid="v3-avatar-crop-save"
            >
              {saving ? "Saving…" : "Save photo"}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
