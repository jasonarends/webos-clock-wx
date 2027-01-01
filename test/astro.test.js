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

test("events name the 2027 equinoxes and solstices on their local day", () => {
  process.env.TZ = "America/Chicago";
  assert.deepEqual(Astro.events(new Date(2027, 2, 20, 12), 39), ["March equinox · day and night nearly equal"]);
  assert.deepEqual(Astro.events(new Date(2027, 5, 21, 12), 39), ["June solstice · longest day of the year"]);
  assert.deepEqual(Astro.events(new Date(2027, 5, 21, 12), -33), ["June solstice · longest night of the year"]);
  assert.deepEqual(Astro.events(new Date(2027, 8, 23, 12), 39), ["September equinox · day and night nearly equal"]);
  assert.deepEqual(Astro.events(new Date(2027, 11, 21, 12), 39), ["December solstice · longest night of the year"]);
  assert.deepEqual(Astro.events(new Date(2027, 11, 22, 12), 39), []);
});

test("events find every 2024 full moon on its local day and mark the supermoons", () => {
  process.env.TZ = "America/Chicago";
  const full = ["01-25T17:54", "02-24T12:30", "03-25T07:00", "04-23T23:49", "05-23T13:53", "06-22T01:08",
    "07-21T10:17", "08-19T18:26", "09-18T02:34", "10-17T11:26", "11-15T21:28", "12-15T09:02"];
  const notes = full.map(f => Astro.events(new Date(`2024-${f}Z`), 39).find(e => e.endsWith("moon tonight")));
  assert.deepEqual(notes, [...Array(7).fill("Full moon tonight"), ...Array(4).fill("Supermoon tonight"), "Full moon tonight"]);
});

test("events call the second full moon of a month a blue moon", () => {
  process.env.TZ = "America/Chicago";
  assert.deepEqual(Astro.events(new Date(2023, 7, 30, 21), 39), ["Super blue moon tonight"]);
  assert.deepEqual(Astro.events(new Date(2024, 0, 11, 20), 39), ["New moon tonight · dark skies for stargazing"]);
});

test("events note meteor shower peaks, skipping northern-only showers in the south", () => {
  process.env.TZ = "America/Chicago";
  assert.deepEqual(Astro.events(new Date(2027, 7, 12, 21), 39), ["Perseid meteor shower peaks tonight"]);
  assert.deepEqual(Astro.events(new Date(2027, 0, 3, 21), 39).includes("Quadrantid meteor shower peaks tonight"), true);
  assert.deepEqual(Astro.events(new Date(2027, 0, 3, 21), -33).includes("Quadrantid meteor shower peaks tonight"), false);
});

test("events put a meteor shower ahead of a new moon on the same night", () => {
  process.env.TZ = "America/Chicago";
  const notes = Astro.events(new Date(2027, 4, 6, 21), 39);
  assert.equal(notes[0], "Eta Aquariid meteor shower peaks tonight");
  assert.ok(notes.includes("New moon tonight · dark skies for stargazing"), notes.join());
});
