#!/bin/sh
set -u

APP_ID=com.webos.app.screensaver
APP_DIR=/usr/palm/applications/$APP_ID
ASSETS_DIR=$(dirname "$(realpath "$0")")
STATE_DIR=/var/lib/webosbrew/clockwx
SAVED_SETTINGS=$STATE_DIR/settings.json
HOOK=/var/lib/webosbrew/init.d/60-clockwx
LOCK=/run/clockwx-apply.lock
REREAD_IPK=$STATE_DIR/reread.ipk
SAM=luna://com.webos.applicationManager
BLOCK_SCHEMA=/etc/palm/schemas/sam/applicationManager.blockSystemApp.schema
WEB_TYPE='"type": *"web"'

say() { echo "$*" >&2; }

luna_call() {
    reply=$(timeout 8 luna-send -n 1 "$1" "$2" </dev/null 2>/dev/null)
    echo "$reply" | grep -qiE "$3"
}

sam_call() { luna_call "$SAM/$1" "$2" "$3"; }

sam_reports() {
    i=0
    while [ "$i" -lt 10 ]; do
        sam_call getAppInfo "{\"id\":\"$APP_ID\"}" "$1" && return 0
        i=$((i + 1))
        sleep 1
    done
    return 1
}

sam_running() { systemctl is-active -q sam.service; }

release_block() {
    tries=$1
    i=1
    while :; do
        sam_call releaseBlockSystemApp "{\"id\":\"$APP_ID\"}" '"returnValue": *true|"errorText": *"[^"]*not +blocked' && return 0
        [ "$i" -ge "$tries" ] && return 1
        i=$((i + 1))
        sleep 1
    done
}

request_reload() {
    mkdir -p "$STATE_DIR"
    echo "not an ipk" > "$REREAD_IPK"
    luna_call "luna://com.webos.appInstallService/dev/install" \
        "{\"id\":\"$APP_ID\",\"ipkUrl\":\"$REREAD_IPK\",\"subscribe\":false}" . || true
}

sam_reread_by_block() {
    force=
    grep -q '"forceBlockSystemApp"' "$BLOCK_SCHEMA" 2>/dev/null && force=',"forceBlockSystemApp":false'
    if ! sam_call blockSystemApp "{\"id\":\"$APP_ID\"$force}" '"returnValue": *true|"errorText": *"[^"]*already +blocked'; then
        release_block 1 || true
        return 1
    fi
    release_block 3 || return 2
    sam_reports "$WEB_TYPE"
}

sam_reread_by_reload() {
    for try in 1 2; do
        request_reload
        sam_reports "$1" && return 0
        say "[~] Retrying the app manager reread ($try)"
    done
    return 1
}

mounted_here() { findmnt "$APP_DIR" >/dev/null 2>&1; }

same_dir() { [ "$(stat -c %d:%i "$1")" = "$(stat -c %d:%i "$2")" ]; }

mounted_ours() { mounted_here && same_dir "$ASSETS_DIR" "$APP_DIR"; }

take_lock() {
    if ! mkdir "$LOCK" 2>/dev/null; then
        say "[-] Clock & WX is already applying or reverting. Try again in a moment."
        exit 1
    fi
    trap 'rmdir "$LOCK" 2>/dev/null' EXIT
    trap 'exit 1' INT TERM HUP
}

restore_settings() {
    [ -s "$SAVED_SETTINGS" ] || return 0
    head -c 1 "$SAVED_SETTINGS" | grep -q '{' || return 0
    cmp -s "$SAVED_SETTINGS" "$ASSETS_DIR/settings.json" && return 0
    cat "$SAVED_SETTINGS" > "$ASSETS_DIR/settings.json"
}

json_bool() { if "$@"; then echo true; else echo false; fi; }

status() {
    if mounted_ours; then screensaver=clockwx
    elif mounted_here && grep -q '"vendor": *"Clock & WX"' "$APP_DIR/appinfo.json" 2>/dev/null; then screensaver=outdated
    elif mounted_here; then screensaver=other
    else screensaver=stock
    fi
    autostart=$(json_bool [ -L "$HOOK" ])
    others=$(find /var/lib/webosbrew/init.d -name '*screensaver*' 2>/dev/null | sed 's|.*/||' | tr '\n' ' ')
    printf '{"screensaver":"%s","autostart":%s,"otherHooks":"%s"}\n' "$screensaver" "$autostart" "${others% }"
}

save() {
    case "$1" in
        *[!A-Za-z0-9+/=]*|"") say "[-] Settings must be base64."; exit 1 ;;
    esac
    mkdir -p "$STATE_DIR"
    tmp=$SAVED_SETTINGS.new
    echo "$1" | base64 -d > "$tmp" || { rm -f "$tmp"; say "[-] Could not decode the settings."; exit 1; }
    if ! head -c 1 "$tmp" | grep -q '{'; then
        rm -f "$tmp"
        say "[-] The settings are not a JSON object."
        exit 1
    fi
    mv "$tmp" "$SAVED_SETTINGS"
    cat "$SAVED_SETTINGS" > "$ASSETS_DIR/settings.json"
    say "[+] Saved"
}

apply() {
    take_lock
    restore_settings
    if ! mounted_here && ! grep -q '"type" *: *"flutter"' "$APP_DIR/appinfo.json" 2>/dev/null; then
        say "[-] This TV's screensaver is not the Flutter app of webOS 25 or 26, so Clock & WX can't replace it."
        exit 1
    fi
    if mounted_here && ! mounted_ours; then
        say "[~] Replacing another screensaver mounted at $APP_DIR"
        umount -l "$APP_DIR"
    fi
    if mounted_ours; then
        sam_running && release_block 1
        if ! sam_running || sam_call getAppInfo "{\"id\":\"$APP_ID\"}" "$WEB_TYPE"; then
            say "[~] Clock & WX is already the screensaver"
            return 0
        fi
    else
        mount --bind "$ASSETS_DIR" "$APP_DIR" || { say "[-] Could not mount the screensaver."; exit 1; }
    fi
    if ! sam_running; then
        say "[+] Clock & WX is the screensaver"
        return 0
    fi
    rc=0
    sam_reread_by_block || rc=$?
    if [ "$rc" -eq 2 ]; then
        umount -l "$APP_DIR"
        say "[-] The app manager kept the screensaver blocked, so none can start. Apply again, or run:"
        say "    luna-send -n 1 $SAM/releaseBlockSystemApp '{\"id\":\"$APP_ID\"}'"
        exit 1
    fi
    if [ "$rc" -ne 0 ] && ! sam_reread_by_reload "$WEB_TYPE"; then
        umount -l "$APP_DIR"
        request_reload
        say "[-] The app manager didn't pick up Clock & WX, so LG's screensaver stays. Apply again after a reboot."
        exit 1
    fi
    say "[+] Clock & WX is the screensaver"
}

revert() {
    take_lock
    if mounted_here; then
        umount -l "$APP_DIR" || { say "[-] Could not unmount $APP_DIR"; exit 1; }
    fi
    if sam_running; then
        release_block 1 || true
        stock=$(sed -n 's/.*"type" *: *"\([^"]*\)".*/\1/p' "$APP_DIR/appinfo.json" | head -n 1)
        if [ -n "$stock" ] && ! sam_call getAppInfo "{\"id\":\"$APP_ID\"}" "\"type\": *\"$stock\""; then
            sam_reread_by_reload "\"type\": *\"$stock\"" || say "[~] The app manager hasn't reread LG's screensaver yet; a reboot finishes it."
        fi
    fi
    say "[+] LG's screensaver is back"
}

show() {
    mounted_ours || apply
    luna_call "$SAM/closeByAppId" "{\"id\":\"$APP_ID\"}" . || true
    sleep 1
    if luna_call luna://com.webos.service.tvpower/power/turnOnScreenSaver '{}' '"returnValue": *true'; then
        say "[+] Showing the screensaver"
    else
        echo "turnOnScreenSaver: $reply" >&2
        say "[-] The TV didn't start the screensaver. Try again in a moment."
        exit 1
    fi
}

autostart() {
    case "$1" in
        on) mkdir -p "$(dirname "$HOOK")" && ln -sf "$ASSETS_DIR/apply.sh" "$HOOK" && say "[+] Starts at boot" ;;
        off) rm -f "$HOOK" && say "[+] Doesn't start at boot" ;;
        *) say "[-] Use: autostart on|off"; exit 1 ;;
    esac
}

case "${1:-apply}" in
    apply|start) apply ;;
    revert) revert ;;
    status) status ;;
    save) save "${2:-}" ;;
    autostart) autostart "${2:-}" ;;
    show) show ;;
    *) say "Usage: apply.sh [apply|revert|status|show|save BASE64|autostart on|off]"; exit 1 ;;
esac
