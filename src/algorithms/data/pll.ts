import { Alg } from "cubing/alg";
import type { AlgorithmCase } from "../types";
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
        notation: "x R' U R' D2 R U' R' D2 R2 x'",
        setup: new Alg("x R' U R' D2 R U' R' D2 R2 x'").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Aa",
        },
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
        notation: "x R2 D2 R U R' D2 R U' R x'",
        setup: new Alg("x R2 D2 R U R' D2 R U' R x'").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ab",
        },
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
        notation: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
        setup: new Alg("x' R U' R' D R U R' D' R U R' D R U' R' D' x")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/E",
        },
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
        notation: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
        setup: new Alg("R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/F",
        },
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
        notation: "R2 U R' U R' U' R U' R2 D U' R' U R D'",
        setup: new Alg("R2 U R' U R' U' R U' R2 D U' R' U R D'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ga",
        },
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
        notation: "R' U' R U D' R2 U R' U R U' R U' R2 D",
        setup: new Alg("R' U' R U D' R2 U R' U R U' R U' R2 D")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Gb",
        },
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
        notation: "R2 U' R U' R U R' U R2 D' U R U' R' D",
        setup: new Alg("R2 U' R U' R U R' U R2 D' U R U' R' D")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Gc",
        },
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
        notation: "R U R' U' D R2 U' R U' R' U R' U R2 D'",
        setup: new Alg("R U R' U' D R2 U' R U' R' U R' U R2 D'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Gd",
        },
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
        notation: "M2 U M2 U2 M2 U M2",
        setup: new Alg("M2 U M2 U2 M2 U M2").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/H",
        },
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
        notation: "L' U' L F L' U' L U L F' L2 U L U",
        setup: new Alg("L' U' L F L' U' L U L F' L2 U L U").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ja",
        },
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
        notation: "R U R' F' R U R' U' R' F R2 U' R' U'",
        setup: new Alg("R U R' F' R U R' U' R' F R2 U' R' U'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Jb",
        },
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
        notation: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
        setup: new Alg("R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Na",
        },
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
        notation: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
        setup: new Alg("R' U R U' R' F' U' F R U R' F R' F' R U' R")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Nb",
        },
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
        notation: "R U' R' U' R U R D R' U' R D' R' U2 R' U'",
        setup: new Alg("R U' R' U' R U R D R' U' R D' R' U2 R' U'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ra",
        },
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
        notation: "R2 F R U R U' R' F' R U2 R' U2 R U",
        setup: new Alg("R2 F R U R U' R' F' R U2 R' U2 R U")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Rb",
        },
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
        notation: "R U R' U' R' F R2 U' R' U' R U R' F'",
        setup: new Alg("R U R' U' R' F R2 U' R' U' R U R' F'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/T",
        },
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
        notation: "M2 U M U2 M' U M2",
        setup: new Alg("M2 U M U2 M' U M2").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ua",
        },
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
        notation: "M2 U' M U2 M' U' M2",
        setup: new Alg("M2 U' M U2 M' U' M2").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Ub",
        },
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
        notation: "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2",
        setup: new Alg("R' U R' U' R D' R' D R' U D' R2 U' R2 D R2")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/V",
        },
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
        notation: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
        setup: new Alg("F R U' R' U' R U R' F' R U R' U' R' F R F'")
          .invert()
          .toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Y",
        },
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
        notation: "M' U M2 U M2 U M' U2 M2 U'",
        setup: new Alg("M' U M2 U M2 U M' U2 M2 U'").invert().toString(),
        orientation:
          "Yellow U · white D · green F · red R. Start exactly as shown; terminal AUF included. Rotations x/x′ return to the reference frame.",
        reference: {
          title: "PLL reference cross-check",
          url: "https://speedcubedb.com/a/3x3/PLL/Z",
        },
      },
    ],
  },
];
