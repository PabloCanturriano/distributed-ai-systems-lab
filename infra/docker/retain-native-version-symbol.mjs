// Retain libcurl's version entry point for direct linked-component verification.
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = '/app/node_modules/@confluentinc/kafka-javascript';
const target = root + '/build/confluent-kafka-javascript.target.mk';
const makefile = readFileSync(target, 'utf8');
if (!/^LDFLAGS_Release :=/m.test(makefile))
  throw Error('Unexpected native linker makefile');
writeFileSync(
  target,
  makefile.replace(
    /^LDFLAGS_Release :=/m,
    'LDFLAGS_Release := -Wl,--undefined=curl_version -Wl,-Map=/app/native-build/addon.map',
  ),
);
unlinkSync(root + '/build/Release/confluent-kafka-javascript.node');
execFileSync(
  process.execPath,
  [
    '/usr/local/lib/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js',
    'build',
    '--jobs=2',
  ],
  {
    cwd: root,
    stdio: 'inherit',
    timeout: 1200000,
    env: {
      ...process.env,
      MAKEFLAGS: '-j2',
      LAB_NATIVE_ARCHIVE_DIR: '/app/native-build/sources',
    },
  },
);
