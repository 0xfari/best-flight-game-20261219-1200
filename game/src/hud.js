// hud.js — the pilot's overlay: compass tape, speed and altitude tapes,
// artificial horizon, mission card, minimap of the Ember Coast, throttle /
// fuel / hull bars and warnings. Big, high-contrast, readable at a glance.

import { terrainHeight, AIRFIELD, TOWN, LIGHTHOUSE } from "./terrain.js";

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function panel(ctx, x, y, w, h, alpha = 0.52) {
  ctx.fillStyle = `rgba(8,18,30,${alpha})`;
  ctx.strokeStyle = "rgba(160,210,240,0.5)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, label, fraction, colour) {
  ctx.fillStyle = "rgba(230,240,248,0.92)";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * Math.min(1, fraction)), 10, 5); ctx.fill();
}

export function drawHud(ctx, w, h, game) {
  const { plane, mission, progress, score, timeLeft, message } = game;
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;

  // --- Compass tape across the top ---
  const tapeW = Math.min(560, w * 0.52), tapeX = (w - tapeW) / 2;
  panel(ctx, tapeX, 14, tapeW, 46);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX, 14, tapeW, 46, 10); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -70; d <= 70; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const x = w / 2 + offset * (tapeW / 130);
    const norm = ((deg % 360) + 360) % 360;
    ctx.strokeStyle = norm % 45 === 0 ? "#ffd166" : "rgba(220,235,245,0.65)";
    ctx.lineWidth = norm % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, norm % 45 === 0 ? 30 : 37); ctx.stroke();
    if (norm % 45 === 0) {
      ctx.fillStyle = norm === 0 ? "#ffd166" : "#eaf3fa";
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.fillText(CARDINALS[norm / 45], x, 28);
    } else if (norm % 30 === 0) {
      ctx.fillStyle = "rgba(210,228,240,0.8)";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillText(String(norm / 10).padStart(2, "0"), x, 28);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 12); ctx.lineTo(w / 2 + 8, 12); ctx.lineTo(w / 2, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, "0")}°`, w / 2, 76);

  // --- Speed tape (left) and altitude tape (right) ---
  drawTape(ctx, 22, h * 0.34, h * 0.36, plane.speed, 10, "SPEED", "m/s", "#ffd166");
  drawTape(ctx, w - 96, h * 0.34, h * 0.36, plane.y, 50, "ALTITUDE", "m", "#7dd7f0");

  // --- Artificial horizon + flight path marker, centre ---
  const cx = w / 2, cy = h * 0.46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.85);
  ctx.strokeStyle = "rgba(190,225,245,0.75)";
  ctx.lineWidth = 2;
  const pitchPx = plane.pitch * 130;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 46, pitchPx); ctx.lineTo(side * 118, pitchPx);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 118, pitchPx); ctx.lineTo(side * 118, pitchPx + 9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 13, cy);
  ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy - 13);
  ctx.stroke();
  ctx.fillStyle = "rgba(234,243,250,0.95)";
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  const vs = plane.verticalSpeed;
  ctx.fillText(`${vs >= 0 ? "▲" : "▼"} ${Math.abs(vs).toFixed(1)} m/s`, cx, cy + 42);

  // --- Mission card, top left ---
  if (mission) {
    panel(ctx, 18, 14, 330, 104);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd166";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.fillText(mission.title, 32, 40);
    ctx.fillStyle = "#eaf3fa";
    ctx.font = "500 12.5px system-ui, sans-serif";
    wrapText(ctx, mission.brief, 32, 60, 302, 16);
    const total = mission.kind === "rings" ? mission.rings.length : 1;
    const done = mission.kind === "rings" ? progress : 0;
    ctx.fillStyle = "#9fd8ff";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.fillText(`◆ ${done}/${total}    ⏱ ${Math.max(0, Math.ceil(timeLeft))}s    ★ ${score}`, 32, 106);
  }

  // --- Minimap, top right ---
  drawMinimap(ctx, w - 196, 14, 178, game);

  // --- Throttle / fuel / hull, bottom left ---
  panel(ctx, 18, h - 118, 252, 100);
  bar(ctx, 32, h - 86, 224, `THROTTLE ${Math.round(plane.throttle * 100)}%`, plane.throttle, "#ffd166");
  bar(ctx, 32, h - 56, 224, `FUEL ${Math.round(plane.fuel)}%`, plane.fuel / 100, plane.fuel < 20 ? "#ff5a4e" : "#8ee08a");
  bar(ctx, 32, h - 26, 224, `HULL ${Math.round(plane.hull)}%`, plane.hull / 100, plane.hull < 35 ? "#ff5a4e" : "#7dd7f0");

  // --- Status chips, bottom right ---
  const chips = [
    [plane.gearDown ? "GEAR ▼" : "GEAR ▲", plane.gearDown ? "#2ee66b" : "#5c6774"],
    [plane.flaps ? "FLAPS" : "CLEAN", plane.flaps ? "#ffd166" : "#5c6774"],
    [plane.lights ? "LIGHTS" : "DARK", plane.lights ? "#ffe9a8" : "#5c6774"],
    [game.cameraMode.toUpperCase(), "#9fd8ff"],
  ];
  let chipX = w - 18;
  ctx.font = "800 12px system-ui, sans-serif";
  for (const [label, colour] of chips.reverse()) {
    const chipW = ctx.measureText(label).width + 22;
    chipX -= chipW;
    panel(ctx, chipX, h - 48, chipW, 30, 0.55);
    ctx.fillStyle = colour; ctx.textAlign = "center";
    ctx.fillText(label, chipX + chipW / 2, h - 28);
    chipX -= 8;
  }

  // --- Warnings ---
  const warnings = [];
  if (plane.stalling) warnings.push("STALL — NOSE DOWN, ADD POWER");
  if (plane.fuel <= 0) warnings.push("ENGINE OUT — GLIDE TO THE FIELD");
  else if (plane.fuel < 15) warnings.push("LOW FUEL");
  if (plane.y - plane.groundBelow < 55 && !plane.onGround && plane.verticalSpeed < -6) warnings.push("SINK RATE");
  if (plane.hull < 35 && plane.hull > 0) warnings.push("HULL CRITICAL");
  warnings.forEach((text, i) => {
    const blink = Math.sin(performance.now() / 160) > -0.2;
    if (!blink) return;
    ctx.font = "900 19px system-ui, sans-serif"; ctx.textAlign = "center";
    const tw = ctx.measureText(text).width + 36;
    panel(ctx, (w - tw) / 2, h * 0.62 + i * 40, tw, 34, 0.62);
    ctx.fillStyle = "#ff6b5e";
    ctx.fillText(text, w / 2, h * 0.62 + i * 40 + 24);
  });

  // --- Centre message toast ---
  if (message && message.until > performance.now()) {
    ctx.font = "900 30px system-ui, sans-serif"; ctx.textAlign = "center";
    const tw = ctx.measureText(message.text).width + 52;
    panel(ctx, (w - tw) / 2, h * 0.2, tw, 52, 0.6);
    ctx.fillStyle = "#ffd166";
    ctx.fillText(message.text, w / 2, h * 0.2 + 36);
    if (message.sub) {
      ctx.font = "600 15px system-ui, sans-serif";
      ctx.fillStyle = "#eaf3fa";
      ctx.fillText(message.sub, w / 2, h * 0.2 + 76);
    }
  }
}

function drawTape(ctx, x, y, height, value, step, label, unit, colour) {
  panel(ctx, x, y, 74, height);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, 74, height, 10); ctx.clip();
  const centreY = y + height / 2;
  const pxPerUnit = height / (step * 7);
  const first = Math.floor((value - step * 4) / step) * step;
  ctx.textAlign = "right";
  for (let v = first; v <= value + step * 4; v += step) {
    if (v < 0) continue;
    const ty = centreY - (v - value) * pxPerUnit;
    ctx.strokeStyle = "rgba(220,235,245,0.7)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 52, ty); ctx.lineTo(x + 66, ty); ctx.stroke();
    ctx.fillStyle = "#dbe9f2"; ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(String(v), x + 48, ty + 4);
  }
  ctx.restore();
  // Current value box
  ctx.fillStyle = "rgba(8,18,30,0.92)";
  ctx.strokeStyle = colour; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - 4, centreY - 17, 82, 34, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 19px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(String(Math.round(value)), x + 37, centreY + 7);
  ctx.fillStyle = colour; ctx.font = "800 11px system-ui, sans-serif";
  ctx.fillText(`${label} ${unit}`, x + 37, y - 8);
}

function drawMinimap(ctx, x, y, size, game) {
  const { plane, target } = game;
  panel(ctx, x, y, size, size + 24);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 6, size - 12, size - 12, 8); ctx.clip();
  const range = 5600;
  const toMap = (wx, wz) => [
    x + size / 2 + ((wx - plane.x) / range) * (size - 12),
    y + size / 2 - ((wz - plane.z) / range) * (size - 12),
  ];
  ctx.fillStyle = "#1d5a7d";
  ctx.fillRect(x, y, size, size);
  // Land blobs sampled from the real heightfield
  const cells = 25;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      const wx = plane.x + ((i / cells) - 0.5) * range;
      const wz = plane.z + (0.5 - j / cells) * range;
      const height = terrainHeight(wx, wz);
      if (height < 1) continue;
      ctx.fillStyle = height > 200 ? "#e8eef2" : height > 90 ? "#8a7f6d" : "#4d8a52";
      ctx.fillRect(x + 6 + i * (size - 12) / cells, y + 6 + j * (size - 12) / cells, (size - 12) / cells + 1, (size - 12) / cells + 1);
    }
  }
  const mark = (wx, wz, colour, glyph) => {
    const [mx, my] = toMap(wx, wz);
    if (mx < x + 4 || mx > x + size - 4 || my < y + 4 || my > y + size - 4) return;
    ctx.fillStyle = colour; ctx.font = "900 13px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(glyph, mx, my + 4);
  };
  mark(AIRFIELD.x, AIRFIELD.z, "#ffffff", "✈");
  mark(TOWN.x, TOWN.z, "#ffd98a", "⌂");
  mark(LIGHTHOUSE.x, LIGHTHOUSE.z, "#ff8a7a", "▲");
  if (target) mark(target.x, target.z, "#ffb042", "◆");
  ctx.restore();
  // Own ship arrow, always centred, pointing along heading
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffd166";
  ctx.strokeStyle = "#7a4d00"; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#9fd8ff"; ctx.font = "800 11px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("EMBER COAST", x + size / 2, y + size + 16);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, ly);
      line = word; ly += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, ly);
}

export function drawTargetMarker(ctx, w, h, screen, distance, label) {
  if (!screen) return;
  const x = Math.max(46, Math.min(w - 46, screen.x));
  const y = Math.max(96, Math.min(h - 90, screen.y));
  const offscreen = x !== screen.x || y !== screen.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#ffb042"; ctx.lineWidth = 3;
  ctx.strokeRect(-15, -15, 30, 30);
  ctx.restore();
  ctx.fillStyle = "#ffd98a";
  ctx.font = "800 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`${label} ${distance >= 1000 ? (distance / 1000).toFixed(1) + " km" : Math.round(distance) + " m"}`, x, y + 38);
  if (offscreen) {
    const angle = Math.atan2(screen.y - y, screen.x - x);
    ctx.save();
    ctx.translate(x + Math.cos(angle) * 30, y + Math.sin(angle) * 30);
    ctx.rotate(angle);
    ctx.fillStyle = "#ffb042";
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
