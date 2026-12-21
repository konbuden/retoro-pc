// Release check for bundled originals: node --test tests/snowlight-assets.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { RGBELoader } from '../games/snowlight/vendor/RGBELoader.js';

const gameRoot = fileURLToPath(new URL('../games/snowlight/', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(gameRoot, 'asset-manifest.json'), 'utf8'));
const channels = {
  snow: ['color', 'normal', 'roughness'],
  road: ['color', 'normal', 'roughness'],
  wood: ['color', 'normal', 'roughness'],
  plaster: ['color', 'normal', 'roughness'],
  environment: ['hdr']
};

function localFile(value) {
  assert.equal(typeof value, 'string');
  assert.match(value, /^assets\/[a-z0-9_.-]+$/i, 'runtime assets must be local and stay inside assets/');
  return path.join(gameRoot, value);
}

test('PBR manifest includes all four surfaces, winter HDR, and source licenses', () => {
  assert.equal(manifest.licenses.assets, 'CC0-1.0');
  assert.equal(manifest.licenses.providerLicenseUrl, 'https://polyhaven.com/license');
  for (const [name, maps] of Object.entries(channels)) {
    const entry = manifest[name];
    assert.ok(entry, `${name} is required`);
    assert.equal(entry.license, 'CC0-1.0');
    assert.match(entry.source, /^https:\/\/polyhaven\.com\/a\/[a-z0-9_-]+$/);
    for (const channel of maps) {
      localFile(entry[channel]);
      assert.ok(entry.downloads[channel], `${name}.${channel} has no provenance`);
      assert.match(entry.downloads[channel].url, /^https:\/\/dl\.polyhaven\.org\/file\/ph-assets\//);
    }
  }
});

test('all thirteen local originals match their declared source bytes and checksums', async t => {
  let count = 0;
  let totalBytes = 0;
  for (const [name, maps] of Object.entries(channels)) {
    for (const channel of maps) await t.test(`${name}.${channel}`, async () => {
      const entry = manifest[name];
      const original = entry.downloads[channel];
      const data = await readFile(localFile(entry[channel]));
      assert.equal(data.byteLength, original.bytes, 'file must not be truncated or replaced by an LFS pointer');
      assert.equal(createHash('md5').update(data).digest('hex'), original.md5);
      if (channel !== 'hdr') {
        assert.equal(data.readUInt16BE(0), 0xffd8, 'texture is a JPEG binary');
        assert.equal(data.readUInt16BE(data.length - 2), 0xffd9, 'JPEG contains its end marker');
      }
      count++;
      totalBytes += data.byteLength;
    });
  }
  assert.equal(count, 13);
  assert.ok(totalBytes < 20 * 1024 * 1024, 'bundled texture download budget is 20 MiB');
  t.diagnostic(`${count} verified assets, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB total`);
});

test('bundled winter HDR is readable by the actual runtime RGBE loader', async () => {
  const buffer = await readFile(localFile(manifest.environment.hdr));
  const header = buffer.subarray(0, 512).toString('ascii');
  assert.match(header, /^#\?RADIANCE/);
  assert.match(header, /FORMAT=32-bit_rle_rgbe/);
  assert.match(header, /-Y 512 \+X 1024/);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const parsed = new RGBELoader().parse(arrayBuffer);
  assert.equal(parsed.width, 1024);
  assert.equal(parsed.height, 512);
  assert.equal(parsed.data.length, 1024 * 512 * 4);
  assert.ok(parsed.data.some(value => value !== 0), 'HDR must contain illumination data');
});
