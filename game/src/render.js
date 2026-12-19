// render.js — a painter's-algorithm 3D renderer on plain canvas: gradient
// sky with a low sun, a shaded heightfield coast, sea glitter, clouds,
// trees, the harbour town, wind turbines, the lighthouse, sky rings and the
// runway with its approach lights. Everything projected by hand, no library.

import { terrainHeight, terrainColour, hash2, AIRFIELD, TOWN, LIGHTHOUSE, TURBINES, BOATS } from "./terrain.js";

export function skyPalette(dayPhase) {
  // dayPhase 0 = dawn, 0.5 = noon, 1 = dusk. Returns the colours of the hour.
  const stops = [
    { top: [58, 74, 128], mid: [232, 140, 96], low: [255, 205, 150], fog: [240, 178, 140], sun: [255, 190, 110], sea: [38, 92, 122] },
    { top: [52, 128, 196], mid: [124, 190, 232], low: [205, 236, 248], fog: [190, 222, 240], sun: [255, 246, 214], sea: [28, 110, 152] },
    { top: [38, 44, 96], mid: [196, 96, 110], low: [255, 168, 104], fog: [226, 150, 128], sun: [255, 150, 80], sea: [30, 70, 108] },
  ];
  const t = Math.max(0, Math.min(1, dayPhase)) * 2;
  const a = stops[Math.min(1, Math.floor(t))], b = stops[Math.min(2, Math.floor(t) + 1)];
  const f = t - Math.floor(t);
  const mix = (u, v) => u.map((c, i) => Math.round(c + (v[i] - c) * f));
  return {
    top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low),
    fog: mix(a.fog, b.fog), sun: mix(a.sun, b.sun), sea: mix(a.sea, b.sea),
    sunElevation: 0.16 + Math.sin(dayPhase * Math.PI) * 0.62,
  };
}

const rgb = (c, alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
const fogged = (c, fog, amount) => c.map((v, i) => Math.round(v + (fog[i] - v) * amount));

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.clouds = [];
    for (let i = 0; i < 90; i++) {
      this.clouds.push({
        x: (hash2(i, 7) - 0.5) * 14000,
        z: (hash2(i, 13) - 0.5) * 14000,
        y: 520 + hash2(i, 21) * 380,
        size: 260 + hash2(i, 31) * 520,
        shade: hash2(i, 41),
      });
    }
    this.particles = [];
  }

  // Camera basis from the plane: chase sits behind and above, cockpit at the
  // pilot's eyes, tower watches from the airfield.
  cameraFor(plane, mode) {
    const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
    if (mode === "cockpit") {
      return { x: plane.x + fx * 4, y: plane.y + 2.6, z: plane.z + fz * 4, heading: plane.heading, pitch: plane.pitch, roll: plane.roll };
    }
    if (mode === "tower") {
      const dx = plane.x - 260, dz = plane.z + 520;
      return { x: 260, y: 120, z: -520, heading: Math.atan2(dx, dz), pitch: -0.04, roll: 0 };
    }
    const back = 46, up = 13;
    return {
      x: plane.x - fx * back, y: plane.y + up - plane.pitch * 22, z: plane.z - fz * back,
      heading: plane.heading, pitch: plane.pitch * 0.72 - 0.055, roll: plane.roll * 0.62,
    };
  }

  project(cam, w, h, x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
    let lx = dx * cosH - dz * sinH;   // dot with the right vector (cos, -sin)
    let lz = dx * sinH + dz * cosH;   // dot with the forward vector (sin, cos)
    // Pitch rotation about the lateral axis.
    const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
    let ly = dy * cosP - lz * sinP;
    lz = dy * sinP + lz * cosP;
    // Roll rotation about the view axis.
    const sinR = Math.sin(cam.roll), cosR = Math.cos(cam.roll);
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    lx = rx;
    if (lz < 2) return null;
    const focal = h * 1.08;
    return { x: w / 2 + (lx / lz) * focal, y: h / 2 - (ry / lz) * focal, depth: lz, scale: focal / lz };
  }

  drawSky(w, h, cam, palette, time) {
    const ctx = this.ctx;
    const horizonY = h / 2 + Math.tan(cam.pitch) * h * 1.08;
    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, h * 0.4));
    grad.addColorStop(0, rgb(palette.top));
    grad.addColorStop(0.55, rgb(palette.mid));
    grad.addColorStop(1, rgb(palette.low));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Sun disc + halo, placed by its bearing relative to the camera.
    const sunBearing = 2.25; // west-northwest, so dawn/dusk light rakes the coast
    let rel = sunBearing - cam.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) < 1.35) {
      const sx = w / 2 + Math.tan(rel) * h * 1.08;
      const sy = horizonY - palette.sunElevation * h * 0.85;
      const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.42);
      halo.addColorStop(0, rgb(palette.sun, 0.95));
      halo.addColorStop(0.12, rgb(palette.sun, 0.55));
      halo.addColorStop(1, rgb(palette.sun, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(sx - h * 0.45, sy - h * 0.45, h * 0.9, h * 0.9);
      ctx.fillStyle = "#fff7e0";
      ctx.beginPath(); ctx.arc(sx, sy, h * 0.032, 0, Math.PI * 2); ctx.fill();
    }
    // Early stars near dawn/dusk.
    const starAmount = Math.max(0, 0.55 - palette.sunElevation);
    if (starAmount > 0.03) {
      ctx.fillStyle = `rgba(255,255,255,${starAmount})`;
      for (let i = 0; i < 110; i++) {
        const sx = hash2(i, 97) * w, sy = hash2(i, 57) * h * 0.42;
        const tw = 0.6 + 0.4 * Math.sin(time * 2 + i);
        ctx.globalAlpha = starAmount * tw;
        ctx.fillRect(sx, sy, 1.7, 1.7);
      }
      ctx.globalAlpha = 1;
    }
    return horizonY;
  }

  drawTerrain(w, h, cam, palette) {
    const ctx = this.ctx;
    const fx = Math.sin(cam.heading), fz = Math.cos(cam.heading);
    const rx = Math.cos(cam.heading), rz = -Math.sin(cam.heading);
    const rows = [];
    const ROWS = 52, COLS = 62;
    for (let i = 0; i <= ROWS; i++) {
      const dist = 24 * Math.pow(1.16, i); // exponential rows to the horizon
      const halfWidth = dist * 1.25 + 60;
      const row = [];
      for (let j = 0; j <= COLS; j++) {
        const lateral = -halfWidth + (2 * halfWidth * j) / COLS;
        const wx = cam.x + fx * dist + rx * lateral;
        const wz = cam.z + fz * dist + rz * lateral;
        const height = Math.max(0, terrainHeight(wx, wz));
        row.push({ wx, wz, height, screen: this.project(cam, w, h, wx, height, wz) });
      }
      rows.push(row);
    }
    const sunDir = { x: Math.sin(2.25), z: Math.cos(2.25) };
    for (let i = ROWS - 1; i >= 0; i--) {
      const dist = 24 * Math.pow(1.16, i);
      const fogAmount = Math.min(0.7, Math.max(0, (dist - 1500) / 6800));
      for (let j = 0; j < COLS; j++) {
        const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
        if (!a.screen || !b.screen || !c.screen || !d.screen) continue;
        const avgH = (a.height + b.height + c.height + d.height) / 4;
        let colour;
        if (avgH <= 2.4) {
          // Sea: deep colour with a sun glitter lane.
          const glitter = Math.max(0, 1 - Math.abs((a.wx * sunDir.z - a.wz * sunDir.x)) / 900);
          const sparkle = hash2(Math.floor(a.wx / 55), Math.floor(a.wz / 55)) > 0.93 ? 15 : 0;
          colour = [
            palette.sea[0] + glitter * 60 + sparkle,
            palette.sea[1] + glitter * 52 + sparkle,
            palette.sea[2] + glitter * 34,
          ];
        } else {
          const slope = Math.abs(b.height - a.height) / 60 + Math.abs(d.height - a.height) / 60;
          const facing = 0.5 + 0.5 * ((b.height - a.height) * -rx + (d.height - a.height) * -fx) / 90;
          colour = terrainColour(avgH, slope, Math.max(0.15, Math.min(1, facing)));
          const patch = 0.92 + hash2(Math.floor(a.wx/260), Math.floor(a.wz/260)) * 0.16;
          colour = colour.map((v) => Math.min(255, v * patch));
        }
        ctx.fillStyle = rgb(fogged(colour, palette.fog, fogAmount));
        ctx.beginPath();
        ctx.moveTo(a.screen.x, a.screen.y);
        ctx.lineTo(b.screen.x, b.screen.y);
        ctx.lineTo(c.screen.x, c.screen.y);
        ctx.lineTo(d.screen.x, d.screen.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.1; ctx.stroke();
      }
    }
  }

  drawRunway(w, h, cam, palette, time) {
    const ctx = this.ctx;
    const hw = AIRFIELD.runwayHalfWidth, hl = AIRFIELD.runwayHalfLength, y = AIRFIELD.height + 0.6;
    const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
      .map(([x, z]) => this.project(cam, w, h, x, y, z));
    if (corners.some((p) => !p)) return;
    const path = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    };
    // Apron + tarmac
    const apron = [[-hw - 26, -hl - 40], [hw + 26, -hl - 40], [hw + 26, hl + 40], [-hw - 26, hl + 40]]
      .map(([x, z]) => this.project(cam, w, h, x, y - 0.3, z));
    if (apron.every(Boolean)) { path(apron); ctx.fillStyle = "#6d7a5e"; ctx.fill(); }
    path(corners);
    ctx.fillStyle = "#33383f"; ctx.fill();
    ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = 2; ctx.stroke();
    // Threshold piano keys + centreline dashes + the big 36
    ctx.fillStyle = "#f2f5f8";
    for (let i = -3; i <= 3; i++) {
      const p1 = this.project(cam, w, h, i * 5.2 - 1.6, y + 0.2, -hl + 8);
      const p2 = this.project(cam, w, h, i * 5.2 + 1.6, y + 0.2, -hl + 44);
      if (p1 && p2) ctx.fillRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.max(1.5, Math.abs(p2.x - p1.x)), Math.max(1.5, Math.abs(p2.y - p1.y)));
    }
    for (let z = -hl + 90; z < hl - 40; z += 72) {
      const p1 = this.project(cam, w, h, 0, y + 0.2, z);
      const p2 = this.project(cam, w, h, 0, y + 0.2, z + 36);
      if (p1 && p2) {
        ctx.strokeStyle = "#f2f5f8";
        ctx.lineWidth = Math.max(1, p1.scale * 1.7);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
    }
    const num = this.project(cam, w, h, 0, y + 0.4, -hl + 105);
    if (num && num.depth < 2600) {
      ctx.fillStyle = "#f2f5f8";
      ctx.font = `800 ${Math.max(9, num.scale * 26)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("36", num.x, num.y);
    }
    // Edge + approach lights, sequenced flashers running toward the threshold
    for (let z = -hl; z <= hl; z += 86) {
      for (const side of [-1, 1]) {
        const p = this.project(cam, w, h, side * (hw + 4), y + 1.6, z);
        if (!p || p.depth > 3800) continue;
        ctx.fillStyle = "#ffe9a8";
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.1, p.scale * 0.9), 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let i = 1; i <= 7; i++) {
      const p = this.project(cam, w, h, 0, y + 1.2, -hl - i * 62);
      if (!p) continue;
      const flash = ((time * 1.6 + i * 0.14) % 1) < 0.16;
      ctx.fillStyle = flash ? "#ffffff" : "#9fd8ff";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.scale * (flash ? 2.2 : 1.1)), 0, Math.PI * 2); ctx.fill();
    }
    // PAPI lights beside the touchdown zone: two red, two white on the glide
    for (let i = 0; i < 4; i++) {
      const p = this.project(cam, w, h, -hw - 12 - i * 5, y + 1.4, -hl + 150);
      if (!p) continue;
      ctx.fillStyle = i < 2 ? "#ff4b3e" : "#ffffff";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.3, p.scale * 1.2), 0, Math.PI * 2); ctx.fill();
    }
    void palette;
  }

  drawRing(w, h, cam, ring, state, time) {
    const ctx = this.ctx;
    const centre = this.project(cam, w, h, ring.x, ring.y, ring.z);
    if (!centre) return;
    const radiusPx = ring.r * centre.scale;
    if (radiusPx < 3 || radiusPx > h * 0.62) return; // a ring we are inside fills nothing useful
    const pulse = 0.82 + 0.18 * Math.sin(time * 3.2);
    const colour = state === "next" ? [255, 176, 66] : state === "done" ? [90, 220, 140] : [150, 200, 235];
    ctx.save();
    ctx.translate(centre.x, centre.y);
    // Torus shading: outer glow, bright rim, darker inner rim, sparkle beads
    ctx.strokeStyle = rgb(colour, 0.28 * pulse);
    ctx.lineWidth = Math.max(3, radiusPx * 0.22);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgb(colour, 0.96);
    ctx.lineWidth = Math.max(2, radiusPx * 0.085);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(1, radiusPx * 0.028);
    ctx.beginPath(); ctx.arc(0, 0, radiusPx * 0.955, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 0.7;
      ctx.fillStyle = rgb(colour, 0.9);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radiusPx, Math.sin(a) * radiusPx, Math.max(1.2, radiusPx * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    if (state === "next") {
      ctx.fillStyle = "rgba(255,220,150,0.95)";
      ctx.font = `800 ${Math.max(11, Math.min(26, radiusPx * 0.24))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("◆", 0, -radiusPx - 12);
    }
    ctx.restore();
  }

  drawObjects(w, h, cam, palette, time, plane) {
    const ctx = this.ctx;
    const items = [];
    const add = (x, y, z, draw) => {
      const p = this.project(cam, w, h, x, y, z);
      if (p && p.depth < 6500) items.push({ depth: p.depth, p, draw });
    };
    // Pine forest: deterministic stands on green slopes near the camera path
    const cell = 150;
    const cx0 = Math.floor((cam.x - 2600) / cell), cx1 = Math.floor((cam.x + 2600) / cell);
    const cz0 = Math.floor((cam.z - 2600) / cell), cz1 = Math.floor((cam.z + 2600) / cell);
    for (let gx = cx0; gx <= cx1; gx++) {
      for (let gz = cz0; gz <= cz1; gz++) {
        if (hash2(gx, gz) < 0.42) continue;
        const tx = gx * cell + hash2(gx * 3, gz) * cell;
        const tz = gz * cell + hash2(gx, gz * 5) * cell;
        const th = terrainHeight(tx, tz);
        if (th < 7 || th > 110) continue;
        if (Math.abs(tx) < 150 && Math.abs(tz) < 620) continue; // keep the field clear
        const size = 13 + hash2(gx * 7, gz * 11) * 12;
        add(tx, th, tz, (p) => {
          const s = p.scale;
          ctx.fillStyle = "#4a3520";
          ctx.fillRect(p.x - 0.7 * s, p.y - size * 0.32 * s, 1.4 * s, size * 0.32 * s);
          for (let layer = 0; layer < 3; layer++) {
            const ly = p.y - size * (0.3 + layer * 0.26) * s;
            const lw = size * (0.52 - layer * 0.13) * s;
            ctx.fillStyle = ["#2c5c38", "#356e42", "#3f7f4c"][layer];
            ctx.beginPath();
            ctx.moveTo(p.x - lw, ly);
            ctx.lineTo(p.x + lw, ly);
            ctx.lineTo(p.x, ly - size * 0.42 * s);
            ctx.closePath(); ctx.fill();
          }
        });
      }
    }
    // Harbour town: whitewashed houses, terracotta roofs, lit windows
    for (let i = 0; i < 64; i++) {
      const hx = TOWN.x + (hash2(i, 3) - 0.5) * 560;
      const hz = TOWN.z + (hash2(i, 9) - 0.5) * 560;
      const hh = terrainHeight(hx, hz);
      if (hh < 4) continue;
      const bw = 22 + hash2(i, 17) * 26, bh = 15 + hash2(i, 23) * 30;
      add(hx, hh, hz, (p) => {
        const s = p.scale;
        ctx.fillStyle = i % 4 === 0 ? "#e8dcc4" : "#f4eee0";
        ctx.fillRect(p.x - bw / 2 * s, p.y - bh * s, bw * s, bh * s);
        ctx.fillStyle = "#b5542f";
        ctx.beginPath();
        ctx.moveTo(p.x - bw * 0.58 * s, p.y - bh * s);
        ctx.lineTo(p.x + bw * 0.58 * s, p.y - bh * s);
        ctx.lineTo(p.x, p.y - (bh + bw * 0.34) * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = palette.sunElevation < 0.45 ? "#ffd98a" : "#7fa8bd";
        for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) {
          if (hash2(i * 10 + wx, wy) < 0.35) continue;
          ctx.fillRect(p.x + (wx - 1) * bw * 0.26 * s - 1.6 * s, p.y - bh * (0.72 - wy * 0.26) * s, 3.2 * s, 4.4 * s);
        }
      });
    }
    // Church spire, the town landmark
    add(TOWN.x - 60, terrainHeight(TOWN.x - 60, TOWN.z + 40), TOWN.z + 40, (p) => {
      const s = p.scale;
      ctx.fillStyle = "#f7f2e4";
      ctx.fillRect(p.x - 11 * s, p.y - 74 * s, 22 * s, 74 * s);
      ctx.fillStyle = "#37506b";
      ctx.beginPath();
      ctx.moveTo(p.x - 15 * s, p.y - 74 * s); ctx.lineTo(p.x + 15 * s, p.y - 74 * s); ctx.lineTo(p.x, p.y - 122 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.arc(p.x, p.y - 58 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    });
    // Lighthouse with a sweeping beam
    const lh = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
    add(LIGHTHOUSE.x, lh, LIGHTHOUSE.z, (p) => {
      const s = p.scale, towerH = 86;
      for (let band = 0; band < 5; band++) {
        ctx.fillStyle = band % 2 ? "#c8432f" : "#f4eee0";
        const bw = (17 - band * 1.5) * s;
        ctx.fillRect(p.x - bw / 2, p.y - (band + 1) * towerH / 5 * s, bw, towerH / 5 * s + 1);
      }
      ctx.fillStyle = "#26313d";
      ctx.fillRect(p.x - 8 * s, p.y - (towerH + 13) * s, 16 * s, 13 * s);
      const lampY = p.y - (towerH + 7) * s;
      const glow = ctx.createRadialGradient(p.x, lampY, 1, p.x, lampY, 90 * s);
      glow.addColorStop(0, "rgba(255,240,180,0.95)");
      glow.addColorStop(1, "rgba(255,240,180,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 90 * s, lampY - 90 * s, 180 * s, 180 * s);
      const beamA = time * 0.55;
      ctx.fillStyle = "rgba(255,244,190,0.20)";
      ctx.beginPath();
      ctx.moveTo(p.x, lampY);
      ctx.lineTo(p.x + Math.cos(beamA) * 620 * s, lampY + Math.sin(beamA) * 60 * s - 26 * s);
      ctx.lineTo(p.x + Math.cos(beamA) * 620 * s, lampY + Math.sin(beamA) * 60 * s + 26 * s);
      ctx.closePath(); ctx.fill();
    });
    // Wind turbines on the ridge, blades turning
    for (const [tx, tz] of TURBINES) {
      const th = terrainHeight(tx, tz);
      add(tx, th, tz, (p) => {
        const s = p.scale, mastH = 92;
        ctx.strokeStyle = "#e9eef2"; ctx.lineWidth = Math.max(1, 2.6 * s);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - mastH * s); ctx.stroke();
        const hubY = p.y - mastH * s;
        ctx.lineWidth = Math.max(1, 2 * s);
        for (let blade = 0; blade < 3; blade++) {
          const a = time * 1.15 + blade * Math.PI * 2 / 3 + tx;
          ctx.beginPath(); ctx.moveTo(p.x, hubY);
          ctx.lineTo(p.x + Math.cos(a) * 38 * s, hubY + Math.sin(a) * 38 * s);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(p.x, hubY, Math.max(1.2, 2.6 * s), 0, Math.PI * 2); ctx.fill();
      });
    }
    // Fishing boats with wakes
    for (const [bx, bz, heading] of BOATS) {
      add(bx, 1, bz, (p) => {
        const s = p.scale;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(heading) * 0.2);
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath(); ctx.ellipse(0, 7 * s, 30 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#8e3b2a";
        ctx.beginPath();
        ctx.moveTo(-22 * s, 0); ctx.lineTo(24 * s, 0); ctx.lineTo(15 * s, 7 * s); ctx.lineTo(-14 * s, 7 * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f4eee0"; ctx.fillRect(-6 * s, -11 * s, 13 * s, 11 * s);
        ctx.strokeStyle = "#4a3520"; ctx.lineWidth = Math.max(1, 1.6 * s);
        ctx.beginPath(); ctx.moveTo(9 * s, 0); ctx.lineTo(9 * s, -26 * s); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(9 * s, -26 * s); ctx.lineTo(9 * s, -3 * s); ctx.lineTo(24 * s, -3 * s);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      });
    }
    // Hangar + windsock at the field
    add(150, AIRFIELD.height, -180, (p) => {
      const s = p.scale;
      ctx.fillStyle = "#7d8a96";
      ctx.beginPath();
      ctx.moveTo(p.x - 58 * s, p.y);
      ctx.quadraticCurveTo(p.x, p.y - 62 * s, p.x + 58 * s, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#54626e";
      ctx.fillRect(p.x - 34 * s, p.y - 30 * s, 68 * s, 30 * s);
      ctx.fillStyle = "#ffd166";
      ctx.font = `800 ${Math.max(7, 13 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("KITEPOST", p.x, p.y - 38 * s);
    });
    add(-90, AIRFIELD.height, -320, (p) => {
      const s = p.scale;
      ctx.strokeStyle = "#dfe6ec"; ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 34 * s); ctx.stroke();
      const flap = Math.sin(time * 5) * 3 * s;
      ctx.fillStyle = "#ff7a3c";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 34 * s);
      ctx.lineTo(p.x + 30 * s, p.y - 30 * s + flap);
      ctx.lineTo(p.x, p.y - 25 * s);
      ctx.closePath(); ctx.fill();
    });
    items.sort((a, b) => b.depth - a.depth);
    for (const item of items) item.draw(item.p);
    void plane;
  }

  drawClouds(w, h, cam, palette, time) {
    const ctx = this.ctx;
    const sorted = this.clouds
      .map((cloud) => ({ cloud, p: this.project(cam, w, h, cloud.x + Math.sin(time * 0.01 + cloud.z) * 60, cloud.y, cloud.z) }))
      .filter((entry) => entry.p && entry.p.depth > 650 && entry.p.depth < 9000 && entry.p.y < h * 0.74)
      .sort((a, b) => b.p.depth - a.p.depth);
    for (const { cloud, p } of sorted) {
      const width = cloud.size * p.scale;
      if (width < 24 || p.x < -width || p.x > w + width) continue;
      const fogAmount = Math.min(0.75, p.depth / 8000);
      const base = fogged([255, 252, 248], palette.fog, fogAmount);
      const shadow = fogged([196, 205, 222], palette.fog, fogAmount);
      for (let puff = 0; puff < 6; puff++) {
        const px = p.x + (hash2(cloud.x, puff) - 0.5) * width * 0.85;
        const py = p.y + (hash2(cloud.z, puff * 3) - 0.5) * width * 0.16;
        const pr = width * (0.16 + hash2(puff, cloud.y) * 0.15);
        ctx.fillStyle = rgb(shadow, 0.5);
        ctx.beginPath(); ctx.ellipse(px, py + pr * 0.34, pr * 1.25, pr * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgb(base, 0.88);
        ctx.beginPath(); ctx.ellipse(px, py, pr * 1.25, pr * 0.66, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Wingtip contrails + exhaust puffs, spawned by the main loop.
  drawParticles(w, h, cam, dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((pt) => (pt.life -= dt) > 0);
    for (const pt of this.particles) {
      const p = this.project(cam, w, h, pt.x, pt.y, pt.z);
      if (!p) continue;
      const r = Math.min(13, Math.max(1, pt.size * p.scale * (1.6 - pt.life / pt.maxLife)));
      ctx.fillStyle = `rgba(255,255,255,${0.26 * (pt.life / pt.maxLife)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  spawnTrail(plane) {
    const rx = Math.cos(plane.heading), rz = -Math.sin(plane.heading);
    for (const side of [-1, 1]) {
      this.particles.push({
        x: plane.x + rx * side * 14, y: plane.y - 0.5, z: plane.z + rz * side * 14,
        life: 1.5, maxLife: 1.5, size: 1.1,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  drawPlaneShadow(w, h, cam, plane) {
    const ground = terrainHeight(plane.x, plane.z);
    const p = this.project(cam, w, h, plane.x, Math.max(0, ground) + 0.8, plane.z);
    if (!p) return;
    const altitude = Math.max(0, plane.y - ground);
    const alpha = Math.max(0, 0.4 - altitude / 900);
    if (alpha <= 0.01) return;
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(10,20,30,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(4, 30 * p.scale), Math.max(2, 9 * p.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
