import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { createSolveRepository, normalizeSolve } from "../src/data/solves";
import { latestScrambleRequest } from "../src/core/scramble";
it("persists raw precision and exact scramble across repository instances; deletes and clears", async () => {
  const name = crypto.randomUUID();
  const repo = createSolveRepository(name);
  const solve = {
    id: "one",
    duration: 1234.567,
    scramble: "R U2 F'",
    completedAt: 100,
  };
  await repo.put(solve);
  expect(await createSolveRepository(name).list()).toEqual([
    normalizeSolve(solve),
  ]);
  await repo.remove("one");
  expect(await repo.list()).toEqual([]);
  await repo.put(solve);
  await repo.clear();
  expect(await repo.list()).toEqual([]);
  await expect(repo.put({ ...solve, duration: NaN })).rejects.toThrow();
});
it("prevents outdated generation from overwriting the latest scramble", async () => {
  const resolvers: ((value: string) => void)[] = [];
  const values: string[] = [];
  const request = latestScrambleRequest(
    () => new Promise((resolve) => resolvers.push(resolve)),
  );
  const first = request(
    (v) => values.push(v),
    () => {},
  );
  const second = request(
    (v) => values.push(v),
    () => {},
  );
  resolvers[1]("new");
  await second;
  resolvers[0]("old");
  await first;
  expect(values).toEqual(["new"]);
});
