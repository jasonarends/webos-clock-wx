'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {buildIndex} = require('../tools/repo-index.js');

const appinfo = {id: 'com.jasonarends.clockwx', version: '1.2.3', type: 'web', title: 'Clock & WX', appDescription: 'x'};
const pkg = {appinfo, ipkName: 'com.jasonarends.clockwx_1.2.3_all.ipk', sha256: 'a'.repeat(64), size: 10, iconUri: 'https://example.test/icon.png'};

test('index lists the app with an inline manifest pointing at the tagged release', () => {
  const index = buildIndex(pkg);
  assert.equal(index.packages.length, 1);
  const [entry] = index.packages;
  assert.equal(entry.id, appinfo.id);
  assert.equal(entry.manifest.version, '1.2.3');
  assert.equal(entry.manifest.ipkUrl, 'https://github.com/jasonarends/webos-clock-wx/releases/download/v1.2.3/com.jasonarends.clockwx_1.2.3_all.ipk');
  assert.deepEqual(entry.manifest.ipkHash, {sha256: 'a'.repeat(64)});
  assert.equal(entry.manifest.rootRequired, true);
});

test('index rejects a hash that is not hex SHA-256', () => {
  assert.throws(() => buildIndex({...pkg, sha256: 'abc'}), /Bad sha256/);
});
