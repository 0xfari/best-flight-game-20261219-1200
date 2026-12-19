// physics.js — an arcade flight model with honest trade-offs: throttle feeds
// speed, climbing bleeds it, banking turns you, thin air and an empty tank
// both bite. Fuel and hull turn every sortie into decisions.

import { terrainHeight, AIRFIELD } from "./terrain.js";

export const STALL_SPEED = 26;
export const MAX_SPEED = 118;

export function newPlane() {
  return {
    x: 0, y: 165, z: -1150,       // on final for runway 36, heading north
    heading: 0, pitch: 0.02, roll: 0,
    speed: 62, throttle: 0.62,
    verticalSpeed: 0, turnRate: 0,
    fuel: 100, hull: 100,
    gearDown: true, flaps: false, lights: true,
    onGround: false, crashed: false, landed: false,
    propAngle: 0, cargoDropped: false,
  };
}

export function stepPlane(plane, input, dt, weather) {
  const stick = input.stick();
  // Throttle: Shift/Ctrl or R/F nudge, wheel steps, digits snap.
  if (input.down("shift", "r")) plane.throttle += dt * 0.55;
  if (input.down("control", "f")) plane.throttle -= dt * 0.55;
  if (input.hit("wheelup")) plane.throttle += 0.08;
  if (input.hit("wheeldown")) plane.throttle -= 0.08;
  for (let d = 0; d <= 9; d++) if (input.hit(String(d))) plane.throttle = d / 9;
  plane.throttle = Math.max(0, Math.min(1, plane.throttle));
  if (input.hit("g")) plane.gearDown = !plane.gearDown;
  if (input.hit("v")) plane.flaps = !plane.flaps;
  if (input.hit("l")) plane.lights = !plane.lights;

  const airDensity = Math.max(0.45, 1 - plane.y / 2600);
  const engine = plane.fuel > 0 ? plane.throttle : 0;
  plane.fuel = Math.max(0, plane.fuel - dt * (0.22 + engine * 1.15));

  // Attitude: stick rolls and pitches; the wing wants to level itself.
  const authority = Math.min(1, plane.speed / 55) * (plane.onGround ? 0.25 : 1);
  plane.roll += (stick.roll * 1.05 - plane.roll) * Math.min(1, dt * 3.2) * (0.4 + authority);
  if (!plane.onGround) {
    plane.pitch += stick.pitch * dt * 0.62 * authority;
    plane.pitch -= plane.pitch * dt * 0.55; // stability
    plane.pitch = Math.max(-0.62, Math.min(0.58, plane.pitch));
  } else {
    plane.pitch *= 1 - dt * 4;
    plane.roll *= 1 - dt * 4;
  }

  // Speed: thrust vs drag, gravity along the flight path, gear/flap drag.
  const thrust = engine * 30 * airDensity;
  const drag = plane.speed * plane.speed * 0.0026 + (plane.gearDown ? 1.6 : 0) + (plane.flaps ? 2.4 : 0);
  const gravityAlongPath = -Math.sin(plane.pitch) * 17;
  plane.speed += (thrust - drag + gravityAlongPath) * dt;
  if (input.down(" ")) plane.speed -= dt * 16; // wheel brakes / air brake
  plane.speed = Math.max(0, Math.min(MAX_SPEED, plane.speed));

  // Turn: bank angle makes the heading change; rudder Q/E helps at low speed.
  plane.turnRate = Math.tan(plane.roll) * 9.8 / Math.max(24, plane.speed);
  if (input.down("q")) plane.turnRate -= 0.14;
  if (input.down("e")) plane.turnRate += 0.14;
  if (!plane.onGround || plane.speed > 8) plane.heading += plane.turnRate * dt;

  // Wind gusts shove the airframe around, worst near the peaks.
  const gust = weather.gust * (0.4 + Math.min(1, plane.y / 500));
  plane.roll += Math.sin(weather.time * 1.7) * gust * dt * 0.35;
  plane.pitch += Math.cos(weather.time * 2.3) * gust * dt * 0.12;

  const stall = plane.speed < STALL_SPEED && !plane.onGround;
  const liftPitch = stall ? -0.34 : plane.pitch;
  const forwardX = Math.sin(plane.heading), forwardZ = Math.cos(plane.heading);
  const horizontal = plane.speed * Math.cos(liftPitch);
  plane.x += forwardX * horizontal * dt;
  plane.z += forwardZ * horizontal * dt;
  plane.verticalSpeed = plane.speed * Math.sin(liftPitch) - (stall ? 9 : 0);
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += dt * (6 + engine * 46);

  // Ground contact: runway, meadow, water and rock all answer differently.
  const ground = terrainHeight(plane.x, plane.z);
  const gearHeight = plane.gearDown ? 2.2 : 1.1;
  const onRunway = Math.abs(plane.x - AIRFIELD.x) < AIRFIELD.runwayHalfWidth + 4 &&
    Math.abs(plane.z - AIRFIELD.z) < AIRFIELD.runwayHalfLength + 30;
  if (plane.y <= ground + gearHeight) {
    const sink = -plane.verticalSpeed;
    const wasAirborne = !plane.onGround;
    plane.y = ground + gearHeight;
    plane.onGround = true;
    if (wasAirborne) {
      if (ground < 1) { plane.crashed = true; plane.hull = 0; }        // ditched
      else if (!plane.gearDown && plane.speed > 30) { plane.hull -= 55; }
      else if (sink > 9 || plane.speed > 78) { plane.hull -= 38; }
      else if (sink > 5.5) { plane.hull -= 14; }
      if (plane.hull <= 0) plane.crashed = true;
      if (onRunway && plane.gearDown && sink <= 9) plane.landed = true;
    }
    if (plane.speed < 4 && onRunway) plane.landed = true;
    plane.verticalSpeed = 0;
    // Rolling friction; rough ground drags much harder than tarmac.
    plane.speed = Math.max(0, plane.speed - dt * (onRunway ? 3.2 : 11));
    if (plane.throttle > 0.75 && plane.speed > 34) { plane.onGround = false; plane.y += 1.5; }
  } else if (plane.y > ground + gearHeight + 2.5) {
    plane.onGround = false;
  }
  plane.stalling = stall;
  plane.onRunway = onRunway;
  plane.groundBelow = ground;
  return plane;
}
