var Astro = (function () {
  var RAD = Math.PI / 180, DAY = 86400000, J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  function days(date) { return date / DAY - 0.5 + J1970 - J2000; }
  function eqFromEcl(l, b) {
    return {
      ra: Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)),
      dec: Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l))
    };
  }
  function sunEq(d) {
    var M = RAD * (357.5291 + 0.98560028 * d);
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    var e = eqFromEcl(M + C + RAD * 102.9372 + Math.PI, 0);
    e.dist = 149598000;
    return e;
  }
  function moonEq(d) {
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var e = eqFromEcl(L + RAD * 6.289 * Math.sin(M), RAD * 5.128 * Math.sin(F));
    e.dist = 385001 - 20905 * Math.cos(M);
    return e;
  }
  function horizontal(eq, d, lat, lon) {
    var phi = RAD * lat, H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - eq.ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(eq.dec) + Math.cos(phi) * Math.cos(eq.dec) * Math.cos(H));
    var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(eq.dec) * Math.cos(phi));
    return { alt: alt / RAD, az: (az / RAD + 180 + 360) % 360 };
  }
  /** Returns the sun's altitude and compass azimuth in degrees for a date and place. */
  function sun(date, lat, lon) { return horizontal(sunEq(days(date)), days(date), lat, lon); }
  /** Returns the moon's altitude, azimuth, lit fraction and phase (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter). */
  function moon(date, lat, lon) {
    var d = days(date), s = sunEq(d), m = moonEq(d), pos = horizontal(m, d, lat, lon);
    var phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    var inc = Math.atan2(s.dist * Math.sin(phi), m.dist - s.dist * Math.cos(phi));
    var ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    pos.fraction = (1 + Math.cos(inc)) / 2;
    pos.phase = 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI;
    return pos;
  }

  var SUPERMOON_KM = 362000;
  var SHOWERS = [
    [0, 3, "Quadrantid", true], [3, 22, "Lyrid", false], [4, 6, "Eta Aquariid", false], [7, 12, "Perseid", false],
    [9, 21, "Orionid", false], [10, 17, "Leonid", false], [11, 14, "Geminid", false]
  ];
  function norm(x) { return (x % 360 + 360) % 360; }
  function sind(x) { return Math.sin(x * RAD); }
  function cosd(x) { return Math.cos(x * RAD); }
  function meeus(date) {
    var T = days(date) / 36525, M = 357.5291092 + 35999.0502909 * T, Mm = 134.9633964 + 477198.8675055 * T;
    var D = 297.8501921 + 445267.1114034 * T, F = 93.2720950 + 483202.0175233 * T;
    var sunLon = 280.46646 + 36000.76983 * T + (1.914602 - 0.004817 * T) * sind(M) + 0.019993 * sind(2 * M) + 0.000289 * sind(3 * M) -
      0.00569 - 0.00478 * sind(125.04 - 1934.136 * T);
    var moonLon = 218.3164477 + 481267.88123421 * T + 6.288774 * sind(Mm) + 1.274027 * sind(2 * D - Mm) + 0.658314 * sind(2 * D) +
      0.213618 * sind(2 * Mm) - 0.185116 * sind(M) - 0.114332 * sind(2 * F) + 0.058793 * sind(2 * D - 2 * Mm) +
      0.057066 * sind(2 * D - M - Mm) + 0.053322 * sind(2 * D + Mm) + 0.045758 * sind(2 * D - M);
    var moonKm = 385000.56 - 20905.355 * cosd(Mm) - 3699.111 * cosd(2 * D - Mm) - 2955.968 * cosd(2 * D) - 569.925 * cosd(2 * Mm);
    return { sun: norm(sunLon), elong: norm(moonLon - sunLon), moonKm: moonKm };
  }
  function crosses(a, b, target) { return (target - a + 360) % 360 < (b - a + 360) % 360; }
  function dayStart(date, offset) { return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset); }
  function fullMoonOn(date) { return crosses(meeus(dayStart(date, 0)).elong, meeus(dayStart(date, 1)).elong, 180); }

  /**
   * Returns notes on the sky events of the local calendar day of `date` at latitude `lat`, most notable first, such as
   * "June solstice · longest day of the year" or "Full moon tonight".
   */
  function events(date, lat) {
    var out = [], north = lat >= 0, a = meeus(dayStart(date, 0)), b = meeus(dayStart(date, 1));
    if (crosses(a.sun, b.sun, 0)) out.push("March equinox · day and night nearly equal");
    if (crosses(a.sun, b.sun, 90)) out.push("June solstice · " + (north ? "longest day" : "longest night") + " of the year");
    if (crosses(a.sun, b.sun, 180)) out.push("September equinox · day and night nearly equal");
    if (crosses(a.sun, b.sun, 270)) out.push("December solstice · " + (north ? "longest night" : "longest day") + " of the year");
    if (crosses(a.elong, b.elong, 180)) {
      var supermoon = Math.min(a.moonKm, b.moonKm) < SUPERMOON_KM, blue = false;
      for (var day = dayStart(date, -1); !blue && day.getMonth() === date.getMonth(); day = dayStart(day, -1)) blue = fullMoonOn(day);
      out.push((supermoon && blue ? "Super blue moon" : supermoon ? "Supermoon" : blue ? "Blue moon" : "Full moon") + " tonight");
    }
    SHOWERS.forEach(function (s) {
      if (s[0] === date.getMonth() && s[1] === date.getDate() && (north || !s[3])) out.push(s[2] + " meteor shower peaks tonight");
    });
    if (crosses(a.elong, b.elong, 0)) out.push("New moon tonight · dark skies for stargazing");
    return out;
  }

  return { sun: sun, moon: moon, events: events };
})();
if (typeof module !== "undefined") module.exports = Astro;
