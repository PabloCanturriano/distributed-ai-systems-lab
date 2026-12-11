import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { verifyArchive } from './kafka-native-policy.mjs';

const [mode, ...extra] = process.argv.slice(2);
assert.ok(['fetch', 'install'].includes(mode) && !extra.length);
assert.equal(process.platform, 'linux');
assert.ok(['arm64', 'x64'].includes(process.arch));
const { version, packages } = JSON.parse(
  readFileSync(new URL('./glibc-inputs.json', import.meta.url), 'utf8'),
);
const architecture = process.arch === 'x64' ? 'amd64' : 'arm64';
const inputs = packages[architecture];
assert.deepEqual(
  inputs.map(({ name }) => name),
  ['libc6', 'libc-bin'],
);
const archive = ({ name }) => `/tmp/${name}_${version}_${architecture}.deb`;

function verify(bytes, input) {
  assert.equal(bytes.length, input.size);
  verifyArchive(bytes, input.sha256);
}

if (mode === 'fetch') {
  await Promise.all(
    inputs.map(async (input) => {
      assert.match(input.snapshot, /^[a-f0-9]{40}$/);
      const response = await fetch(
        'https://snapshot.debian.org/file/' + input.snapshot,
        { signal: AbortSignal.timeout(120000) },
      );
      assert.ok(
        response.ok,
        `Download failed for ${input.name}: ${response.status}`,
      );
      const bytes = Buffer.from(await response.arrayBuffer());
      verify(bytes, input);
      writeFileSync(archive(input), bytes);
    }),
  );
} else {
  for (const input of inputs) verify(readFileSync(archive(input)), input);
  execFileSync('dpkg', ['--install', ...inputs.map(archive)], {
    env: { ...process.env, DEBIAN_FRONTEND: 'noninteractive' },
    stdio: 'inherit',
  });
  for (const { name } of inputs) {
    const installed = execFileSync(
      'dpkg-query',
      ['-W', '-f=${Status} ${Version} ${Architecture}', name],
      { encoding: 'utf8' },
    );
    assert.equal(installed, `install ok installed ${version} ${architecture}`);
  }
}
