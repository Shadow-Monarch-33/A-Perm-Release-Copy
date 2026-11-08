import { Copy, RefreshCw, Check } from "lucide-react";
import { ScramblePreview } from "./ScramblePreview";
import { memo, useState } from "react";
export const Scramble = memo(function Scramble({
  value,
  loading,
  error,
  locked,
  refresh,
}: {
  value: string;
  loading: boolean;
  error: boolean;
  locked: boolean;
  refresh: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setCopyError(false);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <section className="scramble-panel" aria-labelledby="scramble-title">
      <div className="section-line">
        <h2 id="scramble-title">Scramble</h2>
        <div className="actions">
          <button
            className="icon-button"
            aria-label={copied ? "Scramble copied" : "Copy scramble"}
            disabled={!value || loading || locked}
            onClick={() => void copy()}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
          </button>
          <button
            className="text-button"
            disabled={locked || loading}
            onClick={refresh}
          >
            <RefreshCw size={15} />{" "}
            <span>{error ? "Retry" : "New scramble"}</span>
          </button>
        </div>
      </div>
      <p className="scramble-text" aria-busy={loading}>
        {loading
          ? "Generating your next scramble…"
          : error
            ? "Scramble unavailable. Retry to generate a valid 3×3 scramble."
            : value}
      </p>
      {copyError && (
        <p role="status" className="muted">
          Copy unavailable. You can select and copy the notation.
        </p>
      )}
    </section>
  );
});

export function ScramblePreviewControl({value, loading, error}: {value:string;loading:boolean;error:boolean}) {
  const [open,setOpen] = useState(false);
  return <details className="scramble-preview-disclosure" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Cube preview</summary>
    {open && (loading ? <p role="status">Generating scramble…</p> : error ? <p role="status">Scramble unavailable.</p> : value && <ScramblePreview key={value} scramble={value} whiteTop />)}
  </details>;
}
