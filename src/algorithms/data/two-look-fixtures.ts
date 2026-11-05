// Independent stage geometry, UFR/UBR/UBL/UFL corners and UF/UR/UB/UL edges.
// EO: J Perm 2-look OLL diagrams; CP/EP: existing independent PLL fixtures.
export const edgeOrientationFixtures = {
    "oll-2": [1, 1, 1, 1],
    "oll-45": [1, 0, 1, 0],
    "oll-44": [0, 0, 1, 1],
};
export const cornerPermutationFixtures = {
    "pll-t": [1, 0, 2, 3],
    "pll-y": [2, 1, 0, 3],
};
export const edgePermutationFixtures = {
    "pll-ua": [1, 3, 2, 0],
    "pll-ub": [3, 0, 2, 1],
    "pll-h": [2, 3, 0, 1],
    "pll-z": [3, 2, 1, 0],
};
