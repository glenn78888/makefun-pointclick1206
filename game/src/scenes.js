// Scene definitions: painted backgrounds, walkable deck polygons, depth scaling, and NPC placement.

export const SCENES = {
  pier: {
    id: 'pier',
    name: 'The Sunken Campanile Pier',
    subtitle: 'Oakhaven Harbor · Amber Twilight',
    backgroundKey: 'bgPier',
    ambientType: 'harbor',
    walkBox: { minX: 195, maxX: 1005, minY: 530, maxY: 594 },
    depthScale: { minY: 530, maxY: 594, minScale: 0.74, maxScale: 0.84 },
    defaultSpawn: { x: 345, y: 574, facing: 1 },
    npcs: [
      {
        id: 'bram',
        name: 'Ferryman Bram',
        spriteKey: 'charBram',
        x: 782,
        y: 564,
        scale: 0.79,
        facing: -1,
        hotspotId: 'bram_npc',
      },
    ],
  },
  belfry: {
    id: 'belfry',
    name: 'The Clockwork Belfry Loft',
    subtitle: 'Watchtower Crown · Bronze & Oak',
    backgroundKey: 'bgBelfry',
    ambientType: 'belfry',
    walkBox: { minX: 190, maxX: 945, minY: 530, maxY: 616 },
    depthScale: { minY: 530, maxY: 616, minScale: 0.74, maxScale: 0.86 },
    defaultSpawn: { x: 600, y: 592, facing: -1 },
    npcs: [
      {
        id: 'sera',
        name: 'Bell-Mender Sera',
        spriteKey: 'charSera',
        x: 778,
        y: 572,
        scale: 0.80,
        facing: -1,
        hotspotId: 'sera_npc',
      },
    ],
  },
  charthouse: {
    id: 'charthouse',
    name: 'The Flooded Chart-House',
    subtitle: 'Cartographer Archive · Moonlit Water',
    backgroundKey: 'bgCharthouse',
    ambientType: 'archive',
    walkBox: { minX: 120, maxX: 1095, minY: 562, maxY: 604 },
    depthScale: { minY: 562, maxY: 604, minScale: 0.77, maxScale: 0.85 },
    defaultSpawn: { x: 985, y: 584, facing: -1 },
    npcs: [],
  },
};

/** Retrieves a scene descriptor by id. */
export function getScene(sceneId) {
  return SCENES[sceneId] ?? SCENES.pier;
}

/** Clamps a desired destination coordinate inside the active scene's walkable deck bounds. */
export function clampToWalkZone(sceneId, x, y) {
  const { walkBox } = getScene(sceneId);
  return {
    x: Math.max(walkBox.minX, Math.min(walkBox.maxX, x)),
    y: Math.max(walkBox.minY, Math.min(walkBox.maxY, y)),
  };
}

/** Computes perspective character scale from feet y-coordinate in the active scene. */
export function scaleAtDepth(sceneId, y) {
  const { depthScale } = getScene(sceneId);
  const span = Math.max(1, depthScale.maxY - depthScale.minY);
  const t = Math.max(0, Math.min(1, (y - depthScale.minY) / span));
  return depthScale.minScale + (depthScale.maxScale - depthScale.minScale) * t;
}
