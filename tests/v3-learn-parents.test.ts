import { describe, expect, it } from "vitest";
import {
  learnParentLabel,
  learnParentPath,
  learnParentQueryValue,
  learnQuery,
  resolveLearnParent,
} from "../src/v3/learn/learnParents";

describe("Learn back navigation goes up one level", () => {
  it("sends CFOP collections back to the matching CFOP stage by default", () => {
    expect(learnParentPath(resolveLearnParent("f2l", null))).toBe("/learn/method/cfop/f2l");
    expect(learnParentPath(resolveLearnParent("oll", null))).toBe("/learn/method/cfop/oll");
    expect(learnParentPath(resolveLearnParent("2look-pll", null))).toBe("/learn/method/cfop/pll");
    expect(learnParentLabel(resolveLearnParent("pll", null))).toBe("CFOP");
  });

  it("sends Roux and ZZ collections back to their own methods", () => {
    expect(learnParentPath(resolveLearnParent("cmll", null))).toBe("/learn/method/roux/cmll");
    expect(learnParentPath(resolveLearnParent("coll", null))).toBe("/learn/method/zz/ocll");
  });

  it("honours the method that opened a shared collection", () => {
    const parent = resolveLearnParent("pll", "zz/pll");
    expect(learnParentPath(parent)).toBe("/learn/method/zz/pll");
    expect(learnParentLabel(parent)).toBe("ZZ");
    expect(learnParentQueryValue("pll", parent)).toBe("zz/pll");
  });

  it("ignores unknown methods and omits the default from URLs", () => {
    expect(resolveLearnParent("oll", "not-a-method/x")).toEqual({ methodId: "cfop", stageId: "oll" });
    expect(learnParentQueryValue("oll", { methodId: "cfop", stageId: "oll" })).toBeUndefined();
    expect(learnQuery({ stage: undefined, from: undefined })).toBe("");
    expect(learnQuery({ stage: "eo", from: "lbl/oll" })).toBe("?stage=eo&from=lbl%2Foll");
  });
});
