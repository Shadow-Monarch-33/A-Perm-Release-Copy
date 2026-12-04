export const referenceColors: Record<string, string> = {
  U: "#ffff00",
  D: "#ffffff",
  F: "#2b9d75",
  R: "#db5d54",
  B: "#4c83c3",
  L: "#eea550",
};
type StickerMaterial = {
  color?: {
    getHex: () => number;
    setHex: (hex: number) => void;
    r?: number;
    g?: number;
    b?: number;
  };
  clone: () => StickerMaterial;
  dispose: () => void;
};
// The SDK has no player palette option. Clone its materials so this view never mutates shared SDK colors.
export function cfopPalette(
  puzzle: {
    traverse: (callback: (node: unknown) => void) => void;
  },
  opts?: { maskBlack?: boolean },
) {
  const replacements = new Map<StickerMaterial, StickerMaterial>();
  const changed = new Set<StickerMaterial>();
  function recolor(material: StickerMaterial) {
    if (changed.has(material)) return material;
    const color = material.color?.getHex();
    let targetHex: number | undefined;
    if (color === 0xffffff) targetHex = 0xffff00;
    else if (color === 0xffff00) targetHex = 0xffffff;
    else if (opts?.maskBlack && material.color) {
      const { r, g, b } = material.color;
      // TwistyPlayer "ignored" stickering renders neutral grays (~0xaaaaaa / ~0xe7e7e7).
      // Recolor neutral non-black grays to warm neutral (#4b4f47) without touching cubie body plastic.
      if (
        typeof r === "number" &&
        typeof g === "number" &&
        typeof b === "number" &&
        Math.abs(r - g) < 0.015 &&
        Math.abs(g - b) < 0.015 &&
        r > 0.14 &&
        r < 0.96
      ) {
        targetHex = 0x4b4f47;
      }
    }
    if (targetHex === undefined) return material;
    let replacement = replacements.get(material);
    if (!replacement) {
      replacement = material.clone();
      replacement.color!.setHex(targetHex);
      replacements.set(material, replacement);
      changed.add(replacement);
    }
    return replacement;
  }
  const update = () =>
    puzzle.traverse((node) => {
      const mesh = node as { material?: StickerMaterial | StickerMaterial[] };
      if (mesh.material)
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(recolor)
          : recolor(mesh.material);
    });
  update();
  return {
    update,
    dispose: () => {
      for (const material of changed) material.dispose();
    },
  };
}
