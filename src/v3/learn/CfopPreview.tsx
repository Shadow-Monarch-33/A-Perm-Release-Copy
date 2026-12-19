import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { compactCubeNotation } from "../../algorithms/compactNotation";
import { cornerExamples, firstSolveStages, type FirstSolveStage } from "./firstSolve";
import { LearnCubeThumbnail } from "./LearnCubeThumbnail";
import { advancedStages } from "./advancedCfop";
import { StageCubePreview } from "./StageCubePreview";
import { lessonUrl, type LessonPath, type CfopRoute } from "./cfopRoutes";
import type { MethodStageEntry } from "./methodWorkshops";
import { basicStages } from "./basicCfop";
import { NOTATION_PATH } from "./notation";
import "./cfopPreview.css";

const paths = {
  beginner: {
    title: "Beginner CFOP",
    summary: "Already solve the cube? Learn intuitive pairs and finish with two looks each for OLL and PLL.",
    preset: "cfop-cross",
    stages: basicStages,
  },
  "layer-by-layer": {
    title: "Layer by Layer",
    stages: firstSolveStages,
  },
  advanced: {
    title: "Advanced CFOP",
    summary: "Pair corners and edges, then solve the last layer with full OLL and PLL.",
    preset: "cfop-f2l",
    stages: advancedStages,
  },
} as const;
const advancedGoals: Record<string, string> = {
  cross: "Solve the four first-layer edges.",
  f2l: "Pair and insert the four corner-edge pairs.",
  oll: "Orient every last-layer piece. All 57 standard cases are available here.",
  pll: "Permute the oriented last layer. All 21 standard cases are available here.",
};

type PreviewRoute = Extract<CfopRoute, { view: "index" | "paths" | "lesson" }>;

export function CfopPreview({ route }: { route: PreviewRoute }) {
  const lesson = route.view === "lesson" ? paths[route.path] : undefined;
  const insideCfop = route.view === "lesson" && route.path !== "layer-by-layer";
  const title = lesson?.title ?? (route.view === "paths" ? "CFOP" : "Learn");
  return (
    <div className="cfop-preview">
      <header>
        {route.view !== "index" && (
          <Link className="cfop-back" to={insideCfop ? "/learn/cfop" : "/learn"}
            aria-label={insideCfop ? "Back to CFOP" : "Back to Learn"}>
            <ArrowLeft size={20} />
          </Link>
        )}
        <h1 data-v3-screen-heading>{title}</h1>
      </header>
      {route.view === "index" && (
        <>
          <section className="cfop-index-section" aria-labelledby="cfop-start-heading">
            <h2 id="cfop-start-heading">Start here</h2>
            <Link className="cfop-card" to={NOTATION_PATH} aria-label="Cube Notation">
              <span className="cfop-copy">
                <strong>Cube Notation</strong>
                <span>Pick a move and watch it turn on a 3D cube.</span>
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="cfop-card" to={lessonUrl("layer-by-layer")} aria-label="Layer by Layer">
              <span className="cfop-copy">
                <strong>Layer by Layer</strong>
                <span>Complete your first solve in seven steps.</span>
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </section>
          <section className="cfop-index-section" aria-labelledby="cfop-methods-heading">
            <h2 id="cfop-methods-heading">Methods</h2>
            <Link className="cfop-card cfop-wide" to="/learn/cfop" aria-label="CFOP">
              <span className="cfop-copy">
                <strong>CFOP</strong>
                <span>Cross, First Two Layers, Orientation and Permutation of the Last Layer</span>
              </span>
              <span className="cfop-sequence" aria-hidden="true">
                {paths.advanced.stages.map(stage =>
                  <LearnCubeThumbnail key={stage.id} preset={stage.preset} size={58} />
                )}
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </section>
        </>
      )}
      {route.view === "paths" && (
        <div className="cfop-paths">
          {(["beginner", "advanced"] as const).map(id => {
            const path = paths[id];
            return (
              <Link className="cfop-card" key={id} to={lessonUrl(id)} aria-label={path.title}>
                <LearnCubeThumbnail preset={path.preset} size={82} />
                <span className="cfop-copy">
                  <strong>{path.title}</strong>
                  <span>{path.summary}</span>
                </span>
                <ArrowRight />
              </Link>
            );
          })}
        </div>
      )}
      {route.view === "lesson" && <Lesson path={route.path} stageId={route.stageId} />}
    </div>
  );
}

function Lesson({ path, stageId }: { path: LessonPath; stageId?: string }) {
  const { stages } = paths[path];
  const stage = stages.find(item => item.id === stageId) ?? stages[0];
  return (
    <>
      <nav aria-label="Stages" className="cfop-rail">
        {stages.map(item => (
          <Link key={item.id} to={`${lessonUrl(path)}/${item.id}`}
            aria-current={item === stage ? "step" : undefined}>{item.label}</Link>
        ))}
      </nav>
      {"steps" in stage
        ? <BasicStage key={stage.id} stage={stage} />
        : <Stage key={path + stage.id} stage={stage} path={path} />}
    </>
  );
}

function CornerWalkthrough({ stage }: { stage: FirstSolveStage }) {
  const [view, setView] = useState<"3d" | "2d">("3d");
  const [item, setItem] = useState(cornerExamples[0]);
  const [index, setIndex] = useState(0);
  const phase = item.phases[index];
  return (
    <div className="v3-method-stage-layout">
      <StageCubePreview key={item.id + index} title={`${item.title} · ${phase.action}`}
        preset="solved" setup={phase.setup} alg={phase.move} singleStep viewMode={view} onViewMode={setView} />
      <article className="v3-method-stage-body">
        <h2>{stage.title}</h2>
        <div className="cfop-corner-action" aria-live="polite" aria-atomic="true">
          <strong>{phase.action} · {index + 1} of {item.phases.length}</strong>
          <span className="v3-mono">{phase.move}</span>
          <p className="v3-stage-lead">{phase.cue}</p>
        </div>
        <div className="cfop-corner-nav">
          <button type="button" className="v3-btn-secondary" aria-disabled={index === 0}
            onClick={() => index > 0 && setIndex(index - 1)}>Previous</button>
          <button type="button" className="v3-btn-primary" aria-disabled={index === item.phases.length - 1}
            onClick={() => index + 1 < item.phases.length && setIndex(index + 1)}>Next</button>
        </div>
        <label className="cfop-select">Example
          <select value={item.id} onChange={event => {
            setItem(cornerExamples[event.target.selectedIndex]);
            setIndex(0);
          }}>
            {cornerExamples.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
          </select>
        </label>
        <p className="v3-stage-lead">{stage.description}</p>
        <p className="v3-stage-lead"><strong>Check your cube</strong> · {stage.check}</p>
      </article>
    </div>
  );
}

function Stage({ stage, path }: { stage: MethodStageEntry | FirstSolveStage; path: LessonPath }) {
  const [view, setView] = useState<"3d" | "2d">("3d");
  const [selected, setSelected] = useState<string>();
  const example = stage.examples?.find(item => item.id === selected);
  const guide = "goalSetup" in stage ? stage : undefined;
  if (guide?.id === "position-corners") return <CornerWalkthrough stage={guide} />;
  const advanced = path === "advanced";
  const goal = advanced && advancedGoals[stage.id];
  const collection = advanced && "collectionLinks" in stage && stage.collectionLinks?.find(link => link.id === stage.id);
  const title = stage.title.replace(/^(CFOP )?Stage \d+ · /, "");
  return (
    <div className="v3-method-stage-layout">
      <StageCubePreview key={selected ?? "goal"} title={guide && example ? example.title : title}
        preset={guide && example ? "solved" : stage.preset}
        setup={example?.setup ?? guide?.goalSetup} alg={example?.alg} viewMode={view} onViewMode={setView} />
      <article className="v3-method-stage-body">
        <h2>{title}</h2>
        <p className="v3-stage-lead">{goal || stage.description}</p>
        {guide?.notes.map(note => <p key={note} className="v3-stage-lead">{note}</p>)}
        {collection && (
          <Link className="v3-btn-primary" to={`/learn/${collection.id}`}>
            {collection.label} <ArrowRight size={16} />
          </Link>
        )}
        {stage.examples?.map(item => (
          <div key={item.id} className="cfop-example">
            <button type="button" aria-expanded={example === item}
              onClick={() => setSelected(example === item ? undefined : item.id)}>
              {item.title}<ChevronDown size={16} />
            </button>
            {example === item && (
              <div>
                <p className="v3-stage-lead">{item.detail}</p>
                {item.alg && <code className="v3-mono">{guide ? item.alg : compactCubeNotation(item.alg)}</code>}
              </div>
            )}
          </div>
        ))}
        {guide && <p className="v3-stage-lead"><strong>Check your cube</strong> · {guide.check}</p>}
      </article>
    </div>
  );
}

function BasicStage({ stage }: { stage: typeof basicStages[number] }) {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<"3d" | "2d">("3d");
  const id = params.get("case");
  const step = stage.steps.find(group => group.exercises.some(item => item.id === id)) ?? stage.steps[0];
  const exercise = step.exercises.find(item => item.id === id) ?? step.exercises[0];
  return (
    <div className="v3-method-stage-layout">
      <StageCubePreview key={exercise.id} title={exercise.title} preset={stage.preset}
        setup={exercise.setup} alg={exercise.alg} viewMode={view} onViewMode={setView} />
      <article className="v3-method-stage-body">
        <h2>{stage.title}</h2>
        <p className="v3-stage-lead">{stage.description}</p>
        {stage.steps.length > 1 && (
          <div className="cfop-rail" role="group" aria-label="Choose a look">
            {stage.steps.map(group => (
              <Link key={group.name} to={`?case=${group.exercises[0].id}`}
                aria-current={group === step ? "true" : undefined}>{group.name}</Link>
            ))}
          </div>
        )}
        <p className="v3-stage-lead">{step.instruction}</p>
        <label className="cfop-select">Practice case
          <select value={exercise.id} onChange={event => setParams({ case: event.target.value })}>
            {step.exercises.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <p aria-live="polite" className="v3-stage-lead">{exercise.detail}</p>
        <details key={exercise.id} className="cfop-example">
          <summary>Move sequence</summary>
          <code className="v3-mono">{exercise.alg}</code>
        </details>
      </article>
    </div>
  );
}
