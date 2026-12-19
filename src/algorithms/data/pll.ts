import { Alg } from "cubing/alg";
import type { AlgorithmCase } from "../types";
// First moves from https://jperm.net/algs/pll with AUF and closing
// rotations to solve the existing yellow-up, green-front diagrams exactly.
function solution(notation: string) {
  return {
    notation,
    setup: new Alg(notation).invert().toString(),
    orientation:
      "Yellow U · white D · green F · red R. Start exactly as shown. Alignment turns and closing rotations are included.",
    reference: { title: "J Perm · PLL", url: "https://jperm.net/algs/pll" },
  };
}

export const pllCases: AlgorithmCase[] = [
  {
    id: "pll-aa",
    name: "Aa",
    familyId: "pll",
    subgroup: "Corners only",
    classification: "Three-corner cycle",
    corners: [2, 0, 1, 3],
    edges: [0, 1, 2, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Aa",
        url: "https://speedcubedb.com/a/3x3/PLL/Aa",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-aa-primary",
        ...solution("U' x L2 D2 L' U' L D2 L' U L' x' U"),
      },
    ],
  },
  {
    id: "pll-ab",
    name: "Ab",
    familyId: "pll",
    subgroup: "Corners only",
    classification: "Three-corner cycle",
    corners: [1, 2, 0, 3],
    edges: [0, 1, 2, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ab",
        url: "https://speedcubedb.com/a/3x3/PLL/Ab",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ab-primary",
        ...solution("U2 x' L2 D2 L U L' D2 L U' L x U2"),
      },
    ],
  },
  {
    id: "pll-e",
    name: "E",
    familyId: "pll",
    subgroup: "Corners only",
    classification: "Two corner swaps",
    corners: [1, 0, 3, 2],
    edges: [0, 1, 2, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 E",
        url: "https://speedcubedb.com/a/3x3/PLL/E",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-e-primary",
        ...solution("x' L' U L D' L' U' L D L' U' L D' L' U L D x"),
      },
    ],
  },
  {
    id: "pll-f",
    name: "F",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [1, 0, 2, 3],
    edges: [2, 1, 0, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 F",
        url: "https://speedcubedb.com/a/3x3/PLL/F",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-f-primary",
        ...solution("R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"),
      },
    ],
  },
  {
    id: "pll-ga",
    name: "Ga",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Coupled corner and edge cycles",
    corners: [1, 0, 2, 3],
    edges: [1, 3, 0, 2],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ga",
        url: "https://speedcubedb.com/a/3x3/PLL/Ga",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ga-primary",
        ...solution("R2 U R' U R' U' R U' R2 U' D R' U R D'"),
      },
    ],
  },
  {
    id: "pll-gb",
    name: "Gb",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Coupled corner and edge cycles",
    corners: [1, 0, 2, 3],
    edges: [2, 0, 3, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Gb",
        url: "https://speedcubedb.com/a/3x3/PLL/Gb",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-gb-primary",
        ...solution("R' U' R U D' R2 U R' U R U' R U' R2 D"),
      },
    ],
  },
  {
    id: "pll-gc",
    name: "Gc",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Coupled corner and edge cycles",
    corners: [1, 0, 2, 3],
    edges: [2, 3, 1, 0],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Gc",
        url: "https://speedcubedb.com/a/3x3/PLL/Gc",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-gc-primary",
        ...solution("R2 U' R U' R U R' U R2 U D' R U' R' D"),
      },
    ],
  },
  {
    id: "pll-gd",
    name: "Gd",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Coupled corner and edge cycles",
    corners: [1, 0, 2, 3],
    edges: [3, 2, 0, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Gd",
        url: "https://speedcubedb.com/a/3x3/PLL/Gd",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-gd-primary",
        ...solution("R U R' U' D R2 U' R U' R' U R' U R2 D'"),
      },
    ],
  },
  {
    id: "pll-h",
    name: "H",
    familyId: "pll",
    subgroup: "Edges only",
    classification: "Opposite edge pairs",
    corners: [0, 1, 2, 3],
    edges: [2, 3, 0, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 H",
        url: "https://speedcubedb.com/a/3x3/PLL/H",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-h-primary",
        ...solution("M2 U M2 U2 M2 U M2"),
      },
    ],
  },
  {
    id: "pll-ja",
    name: "Ja",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [0, 1, 3, 2],
    edges: [3, 1, 2, 0],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ja",
        url: "https://speedcubedb.com/a/3x3/PLL/Ja",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ja-primary",
        ...solution("U2 x R2 F R F' R U2 r' U r U2 x' U2"),
      },
    ],
  },
  {
    id: "pll-jb",
    name: "Jb",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [1, 0, 2, 3],
    edges: [1, 0, 2, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Jb",
        url: "https://speedcubedb.com/a/3x3/PLL/Jb",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-jb-primary",
        ...solution("R U R' F' R U R' U' R' F R2 U' R' U'"),
      },
    ],
  },
  {
    id: "pll-na",
    name: "Na",
    familyId: "pll",
    subgroup: "Diagonal corner swap",
    classification: "Corner and edge swaps",
    corners: [0, 3, 2, 1],
    edges: [0, 3, 2, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Na",
        url: "https://speedcubedb.com/a/3x3/PLL/Na",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-na-primary",
        ...solution("R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"),
      },
    ],
  },
  {
    id: "pll-nb",
    name: "Nb",
    familyId: "pll",
    subgroup: "Diagonal corner swap",
    classification: "Corner and edge swaps",
    corners: [2, 1, 0, 3],
    edges: [0, 3, 2, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Nb",
        url: "https://speedcubedb.com/a/3x3/PLL/Nb",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-nb-primary",
        ...solution("R' U R U' R' F' U' F R U R' F R' F' R U' R"),
      },
    ],
  },
  {
    id: "pll-ra",
    name: "Ra",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [1, 0, 2, 3],
    edges: [0, 1, 3, 2],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ra",
        url: "https://speedcubedb.com/a/3x3/PLL/Ra",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ra-primary",
        ...solution("R U' R' U' R U R D R' U' R D' R' U2 R' U'"),
      },
    ],
  },
  {
    id: "pll-rb",
    name: "Rb",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [1, 0, 2, 3],
    edges: [3, 1, 2, 0],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Rb",
        url: "https://speedcubedb.com/a/3x3/PLL/Rb",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-rb-primary",
        ...solution("R2 F R U R U' R' F' R U2 R' U2 R U"),
      },
    ],
  },
  {
    id: "pll-t",
    name: "T",
    familyId: "pll",
    subgroup: "Adjacent corner swap",
    classification: "Corner and edge swaps",
    corners: [1, 0, 2, 3],
    edges: [0, 3, 2, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 T",
        url: "https://speedcubedb.com/a/3x3/PLL/T",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-t-primary",
        ...solution("R U R' U' R' F R2 U' R' U' R U R' F'"),
      },
    ],
  },
  {
    id: "pll-ua",
    name: "Ua",
    familyId: "pll",
    subgroup: "Edges only",
    classification: "Three-edge cycle",
    corners: [0, 1, 2, 3],
    edges: [1, 3, 2, 0],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ua",
        url: "https://speedcubedb.com/a/3x3/PLL/Ua",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ua-primary",
        ...solution("M2 U M U2 M' U M2"),
      },
    ],
  },
  {
    id: "pll-ub",
    name: "Ub",
    familyId: "pll",
    subgroup: "Edges only",
    classification: "Three-edge cycle",
    corners: [0, 1, 2, 3],
    edges: [3, 0, 2, 1],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Ub",
        url: "https://speedcubedb.com/a/3x3/PLL/Ub",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-ub-primary",
        ...solution("M2 U' M U2 M' U' M2"),
      },
    ],
  },
  {
    id: "pll-v",
    name: "V",
    familyId: "pll",
    subgroup: "Diagonal corner swap",
    classification: "Corner and edge swaps",
    corners: [2, 1, 0, 3],
    edges: [0, 2, 1, 3],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 V",
        url: "https://speedcubedb.com/a/3x3/PLL/V",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-v-primary",
        ...solution("R' U R' U' y R' F' R2 U' R' U R' F R F y'"),
      },
    ],
  },
  {
    id: "pll-y",
    name: "Y",
    familyId: "pll",
    subgroup: "Diagonal corner swap",
    classification: "Corner and edge swaps",
    corners: [2, 1, 0, 3],
    edges: [0, 1, 3, 2],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Y",
        url: "https://speedcubedb.com/a/3x3/PLL/Y",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-y-primary",
        ...solution("F R U' R' U' R U R' F' R U R' U' R' F R F'"),
      },
    ],
  },
  {
    id: "pll-z",
    name: "Z",
    familyId: "pll",
    subgroup: "Edges only",
    classification: "Adjacent edge pairs",
    corners: [0, 1, 2, 3],
    edges: [3, 2, 1, 0],
    contentVersion: 1,
    verification: "permutation-checked",
    references: [
      {
        title: "SpeedCubeDB \u00b7 Z",
        url: "https://speedcubedb.com/a/3x3/PLL/Z",
      },
      { title: "J Perm \u00b7 PLL", url: "https://jperm.net/algs/pll" },
    ],
    variants: [
      {
        id: "pll-z-primary",
        ...solution("M' U M2 U M2 U M' U2 M2 U'"),
      },
    ],
  },
];
