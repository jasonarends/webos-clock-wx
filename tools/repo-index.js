'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

const REPO = 'https://github.com/jasonarends/webos-clock-wx';
const SHORT_DESCRIPTION = 'Clock and weather screensaver with animated styles, live weather, and the real sun and moon. Needs a rooted TV.';

/**
 * Builds a Homebrew Channel repository index that lists one app with its manifest inline.
 * @param {{appinfo: object, ipkName: string, sha256: string, size: number, iconUri: string}} pkg
 * @return {object} The index, in the shape of repo.webosbrew.org/api/apps.json.
 */
function buildIndex(pkg) {
  const {appinfo, ipkName, sha256, size, iconUri} = pkg;
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`Bad sha256 "${sha256}": pass the ipk's hex SHA-256.`);
  const manifest = {
    id: appinfo.id,
    version: appinfo.version,
    type: appinfo.type,
    title: appinfo.title,
    appDescription: appinfo.appDescription,
    iconUri,
    sourceUrl: REPO,
    rootRequired: true,
    ipkUrl: `${REPO}/releases/download/v${appinfo.version}/${ipkName}`,
    ipkHash: {sha256},
    ipkSize: size,
  };
  return {
    paging: {page: 1, count: 1, maxPage: 1, itemsTotal: 1, prevUrl: null, nextUrl: null},
    packages: [{
      id: appinfo.id,
      title: appinfo.title,
      iconUri,
      manifest,
      category: 'screensaver',
      shortDescription: SHORT_DESCRIPTION,
    }],
  };
}

function main([appinfoPath, ipkPath, iconUri]) {
  if (!iconUri) {
    console.error('Usage: node tools/repo-index.js APPINFO_JSON IPK ICON_URI > apps.json');
    process.exit(2);
  }
  const ipk = fs.readFileSync(ipkPath);
  const index = buildIndex({
    appinfo: JSON.parse(fs.readFileSync(appinfoPath, 'utf8')),
    ipkName: path.basename(ipkPath),
    sha256: crypto.createHash('sha256').update(ipk).digest('hex'),
    size: ipk.length,
    iconUri,
  });
  process.stdout.write(JSON.stringify(index, null, 2) + '\n');
}

if (require.main === module) main(process.argv.slice(2));

module.exports = {buildIndex};
