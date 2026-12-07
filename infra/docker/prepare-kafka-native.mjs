// Explicit source preparation/build. npm lifecycle hooks remain disabled.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  readdirSync,
  copyFileSync,
} from 'node:fs';
import { join, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { patchRecipe, verifyArchive } from './kafka-native-policy.mjs';

assert.equal(process.platform, 'linux');
assert.equal(process.versions.modules, '137');
assert.ok(['arm64', 'x64'].includes(process.arch));
const [mode, ...extra] = process.argv.slice(2);
assert.ok(
  ['fetch', 'configure', 'build', 'verify'].includes(mode) && !extra.length,
  'Expected fetch, configure, build or verify',
);
const pin = JSON.parse(
  readFileSync(new URL('./kafka-native-inputs.json', import.meta.url)),
);
const sdk = '/app/node_modules/@confluentinc/kafka-javascript';
const evidence = '/app/native-build';
const archives = join(evidence, 'sources');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const run = (command, args, options = {}) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    stdio: 'inherit',
    timeout: 1200000,
    ...options,
  });
assert.equal(
  JSON.parse(readFileSync(join(sdk, 'package.json'))).version,
  pin.client.version,
);
mkdirSync(archives, { recursive: true });
if (mode === 'fetch') {
  for (const item of [
    ...pin.sources,
    { url: pin.client.resolved, integrity: pin.client.integrity },
  ]) {
    const response = await fetch(item.url, {
      signal: AbortSignal.timeout(600000),
    });
    assert.ok(response.ok, 'Native source unavailable');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (item.integrity)
      assert.equal(
        'sha512-' + createHash('sha512').update(bytes).digest('base64'),
        item.integrity,
      );
    else verifyArchive(bytes, item.sha256);
    writeFileSync(join(archives, basename(item.url)), bytes);
  }
  writeFileSync(
    join(evidence, 'inputs.json'),
    JSON.stringify(pin, null, 2) + '\n',
  );
} else if (mode === 'configure') {
  for (const [file, digest] of Object.entries(pin.vendorFiles))
    verifyArchive(readFileSync(join(sdk, file)), digest);
  for (const item of pin.sources) {
    verifyArchive(
      readFileSync(join(archives, basename(item.url))),
      item.sha256,
    );
    const path = join(sdk, item.recipe);
    writeFileSync(path, patchRecipe(readFileSync(path, 'utf8'), item));
  }
  const clientBytes = readFileSync(
    join(archives, basename(pin.client.resolved)),
  );
  assert.equal(
    'sha512-' + createHash('sha512').update(clientBytes).digest('base64'),
    pin.client.integrity,
  );
  const base = join(sdk, 'deps/librdkafka/mklove/modules/configure.base');
  let script = readFileSync(base, 'utf8');
  const start = script.indexOf('function mkl_download_archive {');
  assert.ok(start > 0 && script.slice(start).trimEnd().endsWith('}'));
  // Replace only the final upstream downloader: all build inputs are already verified.
  script =
    script.slice(0, start) +
    `function mkl_download_archive {\n local url="$1"\n local expected="$3"\n local archive="$LAB_NATIVE_ARCHIVE_DIR/$(basename "$url")"\n [[ -f "$archive" ]] || return 1\n local actual=$(sha256sum "$archive" | cut -d' ' -f1)\n [[ "$actual" == "$expected" ]] || return 1\n tar xzf "$archive" --strip-components 1\n}\n`;
  writeFileSync(base, script);
  const gyp = join(sdk, 'deps/librdkafka.gyp');
  writeFileSync(gyp, readFileSync(gyp, 'utf8').replace('"-j",', '"-j2",'));
  const binding = join(sdk, 'binding.gyp');
  writeFileSync(
    binding,
    readFileSync(binding, 'utf8').replace(
      '"target_name": "confluent-kafka-javascript",',
      '"target_name": "confluent-kafka-javascript", \"ldflags\": [\"-Wl,-Bsymbolic\"],',
    ),
  );
  const env = {
    ...process.env,
    LAB_NATIVE_ARCHIVE_DIR: archives,
    MAKEFLAGS: '-j2',
    npm_config_nodedir: '/usr/local',
  };
  run(process.execPath, ['util/configure.js'], { cwd: sdk, env });
} else if (mode === 'build') {
  const env = {
    ...process.env,
    LAB_NATIVE_ARCHIVE_DIR: archives,
    MAKEFLAGS: '-j2',
    npm_config_nodedir: '/usr/local',
  };
  run(
    process.execPath,
    [
      '/usr/local/lib/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js',
      'rebuild',
      '--nodedir=/usr/local',
      '--jobs=2',
    ],
    { cwd: sdk, env },
  );
} else {
  const require = createRequire(import.meta.url);
  const native = require(sdk);
  assert.equal(native.librdkafkaVersion, '2.16.0');
  assert.deepEqual(
    [...native.features].sort(),
    [...pin.expectedFeatures].sort(),
  );
  const addon = join(sdk, 'build/Release/confluent-kafka-javascript.node');
  const linked = run('ldd', [addon], { stdio: ['ignore', 'pipe', 'pipe'] });
  for (const line of linked.trim().split('\n')) {
    if (/linux-vdso/.test(line)) continue;
    assert.match(line, /\/(?:lib|lib64)\//);
    const name = line.trim().split(/\s/)[0];
    assert.ok(
      /^(?:lib(?:stdc\+\+|m|gcc_s|pthread|c|dl|rt)\.so(?:\.[0-9]+)*|\/lib(?:64)?\/.*ld-linux.*)$/.test(
        name,
      ),
      'Unexpected native runtime library: ' + name,
    );
  }
  const dynamicTags = run('readelf', ['-d', addon], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.match(
    dynamicTags,
    /SYMBOLIC/,
    'Native dependencies must bind to the patched local definitions',
  );
  const sourceRoot = join(sdk, 'deps/librdkafka/mklove/deps/src');
  const notices = join(evidence, 'notices');
  mkdirSync(notices, { recursive: true });
  for (const [module, file] of [
    ['libcrypto', 'LICENSE.txt'],
    ['libcurl', 'COPYING'],
    ['libzstd', 'LICENSE'],
    ['zlib', 'LICENSE'],
  ])
    copyFileSync(
      join(sourceRoot, module, file),
      join(notices, 'LICENSE.' + module + '.txt'),
    );
  const config = readFileSync(join(sdk, 'deps/librdkafka/config.h'), 'utf8');
  writeFileSync(join(evidence, 'librdkafka-config.h'), config);
  const metadata = {
    schemaVersion: 1,
    profile: 'source-built-kafka-v1',
    architecture: process.arch === 'x64' ? 'amd64' : 'arm64',
    nodeVersions: process.versions,
    toolchain: pin.toolchain,
    client: pin.client,
    librdkafkaVersion: native.librdkafkaVersion,
    features: native.features,
    sources: pin.sources,
    addonSha256: sha(readFileSync(addon)),
    configSha256: sha(Buffer.from(config)),
    linkedLibraries: linked,
    dynamicTags,
    compiler: run('cc', ['--version'], { stdio: ['ignore', 'pipe', 'pipe'] }),
    vendorPatches: Object.fromEntries(
      [
        ...Object.keys(pin.vendorFiles),
        ...pin.sources.map((x) => x.recipe),
      ].map((file) => [file, sha(readFileSync(join(sdk, file)))]),
    ),
  };
  writeFileSync(
    join(evidence, 'manifest.json'),
    JSON.stringify(metadata, null, 2) + '\n',
  );
  // Only the addon, provenance and original notices enter runtime build outputs.
  const bytes = readFileSync(addon);
  rmSync(join(sdk, 'build'), { recursive: true, force: true });
  mkdirSync(join(sdk, 'build/Release'), { recursive: true });
  writeFileSync(addon, bytes);
  writeFileSync(
    join(sdk, 'build/native-build.json'),
    JSON.stringify(metadata, null, 2) + '\n',
  );
  mkdirSync(join(sdk, 'build/native-notices'));
  for (const name of readdirSync(notices))
    copyFileSync(join(notices, name), join(sdk, 'build/native-notices', name));
  rmSync(join(sdk, 'deps/librdkafka/mklove/deps'), {
    recursive: true,
    force: true,
  });
  console.log(
    JSON.stringify({
      event: 'native_source_build_verified',
      architecture: metadata.architecture,
      addonSha256: metadata.addonSha256,
      features: native.features,
    }),
  );
}
