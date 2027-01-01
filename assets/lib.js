var Lib = (function () {
  "use strict";

  var FACES = [
    ["hairline", "Hairline"], ["ink", "Ink"], ["roll", "Roll"], ["dial", "Dial"], ["split", "Split"], ["words", "Words"],
    ["rings", "Rings"], ["segment", "Segment"], ["horizon", "Horizon"], ["atmos", "Atmosphere"], ["board", "Board"], ["almanac", "Almanac"]
  ];
  var SEG_COLORS = [
    ["amber", "Amber", "#ffb347"], ["red", "Red", "#ff4a3d"], ["green", "Green", "#5dff8a"], ["cyan", "Cyan", "#5fe3ff"],
    ["blue", "Blue", "#6f8dff"], ["violet", "Violet", "#c07bff"], ["white", "White", "#f2f2f2"]
  ];
  var ROTATE_MINUTES = [0, 15, 60, 180];
  var NIGHT_DIMS = [[0, "Off"], [30, "Low (30%)"], [50, "High (50%)"]];
  var DUSK_ALT = -6;

  var WMO = {
    0: ["Clear", "clear"], 1: ["Mostly clear", "partly"], 2: ["Partly cloudy", "partly"], 3: ["Overcast", "cloud"],
    45: ["Fog", "fog"], 48: ["Freezing fog", "fog"],
    51: ["Light drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Heavy drizzle", "rain"],
    56: ["Freezing drizzle", "sleet"], 57: ["Freezing drizzle", "sleet"],
    61: ["Light rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
    66: ["Freezing rain", "sleet"], 67: ["Freezing rain", "sleet"],
    71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 77: ["Snow grains", "snow"],
    80: ["Showers", "rain"], 81: ["Showers", "rain"], 82: ["Heavy showers", "rain"],
    85: ["Snow showers", "snow"], 86: ["Snow showers", "snow"],
    95: ["Thunderstorm", "storm"], 96: ["Thunderstorm, hail", "storm"], 99: ["Thunderstorm, hail", "storm"]
  };

  var DEFAULTS = { face: "hairline", rotateMinutes: 0, segColor: "amber", units: "F", nightDim: 30, location: null };

  function ids(list) { return list.map(function (x) { return x[0]; }); }
  function isNum(x, lo, hi) { return typeof x === "number" && isFinite(x) && x >= lo && x <= hi; }

  /** Returns a complete settings object, replacing each missing or invalid field of `raw` with its default. */
  function normalizeSettings(raw) {
    var r = raw && typeof raw === "object" ? raw : {}, out = {};
    out.face = ids(FACES).indexOf(r.face) >= 0 ? r.face : DEFAULTS.face;
    out.rotateMinutes = ROTATE_MINUTES.indexOf(r.rotateMinutes) >= 0 ? r.rotateMinutes : DEFAULTS.rotateMinutes;
    out.segColor = ids(SEG_COLORS).indexOf(r.segColor) >= 0 ? r.segColor : DEFAULTS.segColor;
    out.units = r.units === "C" ? "C" : "F";
    out.nightDim = ids(NIGHT_DIMS).indexOf(r.nightDim) >= 0 ? r.nightDim : DEFAULTS.nightDim;
    var l = r.location;
    out.location = l && typeof l.name === "string" && isNum(l.lat, -90, 90) && isNum(l.lon, -180, 180) ?
      { name: l.name.slice(0, 60), region: typeof l.region === "string" ? l.region.slice(0, 60) : "", lat: l.lat, lon: l.lon } : null;
    return out;
  }

  /**
   * Returns how much to darken the screen, from 0 to 1, for the sun's altitude in degrees: nothing while the sun is up,
   * rising to the chosen night dimming by civil dusk.
   */
  function nightShade(settings, sunAlt) {
    return settings.nightDim / 100 * Math.min(Math.max(sunAlt / DUSK_ALT, 0), 1);
  }

  var BOARD_W = 16;
  var DESTINATIONS = ["DENVER", "CHICAGO", "DALLAS", "ATLANTA", "PHOENIX", "ST LOUIS", "OMAHA", "SEATTLE", "BOSTON", "ORLANDO",
    "NASHVILLE", "LAS VEGAS", "HOUSTON", "TULSA", "AUSTIN", "SAN DIEGO", "DETROIT", "NEW YORK", "SALT LAKE", "WICHITA"];

  function pad(text, n) { return (text + new Array(n + 1).join(" ")).slice(0, n); }
  function padLeft(text, n) { return (new Array(n + 1).join(" ") + text).slice(-n); }

  var NEAR_KM = 300, FAR_KM = 3000, MAIN_AIRPORT_KM = 80, CITY_LEN = 10, MIN_CITIES = 4;

  function boardCities(names) {
    var seen = {};
    names.forEach(function (c) { if (c.length <= CITY_LEN) seen[c] = 1; });
    return Object.keys(seen);
  }

  function km(lat1, lon1, lat2, lon2) {
    var r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2), b = Math.sin((lon2 - lon1) * r / 2);
    return 12742 * Math.asin(Math.sqrt(a * a + Math.cos(lat1 * r) * Math.cos(lat2 * r) * b * b));
  }

  /**
   * Returns the main airport near a place (the nearest large one within 80 km, else the nearest with scheduled service), and the cities of large airports a plausible flight
   * away from it, as {code, cities}; or the generic destination list with no code when `airports` is empty.
   *
   * @param {Array} airports Rows of [IATA code, lat, lon, city, 1 if large else 0].
   */
  function localFlights(airports, lat, lon) {
    if (!airports || !airports.length) return { code: "", cities: boardCities(DESTINATIONS) };
    function nearest(list) {
      var pick = null, best = Infinity;
      list.forEach(function (a) { var d = km(lat, lon, a[1], a[2]); if (d < best) { best = d; pick = a; } });
      return { a: pick, d: best };
    }
    var big = nearest(airports.filter(function (a) { return a[4]; }));
    var home = big.a && big.d < MAIN_AIRPORT_KM ? big.a : nearest(airports).a;
    var list = boardCities(airports.filter(function (a) {
      var d = km(home[1], home[2], a[1], a[2]);
      return a[4] && d > NEAR_KM && d < FAR_KM && a[3] !== home[3];
    }).map(function (a) { return a[3]; }));
    return { code: home[0], cities: list.length >= MIN_CITIES ? list : boardCities(DESTINATIONS) };
  }

  /**
   * Returns up to `n` invented departure lines after `date` to some of `cities`, such as "DENVER     17:40", chosen by `rand`
   * (0 to 1). Cities longer than fits the board are skipped.
   */
  function madeUpDepartures(date, n, rand, cities) {
    var out = [], used = {}, t = date.getTime();
    cities = boardCities(cities || DESTINATIONS);
    n = Math.min(n, cities.length);
    while (out.length < n) {
      var d = cities[Math.floor(rand() * cities.length)];
      if (used[d]) continue;
      used[d] = 1;
      t += (10 + Math.floor(rand() * 5) * 5) * 60000;
      var at = new Date(t), h = at.getHours(), m = at.getMinutes();
      m = m - m % 5;
      out.push(pad(d, CITY_LEN + 1) + padLeft((h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m, BOARD_W - CITY_LEN - 1));
    }
    return out;
  }

  /** Returns the face shown at `date`: the chosen face, or with rotation on, the one whose turn it is. */
  function faceAt(settings, date) {
    var list = ids(FACES), start = list.indexOf(settings.face);
    if (!settings.rotateMinutes) return settings.face;
    var slot = Math.floor(date.getTime() / 60000 / settings.rotateMinutes);
    return list[(start + slot) % list.length];
  }

  /** Returns the Open-Meteo forecast URL for a place, in Fahrenheit when `units` is "F". */
  function forecastUrl(lat, lon, units) {
    return "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
      "&current=temperature_2m,weather_code,is_day,cloud_cover" +
      "&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset&forecast_days=6&timezone=auto" +
      (units === "F" ? "&temperature_unit=fahrenheit" : "");
  }

  /** Returns the Open-Meteo geocoding search URL for a city name. */
  function geocodeUrl(name) {
    return "https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=" + encodeURIComponent(name);
  }

  /** Returns the weather state the faces read, built from an Open-Meteo forecast response. */
  function parseForecast(j) {
    var d = j.daily;
    return {
      temp: j.current.temperature_2m, code: j.current.weather_code, isDay: j.current.is_day === 1, cloud: j.current.cloud_cover,
      hi: d.temperature_2m_max[0], lo: d.temperature_2m_min[0],
      days: d.time.map(function (t, i) { return { date: t, hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], code: d.weather_code[i] }; }),
      sunrise: new Date(d.sunrise[0]), sunset: new Date(d.sunset[0])
    };
  }

  /** Returns the label and icon kind for a WMO weather code; clear and partly cloudy turn to the night icon after dark. */
  function condition(code, isDay) {
    var c = WMO[code] || ["", "cloud"], kind = c[1];
    if (isDay === false && (kind === "clear" || kind === "partly")) kind = "night";
    return { label: c[0], kind: kind };
  }

  /** Returns the 12-hour clock parts of a date. */
  function clockParts(d) {
    var h = d.getHours(), m = d.getMinutes();
    return { h12: String(h % 12 || 12), mm: (m < 10 ? "0" : "") + m, ap: h < 12 ? "AM" : "PM", h: h, m: m, s: d.getSeconds() };
  }

  var NUM = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  var MINS = ["", "five", "ten", "quarter", "twenty", "twenty-five"];
  var LEADS = {
    "-2": ["Almost", "Nearly", "Close to"],
    "-1": ["Almost", "Nearly", "Coming up on"],
    "0": ["It's", "Exactly", "Right at"],
    "1": ["Just after", "A touch after", "Shortly after"],
    "2": ["Just after", "A little after", "Shortly after"]
  };

  /**
   * Returns the time as words to the nearest five minutes, such as ["Nearly", "ten", "past", "four", "in the afternoon"].
   * The lead word depends on how far the time is from the rounded five minutes. Each five-minute slot picks one column
   * of LEADS, so the lead only sharpens within a slot, such as "Close to" then "Coming up on".
   */
  function phrase(h, m) {
    var r = Math.round(m / 5) * 5, hr = h % 12, words;
    var next = NUM[(hr + 1) % 12 || 12], now = NUM[hr || 12];
    if (r === 0 || r === 60) words = [(r === 60 ? next : now), "o'clock"];
    else if (r === 15) words = ["quarter", "past", now];
    else if (r === 30) words = ["half", "past", now];
    else if (r === 45) words = ["quarter", "to", next];
    else if (r < 30) words = [MINS[r / 5], "past", now];
    else words = [MINS[(60 - r) / 5], "to", next];
    var leads = LEADS[m - r], approx = leads[(h * 60 + r) / 5 % leads.length];
    var hh = (r === 60 ? h + 1 : h) % 24;
    if ((r === 0 || r === 60) && (hh === 0 || hh === 12)) return [approx, hh === 0 ? "midnight" : "noon"];
    var part = h < 5 ? "at night" : h < 12 ? "in the morning" : h < 17 ? "in the afternoon" : h < 21 ? "in the evening" : "at night";
    return [approx].concat(words, [part]);
  }

  var AT_MINUTE = {
    "0:0": ["On", "the stroke", "of midnight"], "12:0": ["It's", "high noon", "partner"],
    "11:11": ["Eleven eleven.", "Make a wish", "quickly"], "23:11": ["Eleven eleven.", "Make a wish", "quickly"],
    "0:34": ["One, two,", "three, four", "o'clock"], "12:34": ["One, two,", "three, four", "o'clock"],
    "10:10": ["Ten past ten,", "watch-advert", "o'clock"], "22:10": ["Ten past ten,", "watch-advert", "o'clock"],
    "3:14": ["Three fourteen:", "pi o'clock", "roughly"], "15:14": ["Three fourteen:", "pi o'clock", "roughly"],
    "4:4": ["Four oh four:", "time not found", "try again"], "16:4": ["Four oh four:", "time not found", "try again"],
    "13:37": ["Thirteen thirty-seven:", "elite", "o'clock"]
  };
  var AT_HOURS = [
    [23, 2, ["Well past", "bedtime", "just saying"]], [23, 2, ["Way past", "a sensible bedtime", "no judgment"]],
    [23, 24, ["The", "witching hour", "approaches"]], [0, 1, ["Officially", "tomorrow", "already"]],
    [0, 3, ["Deep in", "the witching hour", "tread softly"]], [1, 4, ["The", "small hours", "of the night"]],
    [1, 4, ["Too late for", "coffee", "too early for breakfast"]], [2, 5, ["Only", "owls", "are awake now"]],
    [4, 7, ["The crack of", "dawn", "more or less"]], [5, 7, ["Early bird", "o'clock", "worms available"]],
    [4, 6, ["The", "quiet hours", "before the day"]], [6, 9, ["Rise and", "shine", "or just rise"]],
    [7, 10, ["Coffee", "o'clock", "at the very least"]], [7, 9, ["Prime", "breakfast", "time"]],
    [10, 12, ["Time for", "second breakfast", "surely"]], [10, 12, ["A fine time for", "elevenses", "apparently"]],
    [12, 14, ["Lunch", "o'clock", "give or take"]], [12, 14, ["Somewhere", "around lunch", "probably"]],
    [14, 16, ["The", "afternoon slump", "hang in there"]], [15, 16, ["Nearly", "snack o'clock", "plan accordingly"]],
    [15, 17, ["Tea", "time", "in some circles"]], [17, 18, ["It's", "five o'clock", "here too"]],
    [18, 21, ["Dinner", "o'clock", "or thereabouts"]], [19, 22, ["Prime", "couch time", "well earned"]],
    [21, 23, ["Almost", "bedtime", "in theory"]], [21, 24, ["One more", "episode", "then bed"]],
    [21, 24, ["Pyjama", "o'clock", "officially"]], [11, 14, ["It's", "five o'clock", "somewhere"]],
    [14, 17, ["Time", "flies", "apparently"]], [10, 12, ["A good time for", "a stretch", "go on"]],
    [8, 10, ["The", "morning rush", "or not"]], [9, 11, ["Mid-morning", "already", "somehow"]],
    [13, 15, ["The", "post-lunch lull", "totally normal"]], [14, 16, ["Peak", "nap time", "if only"]],
    [16, 18, ["The home", "stretch", "of the day"]], [17, 19, ["Time to", "unwind", "go on"]],
    [18, 20, ["What's for", "dinner", "tonight"]], [20, 22, ["Evening", "unwinding", "in progress"]],
    [16, 17, ["Nearly", "home time", "for some"]], [19, 21, ["Lights", "down low", "just right"]]
  ];
  var PLAYFUL_LEADS = ["Roughly", "Give or take", "Somewhere near", "More or less", "Suspiciously close to", "Round about", "Ballpark"];
  var PLAYFUL_TAILS = ["or thereabouts", "give or take", "ish", "if the clock is right", "by my reckoning", "more or less"];
  var SPECIAL_SHARE = .04, PLAYFUL_SHARE = .12, AT_MINUTE_SHARE = .5;

  function slotRand(date, slot, salt) {
    var x = ((date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate()) * 1440 + slot) * 7 + salt;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }
  function pick(list, r) { return list[Math.floor(r * list.length)]; }
  function inHours(h, from, to) { return from <= to ? h >= from && h < to : h >= from || h < to; }
  var PRECISE_LEADS = { "Exactly": 1, "Right at": 1 };
  function withTail(words, tail) {
    var lead = PRECISE_LEADS[words[0]] ? "It's" : words[0], rest = words.slice(1);
    return [lead].concat(rest.length > 1 ? rest.slice(0, -1) : rest, [tail]);
  }

  /**
   * Returns the Words face's phrase for `date`: usually phrase(h, m), but now and then a playful one such as
   * ["Lunch", "o'clock", "give or take"]. The choice holds for each five-minute slot of each day. `showClock` is true if
   * the phrase doesn't tell the time, so the face should show it elsewhere; false otherwise.
   */
  function words(date) {
    var w = chooseWords(date);
    return { phrase: w, showClock: AT_HOURS.some(function (s) { return s[2] === w; }) || w === NEW_YEAR };
  }
  var NEW_YEAR = ["Happy", "New Year", "everyone"];
  function chooseWords(date) {
    var h = date.getHours(), m = date.getMinutes(), slot = (h * 60 + Math.round(m / 5) * 5) / 5, base = phrase(h, m);
    var exact = AT_MINUTE[h + ":" + m], mo = date.getMonth(), day = date.getDate();
    if (mo === 0 && day === 1 && h === 0 && m < 30) return NEW_YEAR;
    if (mo === 11 && day === 31 && h === 23 && m >= 55) return ["Almost", "a new year", "get ready"];
    if (exact && slotRand(date, h * 60 + m, 1) < AT_MINUTE_SHARE) return exact;
    if (mo === 11 && day === 31 && h >= 18) return withTail(base, "on New Year's Eve");
    var r = slotRand(date, slot, 2), r2 = slotRand(date, slot, 3);
    if (r < SPECIAL_SHARE) return pick(AT_HOURS.filter(function (s) { return inHours(h, s[0], s[1]); }), r2)[2];
    if (r < PLAYFUL_SHARE) return r2 < .5 ? [pick(PLAYFUL_LEADS, r2 * 2)].concat(base.slice(1)) : withTail(base, pick(PLAYFUL_TAILS, r2 * 2 - 1));
    return base;
  }

  /** Returns the common name of a moon phase given as 0 (new) to 1. */
  function phaseName(p) {
    return p < .03 || p > .97 ? "New moon" : p < .22 ? "Waxing crescent" : p < .28 ? "First quarter" : p < .47 ? "Waxing gibbous" :
      p < .53 ? "Full moon" : p < .72 ? "Waning gibbous" : p < .78 ? "Last quarter" : "Waning crescent";
  }

  var SKY = [
    [-18, ["#03050b", "#070b16"]], [-12, ["#070a18", "#111a33"]], [-6, ["#141032", "#4a2c55"]], [-2, ["#1c1a45", "#a8504a"]],
    [3, ["#22305a", "#d07a50"]], [10, ["#123056", "#4f7fa8"]], [25, ["#0e2a4c", "#3a6f9c"]]
  ];

  /** Returns a blend of two #rrggbb colors, `k` of the way from `a` to `b`. */
  function mix(a, b, k) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), out = "#";
    for (var sh = 16; sh >= 0; sh -= 8) {
      var v = Math.round(((x >> sh) & 255) * (1 - k) + ((y >> sh) & 255) * k);
      out += (v < 16 ? "0" : "") + v.toString(16);
    }
    return out;
  }

  /** Returns the [top, horizon] sky colors for a sun altitude in degrees. */
  function skyColors(alt) {
    if (alt <= SKY[0][0]) return SKY[0][1];
    for (var i = 0; i < SKY.length - 1; i++) if (alt < SKY[i + 1][0]) {
      var k = (alt - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]);
      return [mix(SKY[i][1][0], SKY[i + 1][1][0], k), mix(SKY[i][1][1], SKY[i + 1][1][1], k)];
    }
    return SKY[SKY.length - 1][1];
  }

  /** Returns the [x, y] screen position in percent of a sky object seen facing south: east on the left, the horizon at 72%. */
  function skyPos(az, alt) {
    var x = 8 + 84 * Math.min(1, Math.max(0, (az - 60) / 240));
    var y = 72 - 62 * Math.min(1, Math.max(0, alt / 70));
    return [x, y];
  }

  return {
    FACES: FACES, SEG_COLORS: SEG_COLORS, ROTATE_MINUTES: ROTATE_MINUTES, NIGHT_DIMS: NIGHT_DIMS, DEFAULTS: DEFAULTS,
    normalizeSettings: normalizeSettings, nightShade: nightShade, madeUpDepartures: madeUpDepartures, localFlights: localFlights, BOARD_W: BOARD_W, faceAt: faceAt, forecastUrl: forecastUrl, geocodeUrl: geocodeUrl,
    parseForecast: parseForecast, condition: condition, clockParts: clockParts, phrase: phrase, words: words, LEADS: LEADS, AT_HOURS: AT_HOURS, phaseName: phaseName,
    mix: mix, skyColors: skyColors, skyPos: skyPos
  };
})();
if (typeof module !== "undefined") module.exports = Lib;
