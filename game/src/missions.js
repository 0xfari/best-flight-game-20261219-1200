// missions.js — a courier's working day on the Ember Coast. Five sorties with
// different goals: thread the sky rings, drop the mail, skim the lighthouse,
// haul medicine over Ember Peak, then bring her home and land.

export const MISSIONS = [
  {
    id: "rings",
    title: "SORTIE 1 · THE MORNING RINGS",
    brief: "Thread all 5 sky rings over the bay. Clean centre hits pay bonus.",
    kind: "rings",
    timeLimit: 240,
    reward: 400,
    rings: [
      { x: 0, y: 150, z: 900, r: 46 },
      { x: -420, y: 210, z: 1500, r: 44 },
      { x: -880, y: 260, z: 2050, r: 42 },
      { x: -420, y: 320, z: 2700, r: 42 },
      { x: 260, y: 300, z: 3200, r: 48 },
    ],
  },
  {
    id: "maildrop",
    title: "SORTIE 2 · MAIL FOR THE HARBOUR",
    brief: "Fly low over the harbour target and press X to drop the mail sack.",
    kind: "drop",
    timeLimit: 240,
    reward: 450,
    target: { x: 760, z: 760, r: 130 },
  },
  {
    id: "lighthouse",
    title: "SORTIE 3 · LIGHTHOUSE SKIM",
    brief: "Pass within 120 m of the lighthouse lamp, below 190 m. Mind the rocks.",
    kind: "skim",
    timeLimit: 240,
    reward: 500,
    target: { x: -980, y: 120, z: 1650, r: 120 },
  },
  {
    id: "peak",
    title: "SORTIE 4 · MEDICINE OVER EMBER PEAK",
    brief: "Thread 3 high rings over the snow peak. Thin air, hungry engine.",
    kind: "rings",
    timeLimit: 300,
    reward: 650,
    rings: [
      { x: -1300, y: 430, z: 2350, r: 50 },
      { x: -1900, y: 520, z: 2750, r: 48 },
      { x: -2500, y: 460, z: 3200, r: 52 },
    ],
  },
  {
    id: "landing",
    title: "SORTIE 5 · BRING HER HOME",
    brief: "Land on runway 36: gear down (G), gentle sink, under 55 m/s. Full stop wins.",
    kind: "land",
    timeLimit: 300,
    reward: 700,
  },
];

export function missionTarget(mission, progress) {
  if (!mission) return null;
  if (mission.kind === "rings") return mission.rings[progress] || null;
  if (mission.kind === "drop" || mission.kind === "skim") return mission.target;
  return { x: 0, y: 60, z: -200 }; // runway threshold
}
