// terrain.js — the Ember Coast: an analytic heightfield of islands, a harbour
// town, a lighthouse point and the Kitepost airfield plateau. Deterministic,
// so every pilot flies the same coast and the minimap matches the ground.

export const SEA_LEVEL = 0;
export const AIRFIELD = { x: 0, z: 0, height: 14, runwayHalfWidth: 20, runwayHalfLength: 430 };
export const TOWN = { x: 620, z: 980 };
export const LIGHTHOUSE = { x: -980, z: 1650 };
export const HARBOUR = { x: 760, z: 760 };

const ISLANDS = [
  // x, z, radius, peak height — the archipelago the courier route threads
  [0, 0, 1500, 120],        // home island (airfield + town)
  [-1900, 2600, 1250, 340], // Ember Peak, snow-capped
  [2100, 3100, 1100, 260],
  [-2600, -900, 1000, 210],
  [2400, -1500, 1300, 180],
  [200, 4600, 1500, 300],
  [-4200, 1400, 900, 150],
  [4300, 900, 950, 170],
  [-900, -3400, 1200, 230],
  [1500, -3900, 900, 140],
];

function ridgeNoise(x, z) {
  // Layered ridged sines: cheap mountain detail with sharp crests.
  const a = Math.sin(x * 0.0016 + Math.sin(z * 0.0011) * 2.1);
  const b = Math.sin(z * 0.0021 + Math.sin(x * 0.0013) * 1.7);
  const c = Math.sin((x + z) * 0.0042) * 0.5 + Math.sin((x - z) * 0.0061) * 0.5;
  return (1 - Math.abs(a)) * 0.55 + (1 - Math.abs(b)) * 0.35 + (1 - Math.abs(c)) * 0.28;
}

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  let height = -26; // open sea floor
  for (const [ix, iz, radius, peak] of ISLANDS) {
    const dx = x - ix, dz = z - iz;
    const d2 = (dx * dx + dz * dz) / (radius * radius);
    if (d2 > 2.6) continue;
    const falloff = Math.exp(-d2 * 1.55);
    const detail = 0.55 + ridgeNoise(x, z) * 0.75;
    height = Math.max(height, -18 + peak * falloff * detail);
  }
  // Flatten the airfield plateau so the runway sits on honest ground.
  const ax = Math.abs(x - AIRFIELD.x), az = Math.abs(z - AIRFIELD.z);
  const plateau = smoothstep(340, 150, ax) * smoothstep(760, 520, az);
  height = height * (1 - plateau) + AIRFIELD.height * plateau;
  // Flatten the town bench above the harbour.
  const td = Math.hypot(x - TOWN.x, z - TOWN.z);
  const bench = smoothstep(420, 200, td);
  height = height * (1 - bench * 0.85) + 30 * bench * 0.85;
  return height;
}

export function isWater(x, z) {
  return terrainHeight(x, z) < SEA_LEVEL + 0.4;
}

// Colour ramp by altitude and slope, lit by the sun direction. Returns [r,g,b].
export function terrainColour(height, slope, sunAmount) {
  let r, g, b;
  if (height < 1.2) { r = 32; g = 104; b = 138; }            // shallow sea bed tint
  else if (height < 5) { r = 222; g = 196; b = 140; }       // sand
  else if (height < 42) { r = 86; g = 152; b = 74; }        // meadow
  else if (height < 95) { r = 52; g = 116; b = 62; }        // forest green
  else if (height < 165) { r = 112; g = 104; b = 88; }      // rock
  else if (height < 235) { r = 140; g = 132; b = 124; }     // high rock
  else { r = 214; g = 228; b = 240; }                       // snow
  const shade = 0.62 + sunAmount * 0.55 - Math.min(0.34, slope * 0.5);
  return [Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade)];
}

// Deterministic hash so trees, houses and boats sit in the same place forever.
export function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export const TURBINES = [
  [-520, 2100], [-300, 2350], [-90, 2520], [140, 2600], [370, 2550],
];
export const BOATS = [
  [900, 520, 0.7], [-700, 1150, 2.4], [1350, 1750, 1.2], [-1450, 300, 5.1], [420, -1250, 3.3],
];
