"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Lib = require("../assets/lib.js");

test("normalizeSettings fills every field from defaults", () => {
  assert.deepEqual(Lib.normalizeSettings(null), Lib.DEFAULTS);
  assert.deepEqual(Lib.normalizeSettings("nope"), Lib.DEFAULTS);
});

test("normalizeSettings keeps valid values and drops invalid ones", () => {
  const s = Lib.normalizeSettings({ face: "segment", rotateMinutes: 15, segColor: "cyan", units: "C", nightDim: 50,
    location: { name: "Kansas City", region: "Missouri", lat: 39.1, lon: -94.58 } });
  assert.deepEqual(s, { face: "segment", rotateMinutes: 15, segColor: "cyan", units: "C", nightDim: 50,
    location: { name: "Kansas City", region: "Missouri", lat: 39.1, lon: -94.58 } });
  const bad = Lib.normalizeSettings({ face: "nope", rotateMinutes: 7, segColor: "pink", units: "K", nightDim: 45,
    location: { name: "X", lat: 200, lon: 0 } });
  assert.deepEqual(bad, Lib.DEFAULTS);
});

test("faceAt returns the chosen face when rotation is off", () => {
  assert.equal(Lib.faceAt({ face: "words", rotateMinutes: 0 }, new Date()), "words");
});

test("faceAt moves to the next face each rotation period", () => {
  const s = { face: "almanac", rotateMinutes: 60 };
  const a = Lib.faceAt(s, new Date(3600000 * 100));
  const b = Lib.faceAt(s, new Date(3600000 * 101));
  const ids = Lib.FACES.map((f) => f[0]);
  assert.equal((ids.indexOf(a) + 1) % ids.length, ids.indexOf(b));
});

test("condition never returns a bare code", () => {
  assert.deepEqual(Lib.condition(3, true), { label: "Overcast", kind: "cloud" });
  assert.deepEqual(Lib.condition(0, false), { label: "Clear", kind: "night" });
  assert.deepEqual(Lib.condition(1234, true), { label: "", kind: "cloud" });
});

test("phrase reads the time to the nearest five minutes", () => {
  assert.deepEqual(Lib.phrase(16, 10).slice(1), ["ten", "past", "four", "in the afternoon"]);
  assert.deepEqual(Lib.phrase(16, 8).slice(1), ["ten", "past", "four", "in the afternoon"]);
  assert.deepEqual(Lib.phrase(9, 44).slice(1), ["quarter", "to", "ten", "in the morning"]);
  assert.deepEqual(Lib.phrase(11, 59).slice(1), ["noon"]);
  assert.deepEqual(Lib.phrase(0, 1).slice(1), ["midnight"]);
  assert.deepEqual(Lib.phrase(20, 30).slice(1), ["half", "past", "eight", "in the evening"]);
  assert.deepEqual(Lib.phrase(11, 35).slice(1), ["twenty-five", "to", "twelve", "in the morning"]);
  assert.deepEqual(Lib.phrase(16, 45).slice(1), ["quarter", "to", "five", "in the afternoon"]);
  assert.deepEqual(Lib.phrase(16, 58).slice(1), ["five", "o'clock", "in the afternoon"]);
});

test("phrase leads with a word that matches how far the time is from the rounded five minutes", () => {
  const seen = new Set();
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m++) {
      const lead = Lib.phrase(h, m)[0], off = m - Math.round(m / 5) * 5;
      assert.ok(Lib.LEADS[off].includes(lead), `${h}:${m} led with ${lead}`);
      seen.add(off + lead);
    }
  }
  for (const off of Object.keys(Lib.LEADS)) for (const lead of Lib.LEADS[off]) assert.ok(seen.has(off + lead), `${lead} never used for offset ${off}`);
});

test("forecastUrl asks for Fahrenheit only in F", () => {
  assert.match(Lib.forecastUrl(1, 2, "F"), /temperature_unit=fahrenheit/);
  assert.doesNotMatch(Lib.forecastUrl(1, 2, "C"), /temperature_unit/);
});

test("parseForecast reads current and daily values", () => {
  const wx = Lib.parseForecast({
    current: { temperature_2m: 47.2, weather_code: 3, is_day: 1, cloud_cover: 91 },
    daily: { time: ["2026-12-16"], temperature_2m_max: [50], temperature_2m_min: [30], weather_code: [3],
      sunrise: ["2026-12-16T07:30"], sunset: ["2026-12-16T16:57"] }
  });
  assert.equal(wx.temp, 47.2);
  assert.equal(wx.isDay, true);
  assert.equal(wx.cloud, 91);
  assert.equal(wx.days.length, 1);
  assert.equal(wx.sunset.getHours(), 16);
});

test("skyColors blends between stops and clamps at the ends", () => {
  assert.deepEqual(Lib.skyColors(-40), ["#03050b", "#070b16"]);
  assert.deepEqual(Lib.skyColors(60), ["#0e2a4c", "#3a6f9c"]);
  assert.equal(Lib.mix("#000000", "#ffffff", 0.5), "#808080");
});

test("phrase keeps one column of leads for a whole five-minute slot", () => {
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m++) {
      const r = Math.round(m / 5) * 5, exact = r === 60 ? Lib.phrase((h + 1) % 24, 0) : Lib.phrase(h, r);
      assert.equal(Lib.LEADS[m - r].indexOf(Lib.phrase(h, m)[0]), Lib.LEADS[0].indexOf(exact[0]), `${h}:${m}`);
    }
  }
});

test("nightShade is off by day and reaches the chosen dimming by civil dusk", () => {
  const s = { nightDim: 50 };
  assert.equal(Lib.nightShade(s, 10), 0);
  assert.equal(Lib.nightShade(s, 0), 0);
  assert.equal(Lib.nightShade(s, -3), .25);
  assert.equal(Lib.nightShade(s, -6), .5);
  assert.equal(Lib.nightShade(s, -40), .5);
  assert.equal(Lib.nightShade({ nightDim: 0 }, -40), 0);
});

test("madeUpDepartures gives distinct destinations at later times that fit the board", () => {
  let i = 0;
  const seq = [0, .1, 0, .2, .3, .4, .5, .6];
  const lines = Lib.madeUpDepartures(new Date(2027, 0, 1, 14, 52), 3, () => seq[i++ % seq.length]);
  assert.deepEqual(lines, ["DENVER     15:00", "PHOENIX    15:15", "BOSTON     15:35"]);
  lines.forEach(l => assert.equal(l.length, Lib.BOARD_W));
  const late = Lib.madeUpDepartures(new Date(2027, 0, 1, 11, 50), 1, () => 0);
  assert.deepEqual(late, ["DENVER     12:00"]);
  assert.deepEqual(Lib.madeUpDepartures(new Date(2027, 0, 1, 23, 55), 1, () => 0), ["DENVER     00:05"]);
});

test("madeUpDepartures returns when fewer distinct cities fit than lines asked", () => {
  const lines = Lib.madeUpDepartures(new Date(2027, 0, 1, 9, 0), 4, Math.random, ["SAN FRANCISCO", "X", "Y"]);
  assert.equal(lines.length, 2);
});

test("localFlights finds the nearest airport and plausible destinations", () => {
  const airports = require("../assets/airports.js");
  const kc = Lib.localFlights(airports, 39.1, -94.58);
  assert.equal(kc.code, "MCI");
  assert.ok(kc.cities.includes("DENVER") && kc.cities.includes("CHICAGO"));
  assert.ok(!kc.cities.includes("KANSAS CITY") && !kc.cities.includes("TOKYO"));
  assert.ok(kc.cities.every(c => c.length <= 10), "a city name would be cut");
  assert.equal(Lib.localFlights([], 0, 0).code, "");
});

test("words is usually the plain phrase and holds each choice for a five-minute slot", () => {
  let plain = 0, total = 0;
  for (let mi = 0; mi < 7 * 1440; mi++) {
    const d = new Date(2027, 1, 1, 0, mi);
    total++;
    if (Lib.words(d).phrase.join() === Lib.phrase(d.getHours(), d.getMinutes()).join()) plain++;
  }
  assert.ok(plain / total > 0.8 && plain / total < 0.95, `plain share ${plain / total}`);
  assert.deepEqual(Lib.words(new Date(2027, 1, 3, 14, 41)), Lib.words(new Date(2027, 1, 3, 14, 41, 50)));
});

test("words marks the new year without naming other holidays", () => {
  assert.deepEqual(Lib.words(new Date(2027, 11, 31, 23, 57)), { phrase: ["Almost", "a new year", "get ready"], showClock: false });
  assert.deepEqual(Lib.words(new Date(2028, 0, 1, 0, 10)), { phrase: ["Happy", "New Year", "everyone"], showClock: true });
  assert.equal(Lib.words(new Date(2027, 11, 31, 21, 3)).phrase.at(-1), "on New Year's Eve");
});

test("every hour has a playful special with a lead, a lit middle and a tail", () => {
  for (let h = 0; h < 24; h++) assert.ok(Lib.AT_HOURS.some(s => (s[0] <= s[1] ? h >= s[0] && h < s[1] : h >= s[0] || h < s[1])), `none at ${h}`);
  for (const s of Lib.AT_HOURS) assert.equal(s[2].length, 3, s[2].join(" "));
});

test("words shows the clock whenever the phrase doesn't tell the time, and never pairs a precise lead with a vague tail", () => {
  const vague = ["or thereabouts", "give or take", "ish", "if the clock is right", "by my reckoning", "more or less"];
  for (let mi = 0; mi < 14 * 1440; mi++) {
    const w = Lib.words(new Date(2027, 2, 1, 0, mi));
    if (Lib.AT_HOURS.some(s => s[2].join(" ") === w.phrase.join(" "))) assert.ok(w.showClock, w.phrase.join(" "));
    if (["Exactly", "Right at"].includes(w.phrase[0])) assert.ok(!vague.includes(w.phrase.at(-1)), w.phrase.join(" "));
  }
});

test("no playful phrase shows more than about once a day", () => {
  const seen = new Map();
  for (let d = 0; d < 365; d++) for (let slot = 0; slot < 288; slot++) {
    const w = Lib.words(new Date(2027, 0, 1 + d, 0, slot * 5));
    if (w.showClock) seen.set(w.phrase.join(" "), (seen.get(w.phrase.join(" ")) || 0) + 1);
  }
  for (const [p, n] of seen) assert.ok(n / 365 <= 1, `${p} shows ${(n / 365).toFixed(2)} times a day`);
});

test("words shows the clock for a known hour-of-day phrase", () => {
  assert.deepEqual(Lib.words(new Date(2027, 0, 1, 10, 45)), { phrase: ["A fine time for", "elevenses", "apparently"], showClock: true });
});
