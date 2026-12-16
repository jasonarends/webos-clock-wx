(function () {
  "use strict";

  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 461, ESC: 27 };
  var SAVED = "/var/lib/webosbrew/clockwx/settings.json";
  var appDir = decodeURIComponent(location.pathname).replace(/\/[^\/]*$/, "");
  var script = appDir + "/assets/apply.sh";

  var settings = Lib.normalizeSettings(null);
  var sys = { screensaver: "unknown", autostart: false, otherHooks: "" };
  var focus = 0, busy = false, saveTimer = 0, previewTimer = 0;
  var bridges = [];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  function luna(uri, params) {
    return new Promise(function (resolve) {
      if (typeof PalmServiceBridge === "undefined") { resolve({ returnValue: false, errorText: "Not running on a TV" }); return; }
      var b = new PalmServiceBridge();
      bridges.push(b);
      b.onservicecallback = function (msg) {
        bridges.splice(bridges.indexOf(b), 1);
        var r;
        try { r = JSON.parse(msg); } catch (e) { r = { returnValue: false, errorText: String(msg) }; }
        resolve(r);
      };
      b.call(uri, JSON.stringify(params || {}));
    });
  }

  var execQueue = Promise.resolve();
  function exec(command) {
    var run = execQueue.then(function () { return luna("luna://org.webosbrew.hbchannel.service/exec", { command: command }); });
    execQueue = run.catch(function () {});
    return run;
  }

  function quoted(s) { return "'" + s.replace(/'/g, "'\\''") + "'"; }
  function runScript(args) { return exec("sh " + quoted(script) + " " + args); }

  function lastLine(r) {
    var text = (r.stderrString || "") + (r.errorText || "");
    var lines = text.trim().split("\n").filter(Boolean);
    return lines.length ? lines[lines.length - 1].replace(/^\[.\]\s*/, "") : "";
  }

  function status(text, isError) {
    var s = $("status");
    s.textContent = text;
    s.className = isError ? "err" : "";
  }

  function rotateLabel(v) {
    if (!v) return "Never";
    if (v < 60) return "Every " + v + " minutes";
    return v === 60 ? "Every hour" : "Every " + v / 60 + " hours";
  }

  function screensaverLabel() {
    return { clockwx: "Clock & WX", outdated: "Clock & WX (updating)", stock: "LG default", other: "Another app", unknown: "Checking…" }[sys.screensaver];
  }

  var ROWS = [
    { id: "face", label: "Style", values: function () { return Lib.FACES.map(function (f) { return f[0]; }); },
      show: function (v) { return Lib.FACES.filter(function (f) { return f[0] === v; })[0][1]; } },
    { id: "rotateMinutes", label: "Change style", values: function () { return Lib.ROTATE_MINUTES; }, show: rotateLabel },
    { id: "segColor", label: "Segment color", values: function () { return Lib.SEG_COLORS.map(function (c) { return c[0]; }); },
      show: function (v) {
        var c = Lib.SEG_COLORS.filter(function (x) { return x[0] === v; })[0];
        return '<i class="sw" style="background:' + c[2] + '"></i>' + c[1];
      } },
    { id: "units", label: "Temperature", values: function () { return ["F", "C"]; }, show: function (v) { return "°" + v; } },
    { id: "location", label: "City", press: openSearch, show: function (v) { return v ? esc(v.name) : "Choose…"; } },
    { id: "screensaver", label: "Screensaver", press: toggleScreensaver, show: screensaverLabel },
    { id: "autostart", label: "Start at boot", press: toggleAutostart, show: function () { return sys.autostart ? "On" : "Off"; } },
    { id: "test", label: "", button: true, press: showNow, show: function () { return "Show screensaver now"; } }
  ];

  function valueOf(row) { return row.id in settings ? settings[row.id] : sys[row.id]; }

  function render() {
    $("rows").innerHTML = ROWS.map(function (row, i) {
      var cycles = !!row.values, dimmed = row.id === "segColor" && settings.face !== "segment" && !settings.rotateMinutes;
      return '<li class="' + (i === focus ? "focus " : "") + (row.button ? "button " : "") + (dimmed ? "off" : "") + '">' +
        '<span class="lab">' + row.label + '</span><span class="val">' + (cycles ? '<span class="arrow">‹</span>' : '') +
        row.show(valueOf(row)) + (cycles ? '<span class="arrow">›</span>' : '') + '</span></li>';
    }).join("");
    var idx = Lib.FACES.map(function (f) { return f[0]; }).indexOf(settings.face);
    $("caption").textContent = (idx + 1) + " of " + Lib.FACES.length + " · " + Lib.FACES[idx][1] +
      (settings.rotateMinutes ? " · then the next style " + rotateLabel(settings.rotateMinutes).toLowerCase() : "");
  }

  function refreshPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      $("preview").src = "assets/index.html?preview=" + encodeURIComponent(JSON.stringify(settings));
    }, 350);
  }

  function base64(text) { return btoa(unescape(encodeURIComponent(text))); }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      runScript("save " + base64(JSON.stringify(settings))).then(function (r) {
        if (r.returnValue === false) status("Couldn't save: " + lastLine(r), true);
      });
    }, 500);
  }

  function change(row, dir) {
    if (!row.values) return;
    var vals = row.values(), i = vals.indexOf(settings[row.id]);
    settings[row.id] = vals[(i + dir + vals.length) % vals.length];
    render();
    refreshPreview();
    save();
  }

  function readStatus() {
    return runScript("status").then(function (r) {
      if (r.returnValue === false) {
        status("Clock & WX needs root access through Homebrew Channel. " + lastLine(r), true);
        return;
      }
      try { sys = JSON.parse(r.stdoutString); } catch (e) { status("Couldn't read the screensaver status.", true); }
      if (sys.screensaver === "outdated") return longTask("Switching the screensaver to this version of Clock & WX…", "apply");
      if (sys.screensaver === "other") status("Another app's screensaver is mounted. Select Screensaver to switch to Clock & WX.");
      else if (sys.otherHooks && !sys.autostart) status("Another screensaver app (" + sys.otherHooks.replace(/(^|\s)\d+-/g, "$1") + ") takes over again when the TV restarts. Turn on Start at boot to keep Clock & WX.");
      render();
    });
  }

  function longTask(message, args) {
    if (busy) return Promise.resolve(false);
    busy = true;
    status(message);
    return runScript(args).then(function (r) {
      busy = false;
      var ok = r.returnValue !== false;
      status(lastLine(r) || (ok ? "Done" : "Failed"), !ok);
      return readStatus().then(function () { return ok; });
    });
  }

  function toggleScreensaver() {
    if (sys.screensaver === "clockwx") longTask("Putting LG's screensaver back…", "revert");
    else longTask("Making Clock & WX the screensaver…", "apply");
  }

  function toggleAutostart() { longTask(sys.autostart ? "Turning off start at boot…" : "Turning on start at boot…", "autostart " + (sys.autostart ? "off" : "on")); }

  function showNow() {
    clearTimeout(saveTimer);
    runScript("save " + base64(JSON.stringify(settings))).then(function () {
      return longTask("Starting the screensaver…", "show");
    });
  }

  var search = { open: false, focus: -1, results: [], timer: 0, seq: 0 };

  function openSearch() {
    search.open = true;
    search.focus = -1;
    $("search").hidden = false;
    $("query").value = "";
    renderResults();
    $("query").focus();
  }

  function closeSearch() {
    search.open = false;
    $("query").blur();
    $("search").hidden = true;
  }

  function renderResults() {
    $("query").className = search.focus < 0 ? "focus" : "";
    $("results").innerHTML = search.results.map(function (r, i) {
      var where = [r.admin1, r.country].filter(Boolean).join(", ");
      return '<li class="' + (i === search.focus ? "focus" : "") + '">' + esc(r.name) + '<small>' + esc(where) + '</small></li>';
    }).join("");
  }

  function runSearch(thenPick) {
    var q = $("query").value.trim(), seq = ++search.seq;
    if (q.length < 2) { search.results = []; renderResults(); return; }
    fetch(Lib.geocodeUrl(q)).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) {
      if (seq !== search.seq) return;
      search.results = (j.results || []).slice(0, 5);
      if (thenPick && search.results.length) { search.focus = 0; $("query").blur(); }
      renderResults();
    }).catch(function () {
      if (seq === search.seq) status("Couldn't reach the city search. Check the TV's internet connection.", true);
    });
  }

  function pickResult() {
    var r = search.results[search.focus];
    settings.location = Lib.normalizeSettings({ location: { name: r.name, lat: r.latitude, lon: r.longitude } }).location;
    closeSearch();
    render();
    refreshPreview();
    save();
  }

  function onSearchKey(e) {
    var n = search.results.length;
    if (e.keyCode === KEY.BACK || e.keyCode === KEY.ESC) { closeSearch(); e.preventDefault(); return; }
    if (e.keyCode === KEY.DOWN && n) { search.focus = Math.min(n - 1, search.focus + 1); $("query").blur(); renderResults(); e.preventDefault(); return; }
    if (e.keyCode === KEY.UP && search.focus >= 0) {
      search.focus--;
      if (search.focus < 0) $("query").focus();
      renderResults();
      e.preventDefault();
      return;
    }
    if (e.keyCode === KEY.OK) {
      if (search.focus >= 0) { pickResult(); e.preventDefault(); }
      else { clearTimeout(search.timer); runSearch(true); }
    }
  }

  $("query").addEventListener("input", function () {
    clearTimeout(search.timer);
    search.timer = setTimeout(function () { runSearch(false); }, 600);
  });

  document.addEventListener("keydown", function (e) {
    if (search.open) { onSearchKey(e); return; }
    var row = ROWS[focus];
    switch (e.keyCode) {
      case KEY.UP: focus = (focus + ROWS.length - 1) % ROWS.length; render(); break;
      case KEY.DOWN: focus = (focus + 1) % ROWS.length; render(); break;
      case KEY.LEFT: change(row, -1); break;
      case KEY.RIGHT: change(row, 1); break;
      case KEY.OK: if (row.press) row.press(); else change(row, 1); break;
      case KEY.BACK: case KEY.ESC:
        if (window.PalmSystem && window.PalmSystem.platformBack) window.PalmSystem.platformBack();
        else window.close();
        break;
      default: return;
    }
    e.preventDefault();
  });

  render();
  exec("cat " + SAVED + " 2>/dev/null || cat " + quoted(appDir + "/assets/settings.json")).then(function (r) {
    var raw = null;
    try { raw = JSON.parse(r.stdoutString); } catch (e) { raw = null; }
    settings = Lib.normalizeSettings(raw);
    if (!settings.location) {
      focus = ROWS.map(function (x) { return x.id; }).indexOf("location");
      status("Choose a city to show the weather.");
    }
    render();
    refreshPreview();
    return readStatus();
  });
})();
