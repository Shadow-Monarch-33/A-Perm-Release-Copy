export type CfopPath = "beginner" | "advanced";
export type LessonPath = CfopPath | "layer-by-layer";

export function lessonUrl(path: LessonPath) {
  return path === "layer-by-layer" ? "/learn/layer-by-layer" : `/learn/cfop/${path}`;
}

type Collection = "f2l" | "oll" | "pll";
export type CfopRoute =
  | { view: "index" }
  | { view: "notation" }
  | { view: "paths" }
  | { view: "redirect"; to: string }
  | { view: "lesson"; path: LessonPath; stageId?: string }
  | { view: "collection"; collection: Collection }
  | { view: "case"; collection: Collection; caseId: string };

// Parse independently of the workshop aliases. Only these three collections
// can be opened, and their parent never comes from a query parameter.
export function cfopRoute(pathname: string): CfopRoute {
  const path = pathname.replace(/\/$/, "");
  if (path === "/learn/notation") return { view: "notation" };
  if (path === "/learn/cfop") return { view: "paths" };
  const guide = /^\/learn\/(layer-by-layer|cfop\/beginner\/first-solve)(?:\/([a-z0-9-]+))?$/.exec(path);
  if (guide) {
    const stageId = guide[2];
    if (guide[1] !== "layer-by-layer") {
      return { view: "redirect", to: lessonUrl("layer-by-layer") + (stageId ? `/${stageId}` : "") };
    }
    return { view: "lesson", path: "layer-by-layer", stageId };
  }
  const lesson = /^\/learn\/cfop\/(beginner|advanced)(?:\/([a-z0-9-]+))?$/.exec(path);
  if (lesson) return { view: "lesson", path: lesson[1] as CfopPath, stageId: lesson[2] };
  const set = /^\/learn\/(f2l|oll|pll)(?:\/([a-zA-Z0-9_-]+))?$/.exec(path);
  if (set) {
    const collection = set[1] as Collection;
    return set[2] ? { view: "case", collection, caseId: set[2] } : { view: "collection", collection };
  }
  return { view: "index" };
}
