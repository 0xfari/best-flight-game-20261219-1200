// aircraft.js — the Kitepost Skimmer, drawn as a built machine: riveted
// fuselage, striped wings that flex, deflecting ailerons and elevator, a
// blurred propeller, blinking nav lights and a mail sack slung underneath.
// Also the cockpit: lit gauges, a moving yoke and the nose over the panel.

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSkimmerChase(ctx, cx, cy, scale, plane, time) {
  const s = scale;
  const bank = plane.roll * 0.55;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(1, 0.88);
  // Soft shadow blob is drawn by the renderer on the ground; here the airframe.
  const wingFlex = Math.sin(time * 2.1) * 2.2 * s + Math.abs(plane.roll) * 5 * s;
  const aileron = plane.roll * 9 * s;
  // Tailplane + elevator
  poly(ctx, [[-46*s, 26*s], [46*s, 26*s], [38*s, 38*s], [-38*s, 38*s]], "#b33a2b");
  poly(ctx, [[-46*s, 26*s], [0, 30*s], [0, 38*s], [-38*s, 38*s]], "#93301f");
  // Vertical fin with the Kitepost kite mark
  poly(ctx, [[-4*s, 34*s], [5*s, 34*s], [3*s, -6*s], [-9*s, 8*s]], "#c8432f");
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(0, 2*s); ctx.lineTo(4.5*s, 13*s); ctx.lineTo(0, 24*s); ctx.lineTo(-4.5*s, 13*s);
  ctx.closePath(); ctx.fill();
  // Main wings, cream over ember red, striped tips
  const wingY = 2 * s;
  poly(ctx, [[-148*s, wingY - wingFlex], [-16*s, -8*s], [-14*s, 10*s], [-140*s, wingY + 13*s - wingFlex]], "#f2e3c6");
  poly(ctx, [[148*s, wingY - wingFlex], [16*s, -8*s], [14*s, 10*s], [140*s, wingY + 13*s - wingFlex]], "#e8d7b4");
  poly(ctx, [[-148*s, wingY - wingFlex], [-112*s, wingY - 3*s - wingFlex], [-108*s, wingY + 11*s - wingFlex], [-140*s, wingY + 13*s - wingFlex]], "#c8432f");
  poly(ctx, [[148*s, wingY - wingFlex], [112*s, wingY - 3*s - wingFlex], [108*s, wingY + 11*s - wingFlex], [140*s, wingY + 13*s - wingFlex]], "#b33a2b");
  // Ailerons deflect against the roll
  poly(ctx, [[-108*s, wingY + 11*s - wingFlex], [-58*s, 9*s], [-58*s, 15*s + aileron], [-106*s, wingY + 16*s - wingFlex + aileron]], "#d9c49c");
  poly(ctx, [[108*s, wingY + 11*s - wingFlex], [58*s, 9*s], [58*s, 15*s - aileron], [106*s, wingY + 16*s - wingFlex - aileron]], "#cdb488");
  // Wing struts
  ctx.strokeStyle = "rgba(70,45,30,0.85)"; ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-14*s, 16*s); ctx.lineTo(-72*s, wingY + 4*s - wingFlex * 0.6);
  ctx.moveTo(14*s, 16*s); ctx.lineTo(72*s, wingY + 4*s - wingFlex * 0.6);
  ctx.stroke();
  // Fuselage: tapered body with a sunlit spine
  const body = ctx.createLinearGradient(-18*s, 0, 18*s, 0);
  body.addColorStop(0, "#8e2f20"); body.addColorStop(0.38, "#d8543a");
  body.addColorStop(0.55, "#f0714f"); body.addColorStop(1, "#7e2a1c");
  ctx.beginPath();
  ctx.moveTo(0, -58*s);
  ctx.bezierCurveTo(17*s, -46*s, 19*s, -8*s, 13*s, 26*s);
  ctx.bezierCurveTo(9*s, 42*s, 4*s, 48*s, 0, 48*s);
  ctx.bezierCurveTo(-4*s, 48*s, -9*s, 42*s, -13*s, 26*s);
  ctx.bezierCurveTo(-19*s, -8*s, -17*s, -46*s, 0, -58*s);
  ctx.fillStyle = body; ctx.fill();
  // Cream cheatline + registration
  ctx.fillStyle = "#f6e7c8";
  ctx.fillRect(-14.5*s, 12*s, 29*s, 5*s);
  ctx.fillStyle = "#5c2318";
  ctx.font = `700 ${10.5*s}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("KP-07", 0, 34*s);
  // Canopy with a sky reflection and the pilot's helmet inside
  const glass = ctx.createLinearGradient(0, -40*s, 0, -4*s);
  glass.addColorStop(0, "#bfe6f5"); glass.addColorStop(0.55, "#4d84a8"); glass.addColorStop(1, "#274b63");
  ctx.beginPath();
  ctx.ellipse(0, -20*s, 11.5*s, 19*s, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = "#3a1f16"; ctx.lineWidth = 1.6*s; ctx.stroke();
  ctx.fillStyle = "#f4f0e6";
  ctx.beginPath(); ctx.arc(0, -13*s, 5.2*s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c8432f";
  ctx.beginPath(); ctx.arc(0, -15*s, 5.2*s, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-4.5*s, -30*s, 3*s, 8*s, 0.35, 0, Math.PI * 2); ctx.fill();
  // Mail sack slung under the belly (until dropped)
  if (!plane.cargoDropped) {
    ctx.fillStyle = "#7a5a34";
    ctx.beginPath(); ctx.ellipse(0, 24*s, 9*s, 7*s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#543d22"; ctx.lineWidth = 1.4*s;
    ctx.beginPath(); ctx.moveTo(-9*s, 21*s); ctx.lineTo(9*s, 21*s); ctx.stroke();
    ctx.fillStyle = "#f6e7c8"; ctx.font = `700 ${7*s}px system-ui, sans-serif`;
    ctx.fillText("MAIL", 0, 27*s);
  }
  // Landing gear legs + wheels when down
  if (plane.gearDown) {
    ctx.strokeStyle = "#2e2a26"; ctx.lineWidth = 3*s;
    ctx.beginPath();
    ctx.moveTo(-10*s, 14*s); ctx.lineTo(-24*s, 34*s);
    ctx.moveTo(10*s, 14*s); ctx.lineTo(24*s, 34*s);
    ctx.stroke();
    for (const wx of [-26, 26]) {
      ctx.fillStyle = "#191919";
      ctx.beginPath(); ctx.ellipse(wx*s, 38*s, 6*s, 8.5*s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#c9c9c9";
      ctx.beginPath(); ctx.arc(wx*s, 38*s, 2.6*s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Propeller blur disc at the nose (seen edge-on from behind: a shimmering arc)
  const propBlur = 0.16 + plane.throttle * 0.3;
  ctx.fillStyle = `rgba(230,235,240,${propBlur})`;
  ctx.beginPath(); ctx.ellipse(0, -57*s, 40*s, 6.5*s, 0, 0, Math.PI * 2); ctx.fill();
  const blade = Math.cos(plane.propAngle) * 40 * s;
  ctx.strokeStyle = "rgba(40,30,24,0.8)"; ctx.lineWidth = 3.4*s;
  ctx.beginPath(); ctx.moveTo(-blade, -57*s); ctx.lineTo(blade, -57*s); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(0, -57*s, 4.6*s, 0, Math.PI * 2); ctx.fill();
  // Nav lights: red left, green right, white strobe blinking
  const blink = (time % 1.1) < 0.09;
  ctx.fillStyle = "#ff3b30";
  ctx.beginPath(); ctx.arc(-147*s, wingY - wingFlex, 3.4*s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2ee66b";
  ctx.beginPath(); ctx.arc(147*s, wingY - wingFlex, 3.4*s, 0, Math.PI * 2); ctx.fill();
  if (blink && plane.lights) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc(0, 47*s, 4.5*s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, valueText, angle, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#10151d"; ctx.fill();
  ctx.strokeStyle = "#8a94a3"; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = i % 5 === 0 ? "#e8eef4" : "#5c6774";
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  ctx.strokeStyle = colour; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * r * 0.78, y + Math.sin(angle) * r * 0.78); ctx.stroke();
  ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#aeb9c6"; ctx.font = "700 10px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 13px system-ui, sans-serif";
  ctx.fillText(valueText, x, y + r * 0.52 + 15);
}

export function drawCockpit(ctx, w, h, plane, time) {
  const panelY = h * 0.76;
  // Nose + prop arc over the panel
  ctx.fillStyle = "#c8432f";
  ctx.beginPath();
  ctx.moveTo(w * 0.44, panelY + 6);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w * 0.56, panelY + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(235,240,245,${0.1 + plane.throttle * 0.22})`;
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.685, w * 0.085, h * 0.012, 0, 0, Math.PI * 2); ctx.fill();
  // Windshield frame pillars
  ctx.fillStyle = "#20262f";
  poly(ctx, [[0, h], [0, h * 0.52], [w * 0.055, h * 0.76], [w * 0.1, h]], "#20262f");
  poly(ctx, [[w, h], [w, h * 0.52], [w * 0.945, h * 0.76], [w * 0.9, h]], "#20262f");
  ctx.fillRect(0, 0, w, h * 0.035);
  // Instrument panel, backlit
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, "#2b333f"); panel.addColorStop(1, "#141a22");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h);
  ctx.lineTo(w * 0.1, panelY);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.045, w * 0.9, panelY);
  ctx.lineTo(w * 0.94, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#49536a"; ctx.lineWidth = 2; ctx.stroke();
  const gy = panelY + h * 0.085, gr = Math.min(w, h) * 0.062;
  const speedAngle = Math.PI * 0.75 + Math.min(1, plane.speed / 120) * Math.PI * 1.5;
  const altAngle = Math.PI * 0.75 + ((plane.y % 1000) / 1000) * Math.PI * 1.5;
  const fuelAngle = Math.PI * 0.75 + (plane.fuel / 100) * Math.PI * 1.5;
  gauge(ctx, w * 0.3, gy, gr, "SPEED m/s", String(Math.round(plane.speed)), speedAngle, "#ffd166");
  gauge(ctx, w * 0.7, gy, gr, "ALTITUDE m", String(Math.round(plane.y)), altAngle, "#7dd7f0");
  gauge(ctx, w * 0.82, gy, gr * 0.82, "FUEL", `${Math.round(plane.fuel)}%`, fuelAngle, plane.fuel < 20 ? "#ff5a4e" : "#8ee08a");
  // Artificial horizon in the middle
  const hx = w / 2, hy = gy, hr = gr * 1.12;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * hr * 1.5;
  ctx.fillStyle = "#3d7ca8"; ctx.fillRect(-hr * 1.4, -hr * 1.4 + pitchPx, hr * 2.8, hr * 1.4);
  ctx.fillStyle = "#7a5230"; ctx.fillRect(-hr * 1.4, pitchPx, hr * 2.8, hr * 1.4);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-hr * 1.4, pitchPx); ctx.lineTo(hr * 1.4, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.strokeStyle = "#8a94a3"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.55, hy); ctx.lineTo(hx - hr * 0.16, hy);
  ctx.moveTo(hx + hr * 0.16, hy); ctx.lineTo(hx + hr * 0.55, hy);
  ctx.stroke();
  // Yoke that moves with the stick
  const yokeX = w / 2 + plane.roll * w * 0.03;
  const yokeY = h * 0.955 - plane.pitch * h * 0.05;
  ctx.strokeStyle = "#0d0f12"; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(yokeX - w * 0.045, yokeY - h * 0.02);
  ctx.quadraticCurveTo(yokeX, yokeY + h * 0.025, yokeX + w * 0.045, yokeY - h * 0.02);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(yokeX, yokeY + h * 0.012, 5, 0, Math.PI * 2); ctx.fill();
  // Gear + flap indicator lamps
  ctx.font = "800 11px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = plane.gearDown ? "#2ee66b" : "#3a434f";
  ctx.beginPath(); ctx.arc(w * 0.17, gy - 8, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#aeb9c6"; ctx.fillText("GEAR", w * 0.17, gy + 16);
  ctx.fillStyle = plane.flaps ? "#ffd166" : "#3a434f";
  ctx.beginPath(); ctx.arc(w * 0.17, gy + 34, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#aeb9c6"; ctx.fillText("FLAP", w * 0.17, gy + 58);
  void time;
}
