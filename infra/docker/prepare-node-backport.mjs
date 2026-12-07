import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
} from 'node:fs';
import { join, basename } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyArchive } from './kafka-native-policy.mjs';
const [mode, ...extra] = process.argv.slice(2);
assert.ok(
  ['fetch', 'patch', 'build', 'verify'].includes(mode) && !extra.length,
);
assert.equal(process.platform, 'linux');
assert.ok(['arm64', 'x64'].includes(process.arch));
const pin = JSON.parse(
  readFileSync(new URL('./node-backport-inputs.json', import.meta.url)),
);
const evidence = '/node-evidence',
  archives = join(evidence, 'sources'),
  source = '/node-source/node-v' + pin.version;
const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: 'inherit',
    timeout: 10800000,
    ...options,
  });
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
mkdirSync(archives, { recursive: true });
if (mode === 'fetch') {
  for (const item of pin.inputs) {
    const response = await fetch(item.url, {
      signal: AbortSignal.timeout(120000),
    });
    assert.ok(response.ok);
    const bytes = Buffer.from(await response.arrayBuffer());
    verifyArchive(bytes, item.sha256);
    writeFileSync(join(archives, item.name), bytes);
  }
  writeFileSync(
    join(evidence, 'inputs.json'),
    JSON.stringify(pin, null, 2) + '\n',
  );
} else if (mode === 'patch') {
  for (const item of pin.inputs)
    verifyArchive(readFileSync(join(archives, item.name)), item.sha256);
  assert.ok(
    readFileSync(join(archives, 'SHASUMS256.txt'), 'utf8')
      .split('\n')
      .includes(pin.inputs[0].sha256 + '  ' + pin.inputs[0].name),
  );
  mkdirSync('/node-source');
  run('tar', ['-xf', join(archives, pin.inputs[0].name), '-C', '/node-source']);
  const file = join(source, pin.patchedFile);
  verifyArchive(readFileSync(file), pin.originalSha256);
  function regression() {
    const lib = join(source, 'deps/zstd/lib');
    const cfiles = ['common', 'decompress'].flatMap((dir) =>
      readdirSync(join(lib, dir))
        .filter((x) => x.endsWith('.c'))
        .map((x) => join(lib, dir, x)),
    );
    run('cc', [
      '-O1',
      '-DZSTD_DISABLE_ASM=1',
      '-I' + lib,
      '-I' + join(lib, 'common'),
      '-I' + join(lib, 'decompress'),
      ...cfiles,
      '/tmp/zstd-window-regression.c',
      '-pthread',
      '-o',
      '/tmp/zstd-window-regression',
    ]);
    return spawnSync('/tmp/zstd-window-regression', [], {
      encoding: 'utf8',
      timeout: 10000,
    });
  }
  const red = regression();
  assert.equal(red.status, 1);
  assert.match(red.stderr, /stale_external_history/);
  run(
    'git',
    [
      'apply',
      '--check',
      '--directory=deps/zstd',
      join(archives, 'zstd-security.patch'),
    ],
    { cwd: source },
  );
  run(
    'git',
    ['apply', '--directory=deps/zstd', join(archives, 'zstd-security.patch')],
    { cwd: source },
  );
  verifyArchive(readFileSync(file), pin.patchedSha256);
  const green = regression();
  assert.equal(green.status, 0, green.stderr);
  writeFileSync(
    join(evidence, 'regression.json'),
    JSON.stringify({
      original: 'failed_stale_external_history',
      patched: 'passed',
      patchedFileSha256: pin.patchedSha256,
    }) + '\n',
  );
  copyFileSync(file, join(evidence, 'zstd_decompress_block.patched.c'));
  console.log(
    'Upstream Zstandard regression: original failed, exact patched source passed',
  );
} else if (mode === 'build') {
  run(
    './configure',
    ['--without-npm', '--without-corepack', '--prefix=/usr/local'],
    { cwd: source },
  );
  run('make', ['-j2', 'node'], { cwd: source });
} else {
  const binary = join(source, 'out/Release/node');
  const versions = JSON.parse(
    run(binary, ['-p', 'JSON.stringify(process.versions)'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  );
  assert.equal(versions.node, pin.version);
  assert.equal(versions.modules, pin.abi);
  run(binary, [
    '-e',
    "const a=require('node:assert/strict');a.ok(require('node:tls').rootCertificates.length>100);a.equal(typeof require('node:zlib').createZstdDecompress,'function');",
  ]);
  verifyArchive(readFileSync(join(source, pin.patchedFile)), pin.patchedSha256);
  mkdirSync('/node-runtime/usr/local/bin', { recursive: true });
  mkdirSync('/node-runtime/app', { recursive: true });
  copyFileSync(binary, '/node-runtime/usr/local/bin/node');
  copyFileSync(join(source, 'LICENSE'), '/node-runtime/usr/local/LICENSE');
  const metadata = {
    schemaVersion: 1,
    profile: 'node-zstd-backport-v1',
    officialBinary: false,
    architecture: process.arch === 'x64' ? 'amd64' : 'arm64',
    nodeVersions: versions,
    toolchain: pin.toolchain,
    upstreamPatch: pin.upstreamPatch,
    inputs: pin.inputs,
    patchedFile: pin.patchedFile,
    patchedFileSha256: pin.patchedSha256,
    binarySha256: sha(readFileSync(binary)),
    configureArguments: [
      '--without-npm',
      '--without-corepack',
      '--prefix=/usr/local',
    ],
    configSha256: sha(readFileSync(join(source, 'config.gypi'))),
  };
  writeFileSync(
    '/node-runtime/app/node-backport.json',
    JSON.stringify(metadata, null, 2) + '\n',
  );
  writeFileSync(
    join(evidence, 'manifest.json'),
    JSON.stringify(metadata, null, 2) + '\n',
  );
  copyFileSync(join(source, 'config.gypi'), join(evidence, 'config.gypi'));
  copyFileSync(join(source, 'LICENSE'), join(evidence, 'LICENSE.node.txt'));
  console.log(
    JSON.stringify({
      event: 'node_backport_verified',
      architecture: metadata.architecture,
      binarySha256: metadata.binarySha256,
    }),
  );
}
