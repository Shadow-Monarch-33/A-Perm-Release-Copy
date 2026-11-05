import type { AlgorithmCase } from "../types";
import { pllCases } from "./pll";
import { ollCases } from "./oll";
export const algorithmCases: AlgorithmCase[] = [...pllCases, ...ollCases];
