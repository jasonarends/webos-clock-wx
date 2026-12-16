"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Astro = require("../assets/astro.js");

const KC = [39.0997, -94.5786];

test("moon phase is near 0.5 at the 2024-01-25 full moon", () => {
  const m = Astro.moon(new Date("2024-01-25T17:54:00Z"), ...KC);
  assert.ok(Math.abs(m.phase - 0.5) < 0.02, `phase ${m.phase}`);
  assert.ok(m.fraction > 0.98, `fraction ${m.fraction}`);
});

test("moon phase is near 0 at the 2024-01-11 new moon", () => {
  const m = Astro.moon(new Date("2024-01-11T11:57:00Z"), ...KC);
  assert.ok(m.phase < 0.02 || m.phase > 0.98, `phase ${m.phase}`);
  assert.ok(m.fraction < 0.02, `fraction ${m.fraction}`);
});

test("moon is half lit and waxing at the 2024-01-18 first quarter", () => {
  const m = Astro.moon(new Date("2024-01-18T03:52:00Z"), ...KC);
  assert.ok(Math.abs(m.phase - 0.25) < 0.02, `phase ${m.phase}`);
  assert.ok(Math.abs(m.fraction - 0.5) < 0.03, `fraction ${m.fraction}`);
});

test("sun is overhead at noon on the equator at the March equinox", () => {
  const s = Astro.sun(new Date("2024-03-20T12:07:00Z"), 0, 0);
  assert.ok(s.alt > 88, `alt ${s.alt}`);
});

test("sun sits on the horizon at the published Kansas City sunset", () => {
  const s = Astro.sun(new Date("2026-12-16T22:57:00Z"), ...KC);
  assert.ok(Math.abs(s.alt + 0.83) < 0.5, `alt ${s.alt}`);
  assert.ok(s.az > 230 && s.az < 250, `az ${s.az}`);
});
