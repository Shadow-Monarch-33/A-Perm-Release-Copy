export const referenceColors: Record<string, string> = {
  U: "#ffff00",
  D: "#ffffff",
  F: "#2b9d75",
  R: "#db5d54",
  B: "#4c83c3",
  L: "#eea550",
};
type StickerMaterial = {
  color?: { getHex: () => number; setHex: (hex: number) => void };
  clone: () => StickerMaterial;
  dispose: () => void;
};
// The SDK has no player palette option. Clone its materials so this view never mutates shared SDK colors.
export function cfopPalette(puzzle: {
  traverse: (callback: (node: unknown) => void) => void;
}) {
  const replacements = new Map<StickerMaterial, StickerMaterial>();
  const changed = new Set<StickerMaterial>();
  function recolor(material: StickerMaterial) {
    if (changed.has(material)) return material;
    const color = material.color?.getHex();
    if (color !== 0xffffff && color !== 0xffff00) return material;
    let replacement = replacements.get(material);
    if (!replacement) {
      replacement = material.clone();
      replacement.color!.setHex(color === 0xffffff ? 0xffff00 : 0xffffff);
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
