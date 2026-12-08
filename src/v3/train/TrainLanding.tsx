import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Play } from "lucide-react";
import { Link } from "react-router";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { createScopedPracticeRepository } from "../../accounts/scopedRepositories";
import type { AccountScope } from "../../accounts/types";
import { referenceColors } from "../../algorithms/colors";
import { caseStickers } from "../../algorithms/cube";
import { pllCases } from "../../algorithms/data/pll";
import { collection } from "../../practice/collections";
import type { Session } from "../../practice/session";
import "./trainLanding.css";

const MODES = [
  { id: "recognition", name: "Recognition", task: "Identify the case" },
  { id: "recall", name: "Recall", task: "Remember the moves" },
  { id: "execution", name: "Execution", task: "Time your turns" },
] as const;
type TrainMode = typeof MODES[number]["id"];

// The Recognition print uses an actual case from A Perm's library.
const artworkCase = caseStickers(pllCases.find((entry) => entry.id === "pll-t")!);
const ARTWORK_NOTATION = ["R", "U", "R′", "U′"];

function ModeArtwork({ mode, index }: { mode: TrainMode; index: number }) {
  return (
    <div className="train-launch-art" aria-hidden="true">
      <span className="train-art-index">0{index + 1}</span>
      {mode === "recognition" ? (
        <svg className="train-art-case" viewBox="0 0 232 160" fill="none">
          <path d="M32 48V24h26m116 0h26v24M32 112v24h26m116 0h26v-24M116 16v10m0 108v10" stroke="currentColor" opacity=".65" strokeWidth="1.5" />
          <g stroke="#152126" strokeWidth="1.5">
            {artworkCase.U.map((color, i) => (
              <rect key={i} x={81 + (i % 3) * 24} y={45 + Math.floor(i / 3) * 24} width="22" height="22" rx="2" fill={referenceColors[color]} />
            ))}
            {(["F", "R", "B", "L"] as const).flatMap((face) =>
              artworkCase[face].map((color, i) => {
                const geometry = {
                  F: [81 + i * 24, 121, 22, 10],
                  L: [67, 45 + i * 24, 10, 22],
                  B: [129 - i * 24, 31, 22, 10],
                  R: [157, 93 - i * 24, 10, 22],
                }[face];
                return <rect key={face + i} x={geometry[0]} y={geometry[1]} width={geometry[2]} height={geometry[3]}
                  rx="1.5" fill={referenceColors[color]} />;
              }))}
          </g>
        </svg>
      ) : mode === "recall" ? (
        <div className="train-art-notation">
          {ARTWORK_NOTATION.map((move) => <span key={move}>{move}</span>)}
        </div>
      ) : (
        <div className="train-art-stopwatch">
          <span>2.43<small>s</small></span>
          <div className="train-art-splits" />
        </div>
      )}
    </div>
  );
}

export function TrainLanding({ visible }: { visible: boolean }) {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const scopeKey = scope.kind === "account" ? `${scope.accountId}:${scope.generation}` : "guest";
  const [saved, setSaved] = useState<{ key: string; session: Session | null }>({ key: "", session: null });
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const currentScope = scopeRef.current;
    const repository = createScopedPracticeRepository(() => currentScope);
    void repository.listAll().then(({ sessions }) => {
      if (!alive) return;
      const session = sessions.filter((entry) => entry.status === "active" &&
        entry.config.length === 10 && entry.attempts.length > 0).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
      setSaved({ key: scopeKey, session });
    }).catch(() => { /* The launch options work without history. */ });
    return () => { alive = false; };
  }, [visible, scopeKey, account?.dataVersion]);

  useEffect(() => {
    if (!visible) return;
    const frame = requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  const resume = saved.key === scopeKey ? saved.session : null;
  const resumeQuery = resume ? new URLSearchParams({ collection: resume.config.collectionId, resume: resume.id }) : null;
  const resumeMode = MODES.find((mode) => mode.id === resume?.config.mode)?.name;

  return (
    <section className="v3-stage-container v3-train-page v3-train-launch" hidden={!visible}
      data-testid="v3-screen-train" data-timer-shortcuts="off">
      <div className="train-launch-inner" data-testid="v3-train-home">
        <h1 data-v3-screen-heading tabIndex={-1} ref={heading}>Train</h1>
        <nav className="train-launch-deck" aria-label="Training drills">
          {MODES.map(({ id, name, task }, index) => (
            <Link key={id} to={`/train/${id}`} className="train-launch-card" data-mode={id}
              data-testid={`v3-train-start-${id}`}>
              <ModeArtwork mode={id} index={index} />
              <span className="train-launch-card-copy">
                <strong>{name}</strong>
                <span>{task}</span>
              </span>
              <span className="train-launch-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
            </Link>
          ))}
        </nav>
        {resume && resumeQuery && <Link className="train-launch-resume" data-testid="v3-train-resume"
          to={`/train/${resume.config.mode}?${resumeQuery}`}>
          <span className="train-launch-resume-icon"><Play size={15} aria-hidden="true" /></span>
          <span className="train-launch-resume-copy">
            <strong>Resume {resumeMode}</strong>
            <span>{collection(resume.config.collectionId).name} · {resume.attempts.length}/10 answered</span>
          </span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>}
      </div>
    </section>
  );
}
