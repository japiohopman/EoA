/**
 * Presentation-only construction staging.
 *
 * The simulation owns build time and authoritative progress. This helper turns
 * that normalized progress into visual reveal values for the Canvas renderer.
 */
export function getBuildingConstructionVisual(progress) {
  if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
    throw new RangeError("Building construction progress must be between 0 and 1.");
  }

  const clamp = (value) => Math.max(0, Math.min(1, value));
  return Object.freeze({
    progress,
    foundation: true,
    wallProgress: clamp((progress - 0.04) / 0.66),
    doorwayProgress: clamp((progress - 0.48) / 0.18),
    roofProgress: clamp((progress - 0.70) / 0.30),
    scaffolding: progress < 0.96
  });
}
