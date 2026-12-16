(function () {
  "use strict";

  var WX_EVERY = 15 * 60000, WX_RETRY = 2 * 60000, WX_CACHE = "clockwx.forecast";
  var params = new URLSearchParams(location.search);
  var preview = params.has("preview");
  var state = { settings: null, wx: null, lat: 0, lon: 0 };
  var faceEl = document.getElementById("face"), bgEl = document.getElementById("bg");
  var cur = null, curName = "", driftX = 0, driftY = 0, wxTimer = 0;

  function loadSettings(done) {
    if (preview) {
      var raw = null;
      try { raw = JSON.parse(params.get("preview")); } catch (e) { raw = null; }
      done(Lib.normalizeSettings(raw));
      return;
    }
    var x = new XMLHttpRequest();
    x.open("GET", "settings.json?" + Date.now());
    x.onload = function () {
      var raw = null;
      try { raw = JSON.parse(x.responseText); } catch (e) { raw = null; }
      done(Lib.normalizeSettings(raw));
    };
    x.onerror = function () { done(Lib.normalizeSettings(null)); };
    x.send();
  }

  function cacheKey() { var l = state.settings.location; return l.lat + "," + l.lon + "," + state.settings.units; }

  function useForecast(j) {
    state.wx = Lib.parseForecast(j);
    if (cur) cur.wx();
  }

  function loadCachedForecast() {
    try {
      var c = JSON.parse(localStorage.getItem(WX_CACHE));
      if (c && c.key === cacheKey() && Date.now() - c.time < 2 * WX_EVERY) { useForecast(c.data); return true; }
    } catch (e) { localStorage.removeItem(WX_CACHE); }
    return false;
  }

  function fetchWx() {
    clearTimeout(wxTimer);
    var l = state.settings.location;
    fetch(Lib.forecastUrl(l.lat, l.lon, state.settings.units)).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      useForecast(j);
      try { localStorage.setItem(WX_CACHE, JSON.stringify({ key: cacheKey(), time: Date.now(), data: j })); } catch (e) { localStorage.removeItem(WX_CACHE); }
      wxTimer = setTimeout(fetchWx, WX_EVERY);
    }).catch(function () {
      wxTimer = setTimeout(fetchWx, WX_RETRY);
    });
  }

  function center() {
    var k = cur && cur.driftScale !== undefined ? cur.driftScale : 1;
    faceEl.style.top = (cur && cur.anchorY || 50) + "%";
    faceEl.style.transform = "translate(-50%,-50%) translate(" + driftX * k + "px," + driftY * k + "px)";
  }

  function drift() {
    driftX = (Math.random() - .5) * 360;
    driftY = (Math.random() - .5) * 220;
    center();
  }

  function show(name) {
    curName = name;
    faceEl.style.opacity = 0;
    bgEl.style.opacity = 0;
    setTimeout(function () {
      if (cur && cur.stop) cur.stop();
      cur = Faces.create(name, { face: faceEl, bg: bgEl, state: state });
      cur.tick(Lib.clockParts(new Date()));
      cur.wx();
      center();
      bgEl.style.opacity = 1;
      faceEl.style.opacity = 1;
    }, cur ? 1200 : 0);
  }

  function wanted() {
    return preview ? state.settings.face : Lib.faceAt(state.settings, new Date());
  }

  function start(settings) {
    state.settings = settings;
    var l = settings.location;
    state.lat = l ? l.lat : 40;
    state.lon = l ? l.lon : -new Date().getTimezoneOffset() / 4;
    if (l && !(loadCachedForecast() && preview)) fetchWx();
    show(wanted());
    setInterval(function () {
      if (wanted() !== curName) show(wanted());
      else if (cur) cur.tick(Lib.clockParts(new Date()));
    }, 1000);
    setInterval(drift, 60000);
  }

  if (!preview) {
    if (typeof PalmServiceBridge !== "undefined") {
      window.screenSaverBridge = new PalmServiceBridge();
      window.screenSaverBridge.call("luna://com.webos.service.screenmanager/setScreenSaverMode",
        JSON.stringify({ appId: "com.webos.app.screensaver", mode: "manual" }));
    }
    document.addEventListener("keydown", function () { window.close(); });
  }

  loadSettings(start);
})();
