import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const root = '/app/node_modules/@confluentinc/kafka-javascript';
const require = createRequire(import.meta.url);
require(root);
console.log(
  execFileSync(
    'nm',
    ['-D', root + '/build/Release/confluent-kafka-javascript.node'],
    { encoding: 'utf8' },
  )
    .split('\n')
    .filter((x) =>
      /ZSTD_versionString|zlibVersion|curl_version|OpenSSL_version|LZ4_versionString|cJSON_Version/.test(
        x,
      ),
    )
    .join('\n'),
);
execFileSync('cc', [
  '-shared',
  '-fPIC',
  '-I/usr/local/include/node',
  '/tmp/native-version-probe.c',
  '-o',
  '/tmp/native-version-probe.node',
  '-ldl',
]);
const versions = require('/tmp/native-version-probe.node');
assert.equal(versions.zstd, '1.6.0');
assert.equal(versions.zlib, '1.4');
assert.match(versions.curl, /^libcurl\/8\.23\.0\b/);
assert.match(versions.curl, /OpenSSL\/3\.5\.10\b/);
assert.match(versions.openssl, /^OpenSSL 3\.5\.10\b/);
assert.equal(versions.lz4, '1.9.4');
assert.equal(versions.cjson, '1.7.19');
const embeddedSources = {};
for (const name of [
  'lab-native-curl-version.c',
  'snappy.c',
  'snappy.h',
  'regexp.c',
  'tinycthread.c',
  'lz4.c',
  'lz4.h',
  'cJSON.c',
  'cJSON.h',
])
  embeddedSources[name] = createHash('sha256')
    .update(
      readFileSync(
        root +
          (name === 'lab-native-curl-version.c'
            ? '/src/'
            : '/deps/librdkafka/src/') +
          name,
      ),
    )
    .digest('hex');
const path = '/app/native-build/manifest.json',
  manifest = JSON.parse(readFileSync(path));
manifest.linkedVersions = versions;
manifest.linkMapSha256 = createHash('sha256')
  .update(readFileSync('/app/native-build/addon.map'))
  .digest('hex');
manifest.embeddedSources = embeddedSources;
manifest.archivePatch = JSON.parse(
  readFileSync('/app/native-build/archive-patch.json'),
);
manifest.gypActionPatch = JSON.parse(
  readFileSync('/app/native-build/gyp-action-patch.json'),
);
writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(
  root + '/build/native-build.json',
  JSON.stringify(manifest, null, 2) + '\n',
);
copyFileSync(
  root + '/src/lab-native-curl-version.c',
  '/app/native-build/native-curl-version.c',
);
copyFileSync(
  '/tmp/native-version-probe.c',
  '/app/native-build/native-version-probe.c',
);
console.log(
  JSON.stringify({ event: 'native_linked_versions_verified', versions }),
);
