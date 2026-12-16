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
  return { sun: sun, moon: moon };
})();
if (typeof module !== "undefined") module.exports = Astro;
