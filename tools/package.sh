#!/bin/sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
out=$(mkdir -p "${1:-$root/dist}" && cd "${1:-$root/dist}" && pwd)
id=$(sed -n 's/.*"id": *"\([^"]*\)".*/\1/p' "$root/appinfo.json")
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$root/appinfo.json")
screensaver_version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$root/assets/appinfo.json")
npm_version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$root/package.json")
if [ "$version" != "$screensaver_version" ] || [ "$version" != "$npm_version" ]; then
    echo "Versions differ: appinfo.json $version, assets/appinfo.json $screensaver_version, package.json $npm_version. Set all three to the same version." >&2
    exit 1
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
app=$work/data/usr/palm/applications/$id
mkdir -p "$app" "$work/data/usr/palm/packages/$id" "$work/control"

cp "$root/index.html" "$root/app.js" "$root/app.css" "$root/appinfo.json" "$app/"
cp -R "$root/assets" "$app/assets"
chmod 755 "$app/assets/apply.sh"
convert -background none -density 300 "$root/icon.svg" -resize 80x80 "$app/icon.png"
convert -background none -density 300 "$root/icon.svg" -resize 130x130 "$app/largeIcon.png"

printf '{\n  "id": "%s",\n  "version": "%s",\n  "app": "%s"\n}\n' "$id" "$version" "$id" > "$work/data/usr/palm/packages/$id/packageinfo.json"
size=$(du -sk "$work/data" | cut -f1)
cat > "$work/control/control" <<CONTROL
Package: $id
Version: $version
Section: misc
Priority: optional
Architecture: all
Installed-Size: $size
Maintainer: Jason Arends
Description: Clock and weather screensaver for LG webOS TVs
webOS-Package-Format-Version: 2
webOS-Packager-Version: x.y.x
CONTROL
echo 2.0 > "$work/debian-binary"

mtime=$(git -C "$root" log -1 --format=%ct 2>/dev/null || date +%s)
pack() { tar --owner=0 --group=0 --numeric-owner --sort=name --mtime="@$mtime" -czf "$@"; }
(cd "$work/control" && pack "$work/control.tar.gz" ./control)
(cd "$work/data" && pack "$work/data.tar.gz" .)

ipk=$out/${id}_${version}_all.ipk
rm -f "$ipk"
(cd "$work" && ar rcD "$ipk" debian-binary control.tar.gz data.tar.gz)
echo "$ipk"
