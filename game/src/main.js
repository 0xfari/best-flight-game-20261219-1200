// main.js — Kitepost: Courier of the Ember Coast. You fly the mail plane
// Skimmer (KP-07) through a working day of five sorties: sky rings over the
// bay, a harbour mail drop, a lighthouse skim, medicine over the snow peak,
// and the landing that brings her home. Keyboard + mouse, fuel and hull
// always ticking, dawn sliding into dusk as the day wears on.

import { Input } from "./input.js";
import { newPlane, stepPlane } from "./physics.js";
import { Renderer, skyPalette } from "./render.js";
import { drawSkimmerChase, drawCockpit } from "./aircraft.js";
import { drawHud, drawTargetMarker } from "./hud.js";
import { MISSIONS, missionTarget } from "./missions.js";
import { FlightAudio } from "./audio.js";
import { terrainHeight } from "./terrain.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const input = new Input(canvas);
const renderer = new Renderer(ctx);
const audio = new FlightAudio();

const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const game = {
  state: "title", // title | flying | paused | crashed | daydone
  plane: newPlane(),
  missionIndex: 0,
  progress: 0,
  score: 0,
  timeLeft: MISSIONS[0].timeLimit,
  dayPhase: 0.16, // morning light at the start of the working day
  cameraMode: "chase",
  message: null,
  weather: { time: 0, gust: 0.25 },
  cargo: null, // falling mail sack {x,y,z,vy}
  demoAngle: 0,
  best: Number(localStorage.getItem("kitepost-best") || 0),
};

function say(text, sub = "", seconds = 2.6) {
  game.message = { text, sub, until: performance.now() + seconds * 1000 };
  statusEl.textContent = sub ? `${text}. ${sub}` : text;
}

function startDay() {
  game.plane = newPlane();
  game.missionIndex = 0;
  game.progress = 0;
  game.score = 0;
  game.dayPhase = 0.16;
  game.cargo = null;
  game.state = "flying";
  game.timeLeft = MISSIONS[0].timeLimit;
  say("SORTIE 1 · THE MORNING RINGS", "Thread the 5 sky rings — follow the ◆ marker", 3.4);
}

function advanceMission(bonusText) {
  const mission = MISSIONS[game.missionIndex];
  const timeBonus = Math.max(0, Math.round(game.timeLeft)) * 2;
  game.score += mission.reward + timeBonus;
  audio.fanfare();
  game.missionIndex++;
  game.progress = 0;
  game.plane.fuel = Math.min(100, game.plane.fuel + 34); // ground crew tops her up
  game.plane.hull = Math.min(100, game.plane.hull + 22);
  game.dayPhase = Math.min(0.94, game.dayPhase + 0.17);
  if (game.missionIndex >= MISSIONS.length) {
    game.state = "daydone";
    if (game.score > game.best) {
      game.best = game.score;
      localStorage.setItem("kitepost-best", String(game.best));
    }
    say("DAY COMPLETE — EVERY LETTER HOME", `Score ${game.score} · Best ${game.best}`, 6);
    return;
  }
  const next = MISSIONS[game.missionIndex];
  game.timeLeft = next.timeLimit;
  if (next.kind === "drop") game.plane.cargoDropped = false;
  say(`${bonusText} +${mission.reward + timeBonus}`, next.title + " — " + next.brief, 4.2);
}

function checkMission(dt) {
  const mission = MISSIONS[game.missionIndex];
  if (!mission || game.state !== "flying") return;
  const plane = game.plane;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.score = Math.max(0, game.score - 150);
    say("OUT OF TIME — THE POST WAITS FOR NO ONE", "−150 · the sortie clock resets", 3);
    game.timeLeft = mission.timeLimit;
    audio.warning();
  }
  if (mission.kind === "rings") {
    const ring = mission.rings[game.progress];
    if (ring) {
      const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (dist < ring.r) {
        const centred = dist < ring.r * 0.38;
        game.score += centred ? 160 : 90;
        audio.ringChime(centred);
        game.progress++;
        if (game.progress >= mission.rings.length) advanceMission("ALL RINGS THREADED");
        else say(centred ? "CENTRE HIT +160" : "RING THREADED +90", `${game.progress}/${mission.rings.length} rings`, 1.8);
      }
    }
  } else if (mission.kind === "drop") {
    if (input.hit("x") && !plane.cargoDropped) {
      plane.cargoDropped = true;
      game.cargo = { x: plane.x, y: plane.y - 3, z: plane.z, vy: 0 };
      say("MAIL AWAY!", "Watch it fall to the harbour target", 1.8);
    }
    if (game.cargo) {
      game.cargo.vy -= 22 * dt;
      game.cargo.y += game.cargo.vy * dt;
      game.cargo.x += Math.sin(plane.heading) * plane.speed * 0.32 * dt;
      game.cargo.z += Math.cos(plane.heading) * plane.speed * 0.32 * dt;
      if (game.cargo.y <= Math.max(2, terrainHeight(game.cargo.x, game.cargo.z))) {
        const off = Math.hypot(game.cargo.x - mission.target.x, game.cargo.z - mission.target.z);
        game.cargo = null;
        if (off < mission.target.r) {
          game.score += Math.round(220 * (1 - off / mission.target.r));
          advanceMission(off < 40 ? "BULLSEYE DELIVERY" : "MAIL DELIVERED");
        } else {
          plane.cargoDropped = false; // the harbour boat fishes it out, try again
          say("SPLASHED WIDE OF THE TARGET", "A fresh sack is slung — drop lower and slower", 3);
          audio.thud();
        }
      }
    }
  } else if (mission.kind === "skim") {
    const t = mission.target;
    const dist = Math.hypot(plane.x - t.x, plane.z - t.z);
    if (dist < t.r && plane.y < 195 && plane.y > 55) {
      game.score += 180;
      advanceMission("LAMP SKIMMED — THE KEEPER WAVES");
    }
  } else if (mission.kind === "land") {
    if (plane.landed && plane.onGround && plane.speed < 3) {
      advanceMission("TOUCHDOWN — SHE'S HOME");
    } else if (plane.landed && plane.onGround) {
      say("TOUCHDOWN!", "Brake with SPACE to a full stop", 1.6);
    }
  }
  if (plane.crashed) {
    game.state = "crashed";
    audio.thud();
    say("THE SKIMMER IS DOWN", "Press ENTER to start the day again", 6);
  }
}

// Deterministic screenshot states: the game posed at its best moments, still
// rendered live by the same code the player flies.
function poseForShot() {
  const plane = game.plane;
  game.state = "flying";
  if (shotMode === "cover") {
    Object.assign(plane, { x: -30, y: 158, z: 350, heading: 0.055, pitch: 0.04, roll: -0.3, speed: 74, throttle: 0.78, fuel: 86, hull: 96, gearDown: false, verticalSpeed: 3.1 });
    game.missionIndex = 0; game.progress = 0; game.score = 1240; game.dayPhase = 0.3; game.cameraMode = "chase";
  } else if (shotMode === "cockpit") {
    Object.assign(plane, { x: 26, y: 118, z: -980, heading: -0.03, pitch: -0.045, roll: 0.1, speed: 49, throttle: 0.42, fuel: 38, hull: 88, gearDown: true, flaps: true, verticalSpeed: -2.4 });
    game.missionIndex = 4; game.progress = 0; game.score = 2980; game.dayPhase = 0.86; game.cameraMode = "cockpit";
  } else if (shotMode === "peak") {
    Object.assign(plane, { x: -1420, y: 438, z: 2220, heading: -0.66, pitch: 0.07, roll: 0.4, speed: 82, throttle: 0.92, fuel: 57, hull: 91, gearDown: false, verticalSpeed: 5.6 });
    game.missionIndex = 3; game.progress = 1; game.score = 2310; game.dayPhase = 0.55; game.cameraMode = "chase";
  } else if (shotMode === "title") {
    game.state = "title";
    Object.assign(plane, { x: -520, y: 235, z: -650, heading: 0.38, pitch: 0.02, roll: -0.32, speed: 66, throttle: 0.7, gearDown: false, verticalSpeed: 1.8 });
    game.dayPhase = 0.22;
  }
  game.timeLeft = MISSIONS[game.missionIndex].timeLimit - 42;
}
if (shotMode) poseForShot();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener("resize", resize);
resize();

function drawTitle(w, h) {
  ctx.fillStyle = "rgba(6,14,24,0.34)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = `900 ${Math.min(84, w * 0.085)}px Georgia, serif`;
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillText("K I T E P O S T", w / 2, h * 0.24);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#f6e7c8";
  ctx.font = `italic 600 ${Math.min(27, w * 0.028)}px Georgia, serif`;
  ctx.fillText("Courier of the Ember Coast — five sorties, one mail plane, dawn to dusk", w / 2, h * 0.24 + 44);
  const panelW = Math.min(680, w * 0.86), panelX = (w - panelW) / 2, panelY = h * 0.42;
  ctx.fillStyle = "rgba(8,18,30,0.66)";
  ctx.strokeStyle = "rgba(255,209,102,0.55)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(panelX, panelY, panelW, 252, 16); ctx.fill(); ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#eaf3fa";
  ctx.font = "600 16.5px system-ui, sans-serif";
  const lines = [
    "🛩  W/S or ↑/↓ pitch      A/D or ←/→ bank      mouse steers too",
    "⚙  SHIFT/CTRL throttle    SPACE brake    Q/E rudder    wheel trims power",
    "🛬  G gear    V flaps    X drop mail    C camera    L lights    M mute",
    "◆  Thread the rings, drop the mail, skim the lighthouse,",
    "     haul medicine over Ember Peak — then land her home.",
    "⛽  Fuel and hull are real. Stall her and she drops a wing.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, panelX + 34, panelY + 44 + i * 33));
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 320);
  ctx.textAlign = "center";
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.fillText("PRESS ENTER — OR CLICK — TO FLY THE MORNING POST", w / 2, panelY + 300);
  if (game.best > 0) {
    ctx.fillStyle = "#9fd8ff"; ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillText(`Best day so far: ★ ${game.best}`, w / 2, panelY + 334);
  }
}

function drawEndCard(w, h, title, lines) {
  ctx.fillStyle = "rgba(6,14,24,0.45)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = `900 ${Math.min(56, w * 0.06)}px Georgia, serif`;
  ctx.fillText(title, w / 2, h * 0.34);
  ctx.fillStyle = "#f6e7c8";
  ctx.font = "600 20px system-ui, sans-serif";
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.34 + 52 + i * 34));
}

let lastTime = performance.now();
let trailTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const w = canvas.width, h = canvas.height;
  const plane = game.plane;
  game.weather.time += dt;
  game.weather.gust = 0.22 + 0.2 * Math.sin(game.weather.time * 0.23);

  if (input.hit("m")) { audio.ensure(); say(audio.toggleMute() ? "SOUND OFF" : "SOUND ON", "", 1.2); }
  if (input.hit("c") && game.state === "flying") {
    game.cameraMode = game.cameraMode === "chase" ? "cockpit" : game.cameraMode === "cockpit" ? "tower" : "chase";
    say(`CAMERA · ${game.cameraMode.toUpperCase()}`, "", 1.1);
  }
  if (input.hit("p") && (game.state === "flying" || game.state === "paused")) {
    game.state = game.state === "flying" ? "paused" : "flying";
  }

  if (game.state === "title" && shotMode) {
    plane.propAngle += dt * 34;
  } else if (game.state === "title") {
    // Demo flight: the Skimmer circles the bay behind the title.
    game.demoAngle += dt * 0.07;
    plane.x = Math.sin(game.demoAngle) * 1500 - 200;
    plane.z = Math.cos(game.demoAngle) * 1500 + 900;
    plane.y = 280 + Math.sin(game.weather.time * 0.4) * 36;
    plane.heading = game.demoAngle + Math.PI / 2 + Math.PI;
    plane.roll = -0.38;
    plane.pitch = 0.02;
    plane.propAngle += dt * 34;
    if (!shotMode && (input.hit("enter") || input.hit("mouse"))) { audio.ensure(); startDay(); }
  } else if (game.state === "flying") {
    audio.ensure();
    if (!shotMode) {
      stepPlane(plane, input, dt, game.weather);
      checkMission(dt);
      game.dayPhase = Math.min(0.97, game.dayPhase + dt * 0.00042);
    } else {
      plane.propAngle += dt * 40;
    }
    audio.update(plane);
    trailTimer -= dt;
    if (trailTimer <= 0 && plane.speed > 52 && !plane.onGround) {
      renderer.spawnTrail(plane);
      trailTimer = 0.045;
    }
  } else if (game.state === "crashed" || game.state === "daydone") {
    if (!shotMode && (input.hit("enter") || input.hit("mouse"))) startDay();
  }

  const palette = skyPalette(game.dayPhase);
  const cam = renderer.cameraFor(plane, game.state === "title" ? "chase" : game.cameraMode);
  renderer.drawSky(w, h, cam, palette, game.weather.time);
  renderer.drawTerrain(w, h, cam, palette);
  renderer.drawRunway(w, h, cam, palette, game.weather.time);
  renderer.drawObjects(w, h, cam, palette, game.weather.time, plane);
  renderer.drawPlaneShadow(w, h, cam, plane);

  // Mission rings + drop target ring on the water
  const mission = MISSIONS[game.missionIndex];
  if (mission && game.state !== "title") {
    if (mission.kind === "rings") {
      mission.rings.forEach((ring, i) => {
        renderer.drawRing(w, h, cam, ring, i < game.progress ? "done" : i === game.progress ? "next" : "later", game.weather.time);
      });
    } else if (mission.kind === "drop") {
      renderer.drawRing(w, h, cam, { x: mission.target.x, y: 26, z: mission.target.z, r: mission.target.r * 0.62 }, "next", game.weather.time);
    }
  }
  // Falling mail sack
  if (game.cargo) {
    const p = renderer.project(cam, w, h, game.cargo.x, game.cargo.y, game.cargo.z);
    if (p) {
      ctx.fillStyle = "#7a5a34";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(3, 7 * p.scale), Math.max(2.4, 5.5 * p.scale), 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4 * p.scale);
      ctx.quadraticCurveTo(p.x - 12 * p.scale, p.y - 22 * p.scale, p.x - 16 * p.scale, p.y - 16 * p.scale);
      ctx.moveTo(p.x, p.y - 4 * p.scale);
      ctx.quadraticCurveTo(p.x + 12 * p.scale, p.y - 22 * p.scale, p.x + 16 * p.scale, p.y - 16 * p.scale);
      ctx.stroke();
    }
  }

  renderer.drawClouds(w, h, cam, palette, game.weather.time);
  renderer.drawParticles(w, h, cam, dt);

  // The aircraft herself
  if (game.cameraMode === "cockpit" && game.state !== "title") {
    drawCockpit(ctx, w, h, plane, game.weather.time);
  } else if (game.cameraMode === "tower" && game.state === "flying") {
    const p = renderer.project(cam, w, h, plane.x, plane.y, plane.z);
    if (p) drawSkimmerChase(ctx, p.x, p.y, Math.max(0.12, p.scale * 0.9), plane, game.weather.time);
  } else {
    const bob = Math.sin(game.weather.time * 1.9) * h * 0.004;
    if (game.state === "title") drawSkimmerChase(ctx, w / 2, h * 0.875 + bob, h / 640, plane, game.weather.time);
    else drawSkimmerChase(ctx, w / 2, h * 0.585 + bob, h / 780, plane, game.weather.time);
  }

  if (game.state === "title") {
    drawTitle(w, h);
  } else {
    const target = missionTarget(mission, game.progress);
    drawHud(ctx, w, h, {
      plane, mission, progress: game.progress, score: game.score,
      timeLeft: game.timeLeft, message: game.message,
      cameraMode: game.cameraMode, target,
    });
    if (target && game.state === "flying") {
      const targetY = target.y ?? 90;
      const screen = renderer.project(cam, w, h, target.x, targetY, target.z);
      const distance = Math.hypot(plane.x - target.x, plane.z - target.z);
      const fallback = screen || { x: w / 2 + Math.sin(Math.atan2(target.x - plane.x, target.z - plane.z) - plane.heading) * w, y: h * 0.4 };
      drawTargetMarker(ctx, w, h, fallback, distance, mission.kind === "land" ? "RUNWAY 36" : "TARGET");
    }
    if (game.state === "paused") drawEndCard(w, h, "PAUSED", ["The post waits. Press P to fly on."]);
    if (game.state === "crashed") {
      drawEndCard(w, h, "THE SKIMMER IS DOWN", [
        `Sorties flown: ${game.missionIndex} of 5 · Score ★ ${game.score}`,
        "The harbour boat will fish out the mail. Press ENTER to fly again.",
      ]);
    }
    if (game.state === "daydone") {
      drawEndCard(w, h, "EVERY LETTER HOME", [
        `Final score ★ ${game.score} · Best ★ ${game.best}`,
        `Fuel left ${Math.round(plane.fuel)}% · Hull ${Math.round(plane.hull)}% — a tidy day's flying.`,
        "Press ENTER to fly tomorrow's post.",
      ]);
    }
  }
  input.endFrame();
}
requestAnimationFrame(frame);
