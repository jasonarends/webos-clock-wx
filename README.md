# Clock & WX

[![Available on Awesome webOS](https://img.shields.io/badge/Available_on-Awesome_webOS-fc60a8?style=flat-square&logo=awesomelists&logoColor=white)](https://tolgakurtuluss.github.io/awesome-webos/)

Clock & WX is a clock and weather screensaver for rooted LG webOS TVs. It replaces LG's built-in screensaver, the one that appears after a few minutes of idle time. It doesn't replace Gallery or Always Ready.

- 12 styles: Hairline, Ink, Roll, Dial, Split, Words, Rings, Segment, Horizon, Atmosphere, Board, and Almanac.
- Weather from [Open-Meteo](https://open-meteo.com/). It's free and needs no API key.
- Horizon shows the real sun and moon position and the moon phase.
- Atmosphere and Horizon skies follow the real sun altitude and grey out with cloud cover.
- Faces drift slightly every minute to reduce burn-in.
- Almanac notes equinoxes, solstices, full moons, and meteor shower peaks.
- Most styles hide a few rare surprises. Watch long enough and you'll find them.

## Requirements

- A rooted LG TV with [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel).
- webOS 25 or 26. `apply.sh` supports only the Flutter screensaver of those versions. Older webOS isn't supported.

Tested on an LG C2 (OLED65C2PUA) with webOS 25 (firmware 10.3.1).

## Install

Clock & WX isn't in the default Homebrew Channel catalog. It has its own repository, which this project's Release workflow publishes. You can install from that repository, or install the `.ipk` file yourself.

### Install from Homebrew Channel

To install Clock & WX and get updates in Homebrew Channel, add the repository once:

1. On the TV, open Homebrew Channel, and then open **Settings**.
1. Under **Repositories**, select **Add repository**.
1. Enter the repository URL:

   ```text
   https://jasonarends.github.io/webos-clock-wx/apps.json
   ```

1. Select the **Add repository** button.
1. Go back to the app list, select **Clock & WX**, and then select **Install**.

Homebrew Channel checks the SHA-256 of the downloaded `.ipk` against the repository index.

To update, open Clock & WX in Homebrew Channel. When a newer version is available, the details page shows `(installed: X)`, where `X` is your current version. Select **Install** again, and then open Clock & WX once. Your settings are kept, but the screensaver uses the defaults until the app opens or the TV restarts.

### Install the .ipk manually

To install without Homebrew Channel's repository:

1. Download `com.jasonarends.clockwx_VERSION_all.ipk` from [GitHub Releases](https://github.com/jasonarends/webos-clock-wx/releases). Check it against `SHA256SUMS` from the same release.
1. Install the file with one of these methods:

   - From a computer with the webOS CLI, where `TV` is your TV's device name:

     ```sh
     ares-install --device TV com.jasonarends.clockwx_VERSION_all.ipk
     ```

   - Over root SSH, copy the file to the TV as `/tmp/clockwx.ipk`, then run:

     ```sh
     luna-send -n 1 luna://com.webos.appInstallService/dev/install '{"id":"com.jasonarends.clockwx","ipkUrl":"/tmp/clockwx.ipk","subscribe":true}'
     ```

To update, install the new `.ipk` the same way, then open Clock & WX once. Your settings are kept, but the screensaver uses the defaults until the app opens or the TV restarts.

## Use

Open **Clock & WX** from the app list. All settings live in the app, because the TV closes the screensaver on any remote button before the page sees the key.

| Setting | What it does |
|---|---|
| Style | Picks one of the 12 styles. Press left or right to change it. |
| Change style | Rotates through the styles on a timer. Optional. |
| Segment color | Sets the color of the Segment style. |
| Temperature | Switches between °F and °C. |
| City | Searches for the city to show weather for. |
| Screensaver | Switches between Clock & WX and LG's default. |
| Start at boot | Re-applies Clock & WX after each restart. Homebrew Channel runs the hook in `/var/lib/webosbrew/init.d` at boot. |
| Show screensaver now | Previews the screensaver full screen. |

To close the screensaver, press any remote button.

If another screensaver replacement, such as Aerial, also starts at boot, the Clock & WX hook (`60-clockwx`) runs later and wins. Turning off the other one is cleaner.

## Uninstall or revert

To go back to LG's screensaver, select **Screensaver** and choose **LG default**. Then turn off **Start at boot** before you uninstall the app.

Alternatively, run these commands over SSH:

```sh
sh /media/developer/apps/usr/palm/applications/com.jasonarends.clockwx/assets/apply.sh revert
sh /media/developer/apps/usr/palm/applications/com.jasonarends.clockwx/assets/apply.sh autostart off
```

A reboot without the boot hook also restores LG's screensaver.

## How it works

`assets/apply.sh` bind-mounts the `assets/` directory over `/usr/palm/applications/com.webos.app.screensaver`. It then makes the app manager reread the app, and the screensaver page sets manual screensaver mode.

The mount and reread approach comes from [webOS Aerial Screensaver](https://github.com/aabytt/webos-custom-screensaver-aerial) (MIT).

## Privacy

The TV talks only to Open-Meteo, for the forecast and city search. Requests include the coordinates of the city you choose.

## Development

- To run the tests, run `npm test`. It uses `node --test` and has no dependencies.
- To build the `.ipk`, run `tools/package.sh [OUTDIR]`. `OUTDIR` defaults to `dist`. It needs `ar`, `tar`, and ImageMagick `convert`.
- The versions in `appinfo.json` and `assets/appinfo.json` must match. The build fails otherwise.
- To release, push a tag such as `vX.Y.Z`. The tag must match the `appinfo.json` version. The Release workflow runs the tests, builds the `.ipk`, and attaches it and `SHA256SUMS` to a GitHub release. The workflow also runs `tools/repo-index.js` to build `apps.json`, which includes the `.ipk` SHA-256, and deploys it to GitHub Pages as the Homebrew Channel repository index.

## Credits and license

The code is MIT licensed. See `LICENSE`.

- Weather: [Open-Meteo](https://open-meteo.com/).
- Airports: [OurAirports](https://ourairports.com/data/), public domain. The Board's occasional departures listing is invented: only the airport code and city names are real. Rebuild `assets/airports.js` with `python3 tools/airports.py airports.csv assets/airports.js`.
- Fonts: Jost and Fraunces, under the SIL Open Font License 1.1. See `assets/fonts/Jost-OFL.txt` and `assets/fonts/Fraunces-OFL.txt`.
