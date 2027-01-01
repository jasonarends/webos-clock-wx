var Faces = (function () {
  "use strict";

  var S = 'stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  var CLOUD = '<path ' + S + ' d="M8 30h22a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0-1 13z"/>';
  var ICONS = {
    clear: '<circle ' + S + ' cx="20" cy="20" r="7"/><path ' + S + ' d="M20 4v4M20 32v4M4 20h4M32 20h4M8.7 8.7l2.8 2.8M28.5 28.5l2.8 2.8M8.7 31.3l2.8-2.8M28.5 11.5l2.8-2.8"/>',
    night: '<path ' + S + ' d="M27 26A11 11 0 0 1 17 8a11 11 0 1 0 15 14 11 11 0 0 1-5 4z"/>',
    partly: '<circle ' + S + ' cx="14" cy="13" r="5"/><path ' + S + ' d="M14 3v2.5M4 13h2.5M6.9 5.9l1.8 1.8M21.1 5.9l-1.8 1.8"/><path ' + S + ' d="M12 33h18a7 7 0 0 0 0-14 9 9 0 0 0-17 3 5.5 5.5 0 0 0-1 11z"/>',
    cloud: CLOUD,
    fog: '<path ' + S + ' d="M6 14h28M4 21h32M8 28h24"/>',
    rain: '<g transform="translate(0,-5)">' + CLOUD + '</g><path ' + S + ' d="M13 30l-2 5M20 30l-2 5M27 30l-2 5"/>',
    snow: '<g transform="translate(0,-5)">' + CLOUD + '</g><path ' + S + ' d="M13 31v.1M20 34v.1M27 31v.1M16.5 36v.1M23.5 36v.1" stroke-width="3"/>',
    sleet: '<g transform="translate(0,-5)">' + CLOUD + '</g><path ' + S + ' d="M13 30l-2 5M27 30l-2 5"/><path ' + S + ' d="M20 33v.1" stroke-width="3"/>',
    storm: '<g transform="translate(0,-5)">' + CLOUD + '</g><path ' + S + ' d="M21 27l-4 6h6l-4 6"/>'
  };
  function icon(kind, style) {
    return '<span class="icon"' + (style ? ' style="' + style + '"' : '') + '><svg viewBox="0 0 40 40">' + (ICONS[kind] || ICONS.cloud) + '</svg></span>';
  }
  var FADE_MS = 3000, FADE_HOLD_MS = 1000, PIECE_MS = 700, SPREAD_MS = 1400, HOLD_MS = 300;
  var OFF_MS = 30, ON_MS = 50, FLICKER_MS = 160, FAIL_SPREAD_MS = 1200, FLICKER_EVERY_MS = [20000, 60000], FLICKER_SHARE = .8, FAILING_SHARE = 1 / 3;
  var HAIRLINE_PIECE_MS = 2000, GHOST_CHANCE = 1 / 20, GHOST_MS = 6000, GHOST_TRIES = 20;
  var GHOSTS = ["?", "&", "%", "∞", "§", "★", "♪", "👻", "🐈", "🌙", "🦉", "👁", "🍀", "🔑", "🎈", "☕", "🪐", "🌵", "🐙"];
  var DRIP_CHANCE = 1 / 15, DRIP_RUN_MS = 2600, DRIP_HOLD_MS = 1500, DRIP_DRY_MS = 4000;
  var JACKPOT_CHANCE = 1 / 40, JACKPOT_MS = 1800, JACKPOT_STAGGER_MS = 500, JACKPOT_HOLD_MS = 2500;
  var STUCK_CHANCE = 1 / 20, STUCK_MS = 4000, STUCK_TWITCH_MS = 350, CATCHUP_MS = 700;
  var SWEEP_CHANCE = 1 / 45, SWEEP_LEG_MS = 2200, SHINE_MS = 2600;
  var FLAP_MS = 1900, EGG_HOLD_MS = 9000, DEPARTURES_CHANCE = 1 / 8, NUMBERS_CHANCE = 1 / 300;
  var INK_ERASE_MS = 900, INK_DRAW_MS = 1400, INK_SPREAD_MS = 800, ROLL_MS = 1800, ROLL_SPREAD_MS = 800;

  function stagger(ms) { return Math.round(Math.random() * ms); }

  function fadeEach(nodes, opacity, pieceMs) {
    [].forEach.call(nodes, function (n) {
      n.style.transition = "opacity " + (pieceMs || PIECE_MS) + "ms ease-in-out " + stagger(SPREAD_MS) + "ms";
      n.style.opacity = opacity;
    });
  }

  function hideNow(nodes) {
    [].forEach.call(nodes, function (n) { n.style.transition = "none"; n.style.opacity = 0; });
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function dateStr(d) { return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); }
  function fmtTime(d) { return d ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "--"; }

  var INK = {
    "0": "M30 5C56 5 56 95 30 95C4 95 4 5 30 5",
    "1": "M16 24L34 6V95",
    "2": "M8 28C8 0 54 0 52 30C50 54 8 70 8 95H54",
    "3": "M8 16C20 0 52 2 50 26C48 44 30 48 24 48C46 48 56 64 52 78C44 100 12 98 6 84",
    "4": "M40 95V5L4 68H56",
    "5": "M50 6H14L10 46C24 36 52 38 52 66C52 96 16 100 6 84",
    "6": "M46 8C30 2 8 20 8 60C8 90 30 96 40 94C56 90 56 56 32 54C18 54 8 64 8 72",
    "7": "M6 6H54L22 95",
    "8": "M30 48C8 46 10 6 30 6C50 6 52 46 30 48C4 50 6 95 30 95C54 95 56 50 30 48",
    "9": "M52 40C52 64 30 66 22 60C6 50 10 8 32 6C52 4 54 30 52 50C50 80 34 96 14 92",
    ":": "M30 34V34.1M30 70V70.1"
  };

  var SEGS = { 0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg",
    "-": "g", " ": "", "°": "abfg", F: "aefg", C: "adef" };
  function segDigit(ch, x, sc) {
    var on = SEGS[ch] || "", t = 12, L = 60, out = "";
    var shapes = {
      a: [t, 0, L, t], g: [t, L + t, L, t], d: [t, 2 * L + 2 * t, L, t],
      f: [0, t, t, L], b: [L + t, t, t, L], e: [0, L + 2 * t, t, L], c: [L + t, L + 2 * t, t, L]
    };
    for (var k in shapes) {
      var s = shapes[k];
      out += '<rect class="seg ' + (on.indexOf(k) < 0 ? "off" : "") + '" x="' + (x + s[0] * sc) + '" y="' + (s[1] * sc) + '" width="' + (s[2] * sc) +
        '" height="' + (s[3] * sc) + '" rx="' + (5 * sc) + '" transform="skewX(-6)"/>';
    }
    return out;
  }
  function segText(str, sc) {
    var x = 0, out = "";
    for (var i = 0; i < str.length; i++) {
      var c = str[i];
      if (c === ":") {
        out += '<g><circle class="seg" cx="' + (x + 10 * sc) + '" cy="' + (48 * sc) + '" r="' + (7 * sc) + '"/><circle class="seg" cx="' + (x + 6 * sc) + '" cy="' + (100 * sc) + '" r="' + (7 * sc) + '"/></g>';
        x += 34 * sc; continue;
      }
      if (c === "°") { out += '<g>' + segDigit(c, x, sc * .5) + '</g>'; x += 55 * sc; continue; }
      out += '<g>' + segDigit(c, x, sc) + '</g>'; x += 100 * sc;
    }
    return '<svg width="' + (x + 20) + '" height="' + (150 * sc) + '">' + out + '</svg>';
  }

  function moonSvg(phase, r) {
    var k = Math.cos(2 * Math.PI * phase), waxing = phase < .5, rx = Math.abs(k) * r;
    var outer = waxing ? 1 : 0, term = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    var lit = "M0," + (-r) + "A" + r + "," + r + " 0 0 " + outer + " 0," + r + "A" + rx + "," + r + " 0 0 " + term + " 0," + (-r) + "Z";
    return '<svg viewBox="' + (-r - 2) + ' ' + (-r - 2) + ' ' + (2 * r + 4) + ' ' + (2 * r + 4) + '"><circle r="' + r +
      '" fill="#9aa3b5" fill-opacity=".10"/><path d="' + lit + '" fill="#e9ecf2"/></svg>';
  }

  var METEOR_EVERY_S = 600, UFO_EVERY_S = 2 * 3600, BIRDS_EVERY_S = 45 * 60;
  var UFO_HOVER = 180, UFO_FLASH = 18, UFO_LIGHT_STEP = 7.5, UFO_ACCEL = 60;
  var WET = { rain: 1, storm: 1, snow: 1, sleet: 1 };

  function shootingStar() {
    var dir = Math.random() < .5 ? -1 : 1, v = 9 + Math.random() * 6;
    return { type: "meteor", x: 300 + Math.random() * 1320, y: 40 + Math.random() * 300, vx: dir * v * .8, vy: v * .45, age: 0, life: 50 + Math.random() * 20 };
  }

  function saucer() {
    var dir = Math.random() < .5 ? -1 : 1;
    return { type: "ufo", dir: dir, x: dir > 0 ? -120 : 2040, y: 160 + Math.random() * 220, t: 0, stopAt: 500 + Math.random() * 920, held: 0, leaving: 0, lit: 0 };
  }

  function flock() {
    var dir = Math.random() < .5 ? -1 : 1, n = Math.random() < .35 ? 1 : 3 + Math.floor(Math.random() * 7), y = 220 + Math.random() * 200, birds = [];
    for (var i = 0; i < n; i++) {
      var row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      birds.push({ dx: -dir * row * (60 + Math.random() * 14), dy: side * row * (34 + Math.random() * 10), p: Math.random() * 6.28, z: .7 + Math.random() * .5 });
    }
    return { type: "birds", dir: dir, x: dir > 0 ? -80 : 2000, y: y, v: 2.2 + Math.random(), birds: birds };
  }

  function drawMeteor(cx, m) {
    var a = Math.sin(Math.PI * m.age / m.life), tx = m.x - m.vx * 18, ty = m.y - m.vy * 18;
    var g = cx.createLinearGradient(m.x, m.y, tx, ty);
    g.addColorStop(0, "rgba(255,255,255," + (.9 * a).toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,255,255,0)");
    cx.strokeStyle = g; cx.lineWidth = 3; cx.lineCap = "round";
    cx.beginPath(); cx.moveTo(m.x, m.y); cx.lineTo(tx, ty); cx.stroke();
    glow(cx, m.x, m.y, 10, "255,255,255", .6 * a);
  }

  function glow(cx, x, y, r, color, a) {
    var g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + color + "," + a.toFixed(3) + ")");
    g.addColorStop(1, "rgba(" + color + ",0)");
    cx.fillStyle = g; cx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function drawUfo(cx, u, kind, flash) {
    if (flash) u.lit = UFO_FLASH;
    var x = u.x, y = u.y + Math.sin(u.t * .05) * 6, fog = kind === "fog", wet = WET[kind];
    var hull = fog ? 0 : kind === "storm" ? .9 * u.lit / UFO_FLASH : wet ? .55 : kind === "cloud" ? .35 : kind === "partly" ? .6 : .85;
    var step = Math.floor(u.t / UFO_LIGHT_STEP), beam = u.held > 0 ? Math.sin(Math.PI * u.held / UFO_HOVER) : 0;
    var lights = ["255,80,80", "255,220,120", "120,220,255", "160,255,160", "255,140,255", "255,255,255"];
    if (beam > 0) {
      var bm = cx.createLinearGradient(x, y, x, y + 420);
      bm.addColorStop(0, "rgba(190,230,255," + ((wet || fog ? .10 : .16) * beam).toFixed(3) + ")"); bm.addColorStop(1, "rgba(190,230,255,0)");
      cx.fillStyle = bm; cx.beginPath(); cx.moveTo(x - 22, y + 10); cx.lineTo(x + 22, y + 10); cx.lineTo(x + 110, y + 420); cx.lineTo(x - 110, y + 420); cx.closePath(); cx.fill();
    }
    if (hull) {
      cx.fillStyle = "rgba(150,165,185," + (hull * .8).toFixed(3) + ")";
      cx.beginPath(); cx.ellipse(x, y - 10, 24, 16, 0, Math.PI, 0); cx.fill();
      cx.fillStyle = "rgba(55,60,72," + hull.toFixed(3) + ")";
      cx.beginPath(); cx.ellipse(x, y, 70, 14, 0, 0, 6.28); cx.fill();
    }
    for (var i = 0; i < 6; i++) {
      var on = kind === "storm" ? (step * 7 + i * 13) % 10 < 7 : (step + i) % 3 !== 0;
      if (!on) continue;
      var lx = x - 50 + i * 20, r = fog ? 46 : wet || kind === "cloud" ? 18 : 9;
      glow(cx, lx, y + 3, r, lights[i], fog ? .28 : wet ? .45 : kind === "cloud" ? .5 : .9);
    }
  }

  function drawBirds(cx, f) {
    cx.strokeStyle = "rgba(200,208,225,.7)"; cx.lineWidth = 4; cx.lineCap = "round";
    f.birds.forEach(function (b) {
      var x = f.x + b.dx, y = f.y + b.dy, w = 16 * b.z, lift = Math.sin(b.p) * 10 * b.z;
      cx.beginPath();
      cx.moveTo(x - w, y - lift); cx.quadraticCurveTo(x - w * .4, y - 6 * b.z, x, y);
      cx.quadraticCurveTo(x + w * .4, y - 6 * b.z, x + w, y - lift);
      cx.stroke();
    });
  }

  var SKY_EVENTS = { meteor: shootingStar, ufo: saucer, birds: flock };

  function makeFx(cv, cloudFrac, sunAlt) {
    var cx = cv.getContext("2d"), pts = [], kind = "", raf = 0, last = 0, events = [];
    cv.width = 1920; cv.height = 1080;
    function spawn(type) {
      if (events.some(function (e) { return e.type === type && type !== "meteor"; })) return;
      if (SKY_EVENTS[type]) events.push(SKY_EVENTS[type]());
    }
    function chance(everyS, dtMs) { return Math.random() < dtMs / 1000 / everyS; }
    function runEvents(dt, dtMs, flash) {
      var alt = sunAlt();
      if (kind === "night" && chance(METEOR_EVERY_S, dtMs)) spawn("meteor");
      if (alt < -6 && chance(UFO_EVERY_S, dtMs)) spawn("ufo");
      if (alt > 2 && !WET[kind] && kind !== "fog" && chance(BIRDS_EVERY_S, dtMs)) spawn("birds");
      events = events.filter(function (e) {
        if (e.type === "meteor") {
          e.x += e.vx * dt; e.y += e.vy * dt; e.age += dt;
          drawMeteor(cx, e);
          return e.age < e.life;
        }
        if (e.type === "ufo") {
          e.t += dt;
          if (e.lit > 0) e.lit = Math.max(e.lit - dt, 0);
          if (e.held > 0) e.held -= dt;
          else if (e.stopAt !== null && (e.dir > 0 ? e.x >= e.stopAt : e.x <= e.stopAt)) { e.held = UFO_HOVER; e.stopAt = null; }
          else {
            if (e.stopAt === null) e.leaving = Math.min(e.leaving + dt, UFO_ACCEL);
            e.x += e.dir * (3 + 6 * e.leaving / UFO_ACCEL) * dt;
          }
          drawUfo(cx, e, kind, flash);
          return e.x > -200 && e.x < 2120;
        }
        e.x += e.dir * e.v * dt;
        e.birds.forEach(function (b) { b.p += .35 * dt; });
        drawBirds(cx, e);
        return e.x > -400 && e.x < 2320;
      });
    }
    function seed(k) {
      kind = k; pts = [];
      var n = k === "rain" || k === "storm" ? 160 : k === "snow" || k === "sleet" ? 140 : k === "night" ? 220 : k === "fog" ? 7 : k === "clear" ? 0 : 9;
      for (var i = 0; i < n; i++) pts.push({ x: Math.random() * 1920, y: Math.random() * 1080, z: .3 + Math.random() * .7, p: Math.random() * 6.28 });
    }
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      if (ts - last < 33) return;
      var dtMs = Math.min(ts - last, 100), dt = dtMs / 16.7, i, q, flash = kind === "storm" && Math.random() < .004;
      last = ts;
      cx.clearRect(0, 0, 1920, 1080);
      runEvents(dt, dtMs, flash);
      if (kind === "rain" || kind === "storm") {
        cx.strokeStyle = "rgba(160,190,230,.28)"; cx.lineWidth = 1.5; cx.beginPath();
        for (i = 0; i < pts.length; i++) {
          q = pts[i]; q.y += 14 * q.z * dt; q.x -= 3 * q.z * dt;
          if (q.y > 1080) { q.y = -30; q.x = Math.random() * 2100; }
          cx.moveTo(q.x, q.y); cx.lineTo(q.x - 6 * q.z, q.y + 26 * q.z);
        }
        cx.stroke();
        if (flash) { cx.fillStyle = "rgba(200,210,255,.10)"; cx.fillRect(0, 0, 1920, 1080); }
      } else if (kind === "snow" || kind === "sleet") {
        cx.fillStyle = "rgba(235,240,255,.55)";
        for (i = 0; i < pts.length; i++) {
          q = pts[i]; q.p += .02 * dt; q.y += 1.2 * q.z * dt; q.x += Math.sin(q.p) * .6 * dt;
          if (q.y > 1090) { q.y = -10; q.x = Math.random() * 1920; }
          cx.beginPath(); cx.arc(q.x, q.y, 2.6 * q.z, 0, 6.28); cx.fill();
        }
      } else if (kind === "night") {
        for (i = 0; i < pts.length; i++) {
          q = pts[i]; q.p += .015 * dt;
          cx.fillStyle = "rgba(255,255,255," + (.12 + .25 * q.z * (.5 + .5 * Math.sin(q.p))) + ")";
          cx.fillRect(q.x, q.y * .72, 2 * q.z, 2 * q.z);
        }
      } else if (kind !== "clear") {
        for (i = 0; i < pts.length; i++) {
          q = pts[i]; q.x += .25 * q.z * dt;
          if (q.x > 2300) q.x = -500;
          var r = kind === "fog" ? 900 : 380 * q.z + 200, y = kind === "fog" ? 300 + i * 120 : q.y * .65;
          var gg = cx.createRadialGradient(q.x, y, 0, q.x, y, r);
          gg.addColorStop(0, "rgba(150,160,180," + (kind === "fog" ? .09 : .07 + .05 * cloudFrac()) + ")");
          gg.addColorStop(1, "rgba(150,160,180,0)");
          cx.fillStyle = gg; cx.fillRect(q.x - r, y - r, 2 * r, 2 * r);
        }
      }
    }
    raf = requestAnimationFrame(frame);
    return { seed: seed, spawn: spawn, kind: function () { return kind; }, stop: function () { cancelAnimationFrame(raf); } };
  }

  /**
   * Returns a running clock face.
   *
   * @param {string} name A face id from Lib.FACES.
   * @param {{face: Element, bg: Element, state: Object}} env The face and background layers, and the
   *     shared state with `settings`, `wx` (null until the first forecast), `lat` and `lon`.
   * @return {{tick: function(Object), wx: function(), stop: (function()|undefined), driftScale: (number|undefined), anchorY: (number|undefined),
   *     exit: (function(): number|undefined), enter: (function(): number|undefined)}} When the face has `exit` and `enter`, its
   *     minute shift against burn-in runs `exit`, jumps the face once the returned milliseconds pass, then runs `enter`, which
   *     returns how long it takes. Without them, the face slides.
   */
  function create(name, env) {
    var st = env.state, set = st.settings;
    var unit = set.units, city = set.location ? esc(set.location.name) : "";

    function el(html) { env.face.innerHTML = html; return env.face; }
    function bg(html) { env.bg.innerHTML = html || ""; return env.bg; }
    function wxInfo() {
      var wx = st.wx;
      if (!wx) return { t: "--", cond: set.location ? "" : "Choose a city in Clock & WX", kind: "cloud", hi: "--", lo: "--" };
      var c = Lib.condition(wx.code, wx.isDay);
      return { t: Math.round(wx.temp), cond: c.label, kind: c.kind, hi: Math.round(wx.hi), lo: Math.round(wx.lo) };
    }
    function sunAlt() { return Astro.sun(new Date(), st.lat, st.lon).alt; }
    function cloudFrac() { return st.wx && st.wx.cloud !== undefined ? st.wx.cloud / 100 : .5; }
    function paintSky(skyEl, bottomPct, bright) {
      var c = Lib.skyColors(Astro.sun(new Date(), st.lat, st.lon).alt), cl = cloudFrac();
      skyEl.style.background = "linear-gradient(180deg," + c[0] + " 0%," + c[1] + " " + bottomPct + "%)";
      skyEl.style.filter = "saturate(" + (1 - .9 * cl).toFixed(2) + ") brightness(" + (bright - .2 * cl).toFixed(2) + ")";
    }
    function sep() { return '<span class="sep"></span>'; }
    function all(sel) { return env.face.querySelectorAll(sel); }
    function scatterMove(sel, pieceMs) {
      return {
        exit: function () { fadeEach(all(sel), 0, pieceMs); return pieceMs + SPREAD_MS + HOLD_MS; },
        enter: function () { var back = all(sel); hideNow(back); void env.face.offsetWidth; fadeEach(back, "", pieceMs); return pieceMs + SPREAD_MS; }
      };
    }
    var eggTimers = [];
    function later(ms, fn) {
      var id = setTimeout(function () { eggTimers.splice(eggTimers.indexOf(id), 1); fn(); }, ms);
      eggTimers.push(id);
    }
    function rarely(p, second, chance, fn) { if (p.s === second && Math.random() < chance) fn(); }
    function restart(node, cls) { node.classList.remove(cls); void node.getBoundingClientRect(); node.classList.add(cls); }
    function fadeMove() {
      function to(opacity) { env.face.style.transition = "opacity " + FADE_MS + "ms ease-in-out"; env.face.style.opacity = opacity; }
      return {
        exit: function () { to(0); return FADE_MS + FADE_HOLD_MS; },
        enter: function () { to(1); return FADE_MS; }
      };
    }

    var faces = {};

    faces.hairline = function () {
      var f = el('<div class="hairline"><div class="time"></div><div class="wx"></div></div>');
      var tEl = f.querySelector(".time"), last = "", mv = scatterMove(".ch, .ap, .wx > *", HAIRLINE_PIECE_MS);
      var drawable = null;
      function drawableGhosts() {
        if (drawable) return drawable;
        var cv = document.createElement("canvas"), cx = cv.getContext("2d");
        cv.width = cv.height = 48;
        function print(ch) {
          cx.clearRect(0, 0, 48, 48);
          cx.font = "40px Jost, sans-serif"; cx.textBaseline = "top"; cx.fillStyle = "#fff";
          cx.fillText(ch, 4, 4);
          return [].join.call(cx.getImageData(0, 0, 48, 48).data);
        }
        var missing = print("\uDBFF\uDFFD"), blank = print(" ");
        drawable = GHOSTS.filter(function (ch) { var p = print(ch); return p !== missing && p !== blank; });
        return drawable;
      }
      function ghost() {
        var glyphs = drawableGhosts();
        if (!glyphs.length) return;
        var box = env.bg.getBoundingClientRect(), face = env.face.getBoundingClientRect(), size = box.height * .2;
        for (var i = 0; i < GHOST_TRIES; i++) {
          var x = box.left + size + Math.random() * (box.width - 2 * size), y = box.top + size + Math.random() * (box.height - 2 * size);
          if (x + size < face.left || x - size > face.right || y + size < face.top || y - size > face.bottom) break;
        }
        if (i === GHOST_TRIES) return;
        var g = document.createElement("span");
        g.className = "ghost";
        g.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        g.style.left = (x - box.left) / box.width * 100 + "%";
        g.style.top = (y - box.top) / box.height * 100 + "%";
        g.style.animationDuration = GHOST_MS + "ms";
        env.bg.appendChild(g);
        later(GHOST_MS, function () { g.remove(); });
      }
      return {
        exit: mv.exit,
        enter: mv.enter,
        egg: ghost,
        tick: function (p) {
          rarely(p, 12, GHOST_CHANCE, ghost);
          var s = p.h12 + ":" + p.mm;
          if (s === last) return;
          var html = "";
          for (var i = 0; i < s.length; i++) {
            var changed = last.length !== s.length || last[i] !== s[i];
            html += '<span class="ch' + (changed ? ' in" style="animation-delay:' + (i * 0.14) + 's' : '') + '">' + s[i] + '</span>';
          }
          tEl.innerHTML = html + '<span class="ap">' + p.ap + '</span>';
          last = s;
        },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wx").innerHTML = icon(w.kind) + '<span>' + w.t + '°</span>' + sep() + '<span class="wx-cond">' + w.cond + '</span>' +
            (city ? sep() + '<span>' + city + '</span>' : '');
        }
      };
    };

    faces.ink = function () {
      var f = el('<div class="ink"><svg class="digits"></svg><div class="side"></div></div>');
      var svg = f.querySelector("svg"), last = "";
      function strokes(cls) {
        [].forEach.call(svg.querySelectorAll("g:not(.drip)"), function (g) {
          g.firstChild.style.animationDelay = stagger(INK_SPREAD_MS) + "ms";
          g.firstChild.style.animationDuration = (cls === "erase" ? INK_ERASE_MS : INK_DRAW_MS) + "ms";
          g.setAttribute("class", cls);
        });
      }
      function drip() {
        var digits = [].filter.call(svg.querySelectorAll("g:not(.drip)"), function (g) { return g.firstChild.getAttribute("d") !== INK[":"]; });
        if (!digits.length) return;
        var g = digits[Math.floor(Math.random() * digits.length)], path = g.firstChild, len = path.getTotalLength(), low = [];
        for (var i = 0; i <= 40; i++) { var pt = path.getPointAtLength(len * i / 40); if (pt.y > 55) low.push(pt); }
        if (!low.length) return;
        var at = low[Math.floor(Math.random() * low.length)], run = 24 + Math.random() * 24, dx = g.transform.baseVal.consolidate().matrix.e;
        var d = document.createElementNS("http://www.w3.org/2000/svg", "g");
        d.setAttribute("class", "drip");
        d.setAttribute("transform", "translate(" + (at.x + dx) + "," + at.y + ")");
        d.style.setProperty("--run", run + "px");
        d.style.setProperty("--run-ms", DRIP_RUN_MS + "ms");
        d.innerHTML = '<path pathLength="1" d="M0 0V' + run + '"/><circle r="5"/>';
        svg.appendChild(d);
        later(DRIP_RUN_MS + DRIP_HOLD_MS, function () { d.style.transition = "opacity " + DRIP_DRY_MS + "ms"; d.style.opacity = 0; });
        later(DRIP_RUN_MS + DRIP_HOLD_MS + DRIP_DRY_MS, function () { d.remove(); });
      }
      var face = {
        egg: drip,
        exit: function () {
          [].forEach.call(svg.querySelectorAll(".drip"), function (d) { d.remove(); });
          strokes("erase");
          fadeEach(all(".side > div"), 0);
          return Math.max(INK_ERASE_MS + INK_SPREAD_MS, PIECE_MS + SPREAD_MS) + HOLD_MS;
        },
        enter: function () {
          strokes("");
          hideNow(all(".side > div"));
          void svg.getBoundingClientRect();
          strokes("draw");
          fadeEach(all(".side > div"), "");
          return Math.max(INK_DRAW_MS + INK_SPREAD_MS, PIECE_MS + SPREAD_MS);
        },
        tick: function (p) {
          rarely(p, 40, DRIP_CHANCE, drip);
          var s = p.h12 + ":" + p.mm;
          if (s === last) return;
          var x = 0, out = "";
          for (var i = 0; i < s.length; i++) {
            var changed = last.length !== s.length || last[i] !== s[i], w = s[i] === ":" ? 40 : 68;
            out += '<g transform="translate(' + (x - (s[i] === ":" ? 10 : 0)) + ',0)"' + (changed ? ' class="draw"' : '') +
              '><path pathLength="1" style="animation-delay:' + (i * 0.25) + 's" d="' + INK[s[i]] + '"/></g>';
            x += w;
          }
          svg.setAttribute("viewBox", "-6 -6 " + (x + 6) + " 112");
          svg.setAttribute("width", (x + 6) * 2.3);
          svg.innerHTML = out;
          last = s;
          face.wx();
        },
        wx: function () {
          var w = wxInfo(), p = Lib.clockParts(new Date());
          f.querySelector(".side").innerHTML = '<div>' + p.ap + (city ? ' · ' + city : '') + '</div><div class="big">' + w.t + '°</div><div>' +
            icon(w.kind) + '<span class="wx-cond">' + w.cond + '</span></div>';
        }
      };
      return face;
    };

    faces.roll = function () {
      var f = el('<div class="roll"><div class="digits"></div><div class="ap"></div><div class="wx"></div></div>');
      var dg = f.querySelector(".digits"), cols = [], lastLen = 0, CYCLES = 4, LAST_BLANK = CYCLES * 10 + 1;
      function build(n) {
        dg.innerHTML = ""; cols = [];
        for (var i = 0; i < n; i++) {
          if (i === n - 2) { var c = document.createElement("div"); c.className = "colon"; c.textContent = ":"; dg.appendChild(c); }
          var col = document.createElement("div"); col.className = "col";
          var strip = document.createElement("div"); strip.className = "strip";
          for (var k = 0; k <= LAST_BLANK; k++) { var d = document.createElement("div"); d.textContent = k === 0 || k === LAST_BLANK ? "" : (k - 1) % 10; strip.appendChild(d); }
          col.appendChild(strip); dg.appendChild(col); cols.push({ strip: strip, pos: 0, val: -1 });
        }
        lastLen = n;
      }
      function snap(c, pos) {
        c.strip.style.transition = "none"; c.pos = pos; c.strip.style.transform = "translateY(" + (-pos) + "em)";
        void c.strip.offsetHeight; c.strip.style.transition = "";
      }
      function roll(c, pos, delayMs, durMs) {
        c.pos = pos;
        c.strip.style.transitionDelay = delayMs + "ms";
        c.strip.style.transitionDuration = (durMs || ROLL_MS) + "ms";
        c.strip.style.transform = "translateY(" + (-c.pos) + "em)";
      }
      function rollToDigit(c, v, cycles, delayMs, durMs) {
        var cycle = Math.floor((c.pos - 1) / 10) + cycles;
        if (cycle >= CYCLES) { snap(c, 1 + (c.pos - 1) % 10); cycle = cycles; }
        roll(c, 1 + cycle * 10 + v, delayMs, durMs);
      }
      var rest = ".colon, .ap, .wx > div", busy = false, lastTime = "";
      function jackpot() {
        if (busy || !cols.length) return;
        busy = true;
        cols.forEach(function (c, i) { rollToDigit(c, 7, 3, 0, JACKPOT_MS + i * JACKPOT_STAGGER_MS); });
        later(JACKPOT_MS + cols.length * JACKPOT_STAGGER_MS + JACKPOT_HOLD_MS, function () {
          cols.forEach(function (c, i) { rollToDigit(c, c.val, 1, i * 120); });
          later(ROLL_MS + cols.length * 120, function () { busy = false; });
        });
      }
      function odometer() { cols.forEach(function (c, i) { rollToDigit(c, c.val, 2, i * 200, ROLL_MS * 1.5); }); }
      return {
        egg: function (name) { if (name === "midnight") odometer(); else jackpot(); },
        exit: function () {
          cols.forEach(function (c) { roll(c, LAST_BLANK, stagger(ROLL_SPREAD_MS)); });
          fadeEach(all(rest), 0);
          return Math.max(ROLL_MS + ROLL_SPREAD_MS, PIECE_MS + SPREAD_MS) + HOLD_MS;
        },
        enter: function () {
          cols.forEach(function (c) { snap(c, 0); rollToDigit(c, c.val, 2, stagger(ROLL_SPREAD_MS)); });
          hideNow(all(rest));
          void env.face.offsetWidth;
          fadeEach(all(rest), "");
          return Math.max(ROLL_MS + ROLL_SPREAD_MS, PIECE_MS + SPREAD_MS);
        },
        tick: function (p) {
          rarely(p, 8, JACKPOT_CHANCE, jackpot);
          var s = p.h12 + p.mm, midnight = p.h === 0 && p.m === 0 && lastTime !== "" && lastTime !== s;
          if (s.length !== lastLen) build(s.length);
          for (var i = 0; i < s.length; i++) {
            var v = +s[i], c = cols[i];
            if (c.val === v) continue;
            c.val = v;
            if (!busy && !midnight) rollToDigit(c, v, c.pos === 0 ? 2 : 1, i * 120);
          }
          if (midnight && !busy) odometer();
          lastTime = s;
          f.querySelector(".ap").textContent = p.ap;
        },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wx").innerHTML = '<div class="t">' + w.t + '°</div><div>' + icon(w.kind) + '<span class="wx-cond">' + w.cond +
            '</span></div><div class="dim">H ' + w.hi + '°  L ' + w.lo + '°</div>';
        }
      };
    };

    faces.dial = function () {
      var dots = "";
      for (var i = 0; i < 12; i++) {
        var a = i * Math.PI / 6, r = i % 3 === 0 ? 7 : 4;
        dots += '<circle cx="' + (260 + 225 * Math.sin(a)) + '" cy="' + (260 - 225 * Math.cos(a)) + '" r="' + r + '" fill="#ddd"/>';
      }
      var f = el('<div class="dial"><svg class="clock" viewBox="0 0 520 520">' + dots +
        '<line id="hh" x1="260" y1="260" x2="260" y2="150" stroke="#f4f4f4" stroke-width="12" stroke-linecap="round"/>' +
        '<line id="mh" x1="260" y1="260" x2="260" y2="70" stroke="#f4f4f4" stroke-width="7" stroke-linecap="round"/>' +
        '<line id="sh" x1="260" y1="292" x2="260" y2="52" stroke="#ff6a3d" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="260" cy="260" r="9" fill="#ff6a3d"/></svg><div class="wx"></div></div>');
      var hh = f.querySelector("#hh"), mh = f.querySelector("#mh"), sh = f.querySelector("#sh"), raf = 0, stuck = null;
      function secondAngle(d, s) {
        if (!stuck) return s * 6;
        var elapsed = d - stuck.at, real = s * 6;
        if (real < stuck.angle - 180) real += 360;
        if (elapsed < STUCK_MS) return stuck.angle + (Math.floor(elapsed / STUCK_TWITCH_MS) % 2 ? 6 : 0);
        if (elapsed < STUCK_MS + CATCHUP_MS) { var k = (elapsed - STUCK_MS) / CATCHUP_MS; return stuck.angle + (real - stuck.angle) * k * k * (3 - 2 * k); }
        stuck = null;
        return s * 6;
      }
      function frame() {
        var d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
        hh.setAttribute("transform", "rotate(" + (h * 30) + " 260 260)");
        mh.setAttribute("transform", "rotate(" + (m * 6) + " 260 260)");
        sh.setAttribute("transform", "rotate(" + secondAngle(d, s) + " 260 260)");
        raf = requestAnimationFrame(frame);
      }
      function stick() { if (!stuck) stuck = { at: new Date(), angle: Math.floor(new Date().getSeconds()) * 6 }; }
      frame();
      return {
        egg: stick,
        tick: function (p) { rarely(p, 15, STUCK_CHANCE, stick); },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wx").innerHTML = icon(w.kind) + '<span class="wx-cond">' + w.cond + '</span><span>' + w.t + '°' + unit + '</span>';
        },
        stop: function () { cancelAnimationFrame(raf); }
      };
    };

    faces.split = function () {
      var f = el('<div class="split"><div class="h"></div><div class="rest"><div class="m"></div><div class="ap"></div><div class="wx"></div></div></div>');
      var lh = "", lm = "";
      return {
        tick: function (p) {
          if (p.h12 !== lh) { f.querySelector(".h").innerHTML = '<div class="swap">' + p.h12 + '</div>'; lh = p.h12; }
          if (p.mm !== lm) { f.querySelector(".m").innerHTML = '<div class="swap">' + p.mm + '</div>'; lm = p.mm; }
          f.querySelector(".ap").textContent = p.ap + " · " + new Date().toLocaleDateString("en-US", { weekday: "long" });
        },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wx").innerHTML = '<div>' + icon(w.kind) + w.t + '° <span class="wx-cond">' + w.cond + '</span></div><div class="dim">' + city + '</div>';
        }
      };
    };

    faces.words = function () {
      var f = el('<div class="words"><div class="phrase"></div><div class="sub"><span class="clock"></span><span class="wxs"></span></div></div>');
      var last = "";
      return {
        tick: function (p) {
          var chosen = Lib.words(new Date()), w = chosen.phrase, key = w.join(" ");
          f.querySelector(".clock").textContent = chosen.showClock ? p.h12 + ":" + p.mm + " " + p.ap + " ·" : "";
          if (key === last) return;
          var old = last.split(" ");
          f.querySelector(".phrase").innerHTML = w.map(function (x, i) {
            var lit = i > 0 && i < w.length - 1;
            return '<span class="' + (lit ? "lit " : "") + (old[i] !== x ? "w" : "") + '" style="animation-delay:' + (i * 0.18) + 's">' + x + '</span>';
          }).join("");
          last = key;
        },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wxs").innerHTML = icon(w.kind) + '<span>' + (st.wx ? w.t + '° and ' + w.cond.toLowerCase() + (city ? ' in ' + city : '') +
            ' · high ' + w.hi + '°, low ' + w.lo + '°' : w.cond) + '</span>';
        }
      };
    };

    var GA = 135, GS = 270, GR = 270, GC = 320;
    function gpt(deg, r) { var a = deg * Math.PI / 180; return [GC + r * Math.cos(a), GC + r * Math.sin(a)]; }
    faces.rings = function () {
      var p0 = gpt(GA, GR), p1 = gpt(GA + GS, GR), l0 = gpt(GA, GR + 2), l1 = gpt(GA + GS, GR + 2);
      var f = el('<div class="rings"><svg viewBox="0 0 640 640"><defs>' +
        '<linearGradient id="gt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fb8ff"/><stop offset=".5" stop-color="#c9a8ff"/><stop offset="1" stop-color="#ff8a5c"/></linearGradient></defs>' +
        '<path d="M' + p0 + 'A' + GR + ' ' + GR + ' 0 1 1 ' + p1 + '" stroke="url(#gt)" stroke-width="10" stroke-linecap="round" fill="none" opacity=".9"/>' +
        '<text class="lab end" id="lo" x="' + (l0[0] + 34) + '" y="' + (l0[1] + 8) + '" text-anchor="start"></text>' +
        '<text class="lab end" id="hi" x="' + (l1[0] - 34) + '" y="' + (l1[1] + 8) + '" text-anchor="end"></text>' +
        '<path class="shine" pathLength="1" d="M' + p0 + 'A' + GR + ' ' + GR + ' 0 1 1 ' + p1 + '"/>' +
        '<g id="mk"><circle cx="' + (GC + GR) + '" cy="' + GC + '" r="15" fill="#000" stroke="#fff" stroke-width="5"/></g>' +
        '<text class="lab now" id="nowt" text-anchor="middle"></text>' +
        '</svg><div class="center"><div class="t"></div><div class="d"></div><div class="wx"></div></div></div>');
      var mk = f.querySelector("#mk"), label = f.querySelector("#nowt"), shine = f.querySelector(".shine"), deg = null, sweeping = false, lastT = null, marked = {};
      mk.style.transformOrigin = GC + "px " + GC + "px";
      mk.style.opacity = 0;
      function turn(d, ms) { mk.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.45,0,.55,1)" : ""; mk.style.transform = "rotate(" + d + "deg)"; }
      function celebrate(kind) {
        f.querySelector(".rings").style.setProperty("--glow", kind === "low" ? "#6fb8ff" : "#ff8a5c");
        shine.style.animationDirection = kind === "low" ? "reverse" : "normal";
        shine.style.animationDuration = SHINE_MS + "ms";
        restart(shine, "go");
        restart(mk, "glow");
      }
      function sweep() {
        if (sweeping || deg === null) return;
        sweeping = true;
        label.style.transition = "opacity 600ms"; label.style.opacity = 0;
        turn(GA, SWEEP_LEG_MS);
        later(SWEEP_LEG_MS, function () { turn(GA + GS, SWEEP_LEG_MS * 1.5); });
        later(SWEEP_LEG_MS * 2.5, function () { turn(deg, SWEEP_LEG_MS); });
        later(SWEEP_LEG_MS * 3.5, function () { turn(deg, 0); label.style.opacity = ""; sweeping = false; });
      }
      function notice(wx) {
        var t = Math.round(wx.temp), hi = Math.round(wx.hi), lo = Math.round(wx.lo), day = new Date().toDateString();
        if (lastT !== null && lastT < hi && t >= hi && marked.high !== day) { marked.high = day; celebrate("high"); }
        else if (lastT !== null && lastT > lo && t <= lo && marked.low !== day) { marked.low = day; celebrate("low"); }
        lastT = t;
      }
      return {
        egg: function (name) { if (name === "sweep") sweep(); else celebrate(name); },
        tick: function (p) {
          rarely(p, 10, SWEEP_CHANCE, sweep);
          f.querySelector(".t").textContent = p.h12 + ":" + p.mm;
          f.querySelector(".d").textContent = dateStr(new Date());
        },
        wx: function () {
          var w = wxInfo(), wx = st.wx;
          f.querySelector(".wx").innerHTML = icon(w.kind) + '<span>' + w.cond + '</span>';
          f.querySelector("#lo").textContent = "LOW " + w.lo + "°";
          f.querySelector("#hi").textContent = "HIGH " + w.hi + "°";
          if (!wx) return;
          var span = Math.max(wx.hi - wx.lo, 1), fr = Math.min(1, Math.max(0, (wx.temp - wx.lo) / span));
          deg = GA + GS * fr;
          mk.style.opacity = 1;
          if (!sweeping) turn(deg, 0);
          notice(wx);
          var lp = gpt(deg, GR + 58), nt = f.querySelector("#nowt");
          nt.setAttribute("x", lp[0]); nt.setAttribute("y", lp[1] + 14); nt.textContent = w.t + "°";
        }
      };
    };

    faces.segment = function () {
      var f = el('<div class="segment"><div class="row tr"></div><div class="row wxrow"></div></div>');
      var color = Lib.SEG_COLORS.filter(function (c) { return c[0] === set.segColor; })[0] || Lib.SEG_COLORS[0];
      f.querySelector(".segment").style.setProperty("--seg", color[2]);
      var timers = [], idle = 0, moving = false, last = "";
      var FLICKER = [[false, OFF_MS], [true, 0]];
      var FAIL = [[false, OFF_MS], [true, ON_MS], [false, OFF_MS], [true, ON_MS], [false, 0]];
      var REVIVE = [[true, ON_MS], [false, OFF_MS], [true, ON_MS], [false, OFF_MS], [true, 0]];
      var FAIL_MS = 2 * (OFF_MS + ON_MS);
      function lit(root) { return [].slice.call((root || f).querySelectorAll(".seg:not(.off), .ind i:not(.off)")); }
      function shuffle(a) {
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      }
      function after(ms, fn) {
        var id = setTimeout(function () { timers.splice(timers.indexOf(id), 1); fn(); }, ms);
        timers.push(id);
      }
      function blinks(n, delayMs, pattern) {
        pattern.forEach(function (step) {
          after(delayMs, function () { n.classList.toggle("dark", !step[0]); });
          delayMs += step[1];
        });
      }
      function flicker(nodes) {
        nodes.forEach(function (n, i) { blinks(n, i * (FLICKER_MS - OFF_MS) / nodes.length, FLICKER); });
      }
      function failing(n) {
        var pattern = [], steps = 6 + Math.floor(Math.random() * 8);
        for (var i = 0; i < steps; i++) pattern.push([false, 20 + Math.random() * 30], [true, 40 + Math.random() * 260]);
        pattern.push([true, 0]);
        blinks(n, 0, pattern);
      }
      function burst() {
        var pool = shuffle(lit());
        if (Math.random() < FAILING_SHARE) { if (pool.length) failing(pool[0]); return; }
        flicker(pool.slice(0, Math.ceil(pool.length * (FLICKER_SHARE + Math.random() * (1 - FLICKER_SHARE)))));
      }
      function flickerLater() {
        idle = setTimeout(function () {
          if (!moving) burst();
          flickerLater();
        }, FLICKER_EVERY_MS[0] + Math.random() * (FLICKER_EVERY_MS[1] - FLICKER_EVERY_MS[0]));
      }
      function units() { return [].slice.call(f.querySelectorAll(".seg:not(.off), .ind, .cond")); }
      flickerLater();
      return {
        egg: function (name) {
          var pool = shuffle(lit());
          if (name === "failing") { if (pool.length) failing(pool[0]); } else flicker(pool.slice(0, Math.ceil(pool.length * FLICKER_SHARE)));
        },
        exit: function () {
          moving = true;
          timers.forEach(clearTimeout);
          timers = [];
          [].forEach.call(f.querySelectorAll(".dark"), function (n) { n.classList.remove("dark"); });
          units().forEach(function (n) { blinks(n, stagger(FAIL_SPREAD_MS), FAIL); });
          return FAIL_SPREAD_MS + FAIL_MS + HOLD_MS;
        },
        enter: function () {
          units().forEach(function (n) { n.classList.add("dark"); blinks(n, stagger(FAIL_SPREAD_MS), REVIVE); });
          after(FAIL_SPREAD_MS + FAIL_MS, function () { moving = false; });
          return FAIL_SPREAD_MS + FAIL_MS;
        },
        stop: function () { clearTimeout(idle); timers.forEach(clearTimeout); },
        tick: function (p) {
          var h = p.h12.length < 2 ? " " + p.h12 : p.h12, pm = p.ap === "PM", s = h + ":" + p.mm + p.ap;
          if (s === last) return;
          var tr = f.querySelector(".tr");
          tr.innerHTML = '<div class="ind"><div><i class="' + (pm ? "off" : "") + '"></i><span>AM</span></div><div><i class="' +
            (pm ? "" : "off") + '"></i><span>PM</span></div></div>' + segText(h + ":" + p.mm, 1.7);
          var groups = tr.querySelectorAll("svg > g"), changed = [];
          for (var i = 0; i < groups.length; i++) if (last[i] !== s[i]) changed = changed.concat(lit(groups[i]));
          flicker(changed);
          last = s;
        },
        wx: function () {
          var w = wxInfo();
          f.querySelector(".wxrow").innerHTML = segText(st.wx ? String(w.t) + "°" + unit : "--°" + unit, .55) + '<div class="cond">' +
            icon(w.kind, "width:40px;height:40px;margin-right:12px") + w.cond + '</div>';
        }
      };
    };

    faces.horizon = function () {
      var b = bg('<div class="horizon-bg"><div class="sky"></div><div class="orb sun"></div><div class="orb moon"></div><canvas class="fx"></canvas><div class="ground"></div><div class="line"></div></div>');
      var sky = b.querySelector(".sky"), sunEl = b.querySelector(".sun"), moonEl = b.querySelector(".moon"), fx = makeFx(b.querySelector("canvas"), cloudFrac, sunAlt);
      var f = el('<div class="horizon"><div><div class="t"></div><div class="d"></div></div><div class="wx"></div></div>');
      var mInfo = null;
      function place() {
        var now = new Date(), su = Astro.sun(now, st.lat, st.lon), mo = Astro.moon(now, st.lat, st.lon), cl = cloudFrac();
        var sp = Lib.skyPos(su.az, su.alt), mp = Lib.skyPos(mo.az, mo.alt);
        paintSky(sky, 72, .8);
        sunEl.style.left = sp[0] + "%"; sunEl.style.top = sp[1] + "%";
        sunEl.style.opacity = su.alt > -1 ? (1 - .75 * cl).toFixed(2) : 0;
        moonEl.style.left = mp[0] + "%"; moonEl.style.top = mp[1] + "%";
        moonEl.style.opacity = mo.alt > -1 ? ((su.alt > 0 ? .55 : .95) * (1 - .7 * cl)).toFixed(2) : 0;
        moonEl.innerHTML = moonSvg(mo.phase, 40);
        mInfo = mo;
        var w = wxInfo(), want = su.alt < -6 && (w.kind === "night" || w.kind === "partly") ? "night" : w.kind;
        if (fx.kind() !== want) fx.seed(want);
      }
      place();
      var face = {
        driftScale: .12,
        anchorY: 86,
        egg: fx.spawn,
        tick: function (p) {
          f.querySelector(".t").innerHTML = p.h12 + ":" + p.mm + "<small>" + p.ap + "</small>";
          f.querySelector(".d").textContent = dateStr(new Date());
          if (p.s === 0) face.wx();
        },
        wx: function () {
          var w = wxInfo();
          place();
          f.querySelector(".wx").innerHTML = '<div class="big">' + w.t + '°</div><div>' + icon(w.kind) + '<span class="wx-cond">' + w.cond + '</span></div>' +
            '<div class="dim">' + Lib.phaseName(mInfo.phase) + ' · ' + Math.round(mInfo.fraction * 100) + '% lit</div>' +
            '<div class="dim">Sunset ' + fmtTime(st.wx && st.wx.sunset) + '</div>';
        },
        stop: function () { fx.stop(); }
      };
      return face;
    };

    faces.atmos = function () {
      var b = bg('<div class="atmos-sky"></div><canvas></canvas>'), sky = b.querySelector(".atmos-sky"), fx = makeFx(b.querySelector("canvas"), cloudFrac, sunAlt);
      var fade = fadeMove();
      var f = el('<div class="atmos"><div class="t"></div><div class="wx"></div></div>');
      paintSky(sky, 100, .75);
      return {
        driftScale: .6,
        exit: fade.exit,
        enter: fade.enter,
        egg: fx.spawn,
        tick: function (p) {
          f.querySelector(".t").textContent = p.h12 + ":" + p.mm;
          if (p.s === 0) paintSky(sky, 100, .75);
        },
        wx: function () {
          var w = wxInfo();
          if (w.kind !== fx.kind()) fx.seed(w.kind);
          paintSky(sky, 100, .75);
          f.querySelector(".wx").innerHTML = icon(w.kind) + '<span>' + w.t + '°</span><span class="cond">' + w.cond + '</span>' +
            (st.wx ? '<span class="dim">H ' + w.hi + '° · L ' + w.lo + '°</span>' : '');
        },
        stop: function () { fx.stop(); }
      };
    };

    var BOARD_W = Lib.BOARD_W, FLAPS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:°-·";
    faces.board = function () {
      var f = el('<div class="board"></div>').firstChild, rows = [], timers = [];
      for (var r = 0; r < 5; r++) {
        var row = document.createElement("div"), cells = [];
        row.className = "r";
        for (var c = 0; c < BOARD_W; c++) { var d = document.createElement("div"); d.className = "c"; d.textContent = " "; row.appendChild(d); cells.push(d); }
        f.appendChild(row); rows.push(cells);
      }
      function setRow(r, text, yellowTo) {
        text = (text.toUpperCase() + new Array(BOARD_W + 1).join(" ")).slice(0, BOARD_W);
        rows[r].forEach(function (cell, i) {
          cell.classList.toggle("y", i < (yellowTo || 0));
          var want = text[i];
          if (cell.textContent === want) return;
          var steps = 4 + Math.floor(Math.random() * 6), k = 0;
          timers.push(setTimeout(function step() {
            cell.classList.remove("flip"); void cell.offsetWidth; cell.classList.add("flip");
            cell.textContent = ++k >= steps ? want : FLAPS[Math.floor(Math.random() * FLAPS.length)];
            if (k < steps) timers.push(setTimeout(step, 70));
          }, i * 45 + r * 120));
        });
      }
      var lastKey = "", frozen = false, local = null;
      function eggLines(name) {
        if (name === "numbers") return [["", 0], ["", 0], [" 4 8 15 16 23 42", 0], ["", 0], ["", 0]];
        if (!local) local = Lib.localFlights(set.location ? AIRPORTS : [], st.lat, st.lon);
        var head = (local.code ? local.code + " " : "") + "DEPARTURES";
        return [[head, head.length]].concat(Lib.madeUpDepartures(new Date(), 4, Math.random, local.cities).map(function (l) { return [l, 0]; }));
      }
      function showAll(lines) {
        timers.forEach(clearTimeout);
        timers = [];
        lines.forEach(function (l, i) { setRow(i, l[0], l[1]); });
      }
      function pickEgg() { var r = Math.random(); return r < NUMBERS_CHANCE ? "numbers" : r < NUMBERS_CHANCE + DEPARTURES_CHANCE ? "departures" : ""; }
      var blank = [["", 0], ["", 0], ["", 0], ["", 0], ["", 0]];
      function render() {
        if (frozen) return;
        var d = new Date(), p = Lib.clockParts(d), w = wxInfo();
        var lines = [
          ["TIME " + p.h12 + ":" + p.mm + " " + p.ap, 4],
          [d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(",", ""), 0],
          [st.wx ? w.t + "°" + unit + "  H" + w.hi + "  L" + w.lo : "NO WEATHER", st.wx ? String(w.t).length + 2 : 0],
          [st.wx ? w.cond.replace("Thunderstorm", "T-storm") : "", 0],
          ["SUNSET " + fmtTime(st.wx && st.wx.sunset), 6]
        ];
        var key = JSON.stringify(lines);
        if (key === lastKey) return;
        lastKey = key;
        showAll(lines);
      }
      return {
        driftScale: .25,
        exit: function () {
          var egg = pickEgg();
          frozen = true;
          if (!egg) { showAll(blank); return FLAP_MS + HOLD_MS; }
          showAll(eggLines(egg));
          timers.push(setTimeout(function () { showAll(blank); }, FLAP_MS + EGG_HOLD_MS));
          return 2 * FLAP_MS + EGG_HOLD_MS + HOLD_MS;
        },
        enter: function () { frozen = false; lastKey = ""; render(); return FLAP_MS; },
        egg: function (name) {
          frozen = true;
          showAll(eggLines(name));
          timers.push(setTimeout(function () { frozen = false; lastKey = ""; render(); }, FLAP_MS + EGG_HOLD_MS));
        },
        tick: render,
        wx: render,
        stop: function () { timers.forEach(clearTimeout); }
      };
    };

    faces.almanac = function () {
      var b = bg('<div class="alm-bg"><div class="num"></div></div>');
      var f = el('<div class="almanac"><div class="top"><div class="t"></div><div class="d"></div></div><div class="rule"></div><div class="days"></div></div>');
      var noteDay = "", note = "";
      function skyNote(d) {
        if (noteDay !== d.toDateString()) { noteDay = d.toDateString(); note = Astro.events(d, st.lat)[0] || ""; }
        return note;
      }
      function dayOfYear(d) {
        var y = d.getFullYear(), n = (Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(y, 0, 1)) / 86400000 + 1;
        return "DAY " + n + " OF " + ((Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000);
      }
      return {
        driftScale: .25,
        tick: function (p) {
          var d = new Date();
          f.querySelector(".t").innerHTML = p.h12 + ":" + p.mm + "<small>" + p.ap + "</small>";
          b.querySelector(".num").textContent = d.getDate();
          f.querySelector(".d").innerHTML = d.toLocaleDateString("en-US", { weekday: "long" }) + "<br>" + d.toLocaleDateString("en-US", { month: "long", day: "numeric" }) +
            '<div class="sun">SUNRISE ' + fmtTime(st.wx && st.wx.sunrise) + ' · SUNSET ' + fmtTime(st.wx && st.wx.sunset) + ' · ' + dayOfYear(d) + '</div>' +
            (skyNote(d) ? '<div class="note">' + skyNote(d) + '</div>' : '');
        },
        wx: function () {
          var wx = st.wx;
          if (!wx || !wx.days) { f.querySelector(".days").innerHTML = '<div class="dim">' + wxInfo().cond + '</div>'; return; }
          var days = wx.days.slice(0, 5);
          var lo = Math.min.apply(null, days.map(function (x) { return x.lo; })), hi = Math.max.apply(null, days.map(function (x) { return x.hi; })), sp = Math.max(hi - lo, 1);
          f.querySelector(".days").innerHTML = days.map(function (x, i) {
            var c = Lib.condition(x.code, true), nm = i === 0 ? "Today" : new Date(x.date + "T12:00").toLocaleDateString("en-US", { weekday: "short" });
            return '<div class="day"><div class="n">' + nm + '</div><div class="row">' + icon(c.kind) + '<span>' + c.label + '</span></div>' +
              '<div class="bar"><i style="left:' + ((x.lo - lo) / sp * 100) + '%;right:' + ((hi - x.hi) / sp * 100) + '%"></i></div>' +
              '<div class="hl"><span>' + Math.round(x.lo) + '°</span><span>' + Math.round(x.hi) + '°</span></div></div>';
          }).join("");
        }
      };
    };

    bg("");
    var face = (faces[name] || faces.hairline)(), stopFace = face.stop;
    face.stop = function () { eggTimers.forEach(clearTimeout); if (stopFace) stopFace(); };
    return face;
  }

  return { create: create };
})();
