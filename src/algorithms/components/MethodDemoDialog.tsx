import { lazy, Suspense } from "react";
import { X } from "lucide-react";
import type { AlgorithmVariant } from "../types";
import { Dialog } from "../../components/ui/Dialog";

const CubeViewer = lazy(() =>
  import("./CubeViewer").catch(() => ({
    default: () => (
      <p role="status" className="viewer-loading">
        Cube could not load. The diagram and notation remain available; reload
        to try again.
      </p>
    ),
  })),
);

export interface Demo3DItem {
  title: string;
  moves: string;
  setup: string;
  explanation?: string;
  completionLabel?: string;
}

export function MethodDemoDialog({
  demo,
  onClose,
  viewerActive,
}: {
  demo: Demo3DItem | null;
  onClose: () => void;
  viewerActive: boolean;
}) {
  return (
    <Dialog
      open={Boolean(demo)}
      onClose={onClose}
      ariaLabelledBy="demo-3d-title"
      className="aperm-dialog modal-card demo-3d-modal"
    >
      {demo && (
        <>
          <header className="modal-header">
            <h3 id="demo-3d-title">{demo.title}</h3>
            <button
              type="button"
              autoFocus
              className="icon-button close-button"
              onClick={onClose}
              aria-label="Close demo"
            >
              <X size={18} />
            </button>
          </header>
          <div className="demo-3d-body">
            <Suspense
              fallback={
                <p role="status" className="viewer-loading">
                  Loading 3D cube…
                </p>
              }
            >
              <CubeViewer
                key={`${demo.title}:${demo.setup}`}
                variant={
                  {
                    id: "demo-3d",
                    notation: demo.moves,
                    setup: demo.setup,
                    status: "independently-cross-checked",
                    reference: { title: demo.title, url: "#" },
                    holding: demo.title,
                  } as unknown as AlgorithmVariant
                }
                visible={viewerActive}
                revealOnMount={true}
                completionLabel={demo.completionLabel}
              />
            </Suspense>
            <div className="demo-3d-meta">
              <code>{demo.moves}</code>
              {demo.explanation && <p>{demo.explanation}</p>}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
