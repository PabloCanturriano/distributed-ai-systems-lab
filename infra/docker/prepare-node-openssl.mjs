import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
  rmSync,
  renameSync,
  chownSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyArchive } from './kafka-native-policy.mjs';

const [mode, ...extra] = process.argv.slice(2);
assert.ok(
  ['fetch', 'configure', 'build', 'verify'].includes(mode) && !extra.length,
);
assert.equal(process.platform, 'linux');
assert.ok(['arm64', 'x64'].includes(process.arch));
const pin = JSON.parse(
  readFileSync(new URL('./node-openssl-inputs.json', import.meta.url)),
);
const nodePin = JSON.parse(
  readFileSync(new URL('./node-backport-inputs.json', import.meta.url)),
);
const source = '/node-source/node-v' + pin.nodeVersion;
const evidence = '/node-evidence';
const manifestPath = join(evidence, 'manifest.json');
assert.equal(nodePin.version, pin.nodeVersion);
assert.equal(nodePin.abi, pin.abi);
assert.equal(nodePin.toolchain, pin.toolchain);
const configureArguments = [
  '--without-npm',
  '--without-corepack',
  '--prefix=/usr/local',
];
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const run = (command, args, options = {}) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    stdio: 'inherit',
    timeout: 10800000,
    ...options,
  });
const archive = join(evidence, 'sources', pin.source.name);
const nasm = pin.nasm[process.arch === 'x64' ? 'amd64' : 'arm64'];
const nasmPackage = join('/tmp', nasm.name);
const nasmRoot = '/tmp/node-openssl-nasm';
const relativeSSL = 'deps/openssl/openssl';
const ssl = join(source, relativeSSL);
async function fetchPinned(input, target) {
  const response = await fetch(input.url, {
    signal: AbortSignal.timeout(600000),
  });
  assert.ok(
    response.ok,
    `Download failed for ${input.name}: ${response.status}`,
  );
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.length, input.size);
  verifyArchive(bytes, input.sha256);
  writeFileSync(target, bytes);
}
function inventory(directory, prefix) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    const path = join(directory, entry.name),
      name = prefix + '/' + entry.name;
    if (entry.isDirectory()) files.push(...inventory(path, name));
    else if (entry.isFile())
      files.push({ path: name, sha256: sha(readFileSync(path)) });
    else throw Error('Unreviewed generated source entry');
  }
  return files;
}
if (mode === 'fetch') {
  await Promise.all([
    fetchPinned(pin.source, archive),
    fetchPinned(nasm, nasmPackage),
  ]);
  writeFileSync(
    join(evidence, 'openssl-inputs.json'),
    JSON.stringify(pin, null, 2) + '\n',
  );
} else if (mode === 'configure') {
  verifyArchive(readFileSync(archive), pin.source.sha256);
  verifyArchive(readFileSync(nasmPackage), nasm.sha256);
  run('dpkg-deb', ['--extract', nasmPackage, nasmRoot]);
  const nasmBin = join(nasmRoot, 'usr/bin');
  assert.equal(
    run(join(nasmBin, 'nasm'), ['-v'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim(),
    `NASM version ${nasm.version}`,
  );
  for (const file of pin.generators)
    verifyArchive(readFileSync(join(source, file.path)), file.sha256);
  const temporary = '/node-openssl-source';
  mkdirSync(temporary);
  run('tar', ['--no-same-owner', '-xzf', archive, '-C', temporary]);
  rmSync(ssl, { recursive: true });
  renameSync(join(temporary, 'openssl-' + pin.source.version), ssl);
  assert.match(readFileSync(join(ssl, 'VERSION.dat'), 'utf8'), /^PATCH=10$/m);
  const before = new Map(
    inventory(ssl, relativeSSL).map((f) => [f.path, f.sha256]),
  );
  // Node's generator uses git clean between targets. Track only verified sources
  // in an isolated index for that cleanup when building from release tarballs.
  const sslDirectory = dirname(ssl);
  chownSync(sslDirectory, process.getuid(), process.getgid());
  run('git', ['init', '--quiet', '--template='], { cwd: sslDirectory });
  run('git', ['add', '--force', '--all', '--', 'openssl'], {
    cwd: sslDirectory,
  });
  const arches = pin.targets.filter((x) => x !== 'generate_headers');
  for (const arch of arches)
    rmSync(join(source, 'deps/openssl/config/archs', arch), {
      recursive: true,
    });
  run(
    'make',
    ['--jobs=1', '-C', join(source, 'deps/openssl/config'), ...pin.targets],
    {
      env: {
        ...process.env,
        MAKEFLAGS: '',
        PATH: `${nasmBin}:${process.env.PATH}`,
        PERL5LIB: join(ssl, 'external/perl/Text-Template-1.56/lib'),
      },
    },
  );
  rmSync(join(sslDirectory, '.git'), { recursive: true });
  const generatedFiles = inventory(ssl, relativeSSL).filter(
    (f) => before.get(f.path) !== f.sha256,
  );
  for (const arch of arches) {
    const relative = 'deps/openssl/config/archs/' + arch;
    const header = readFileSync(
      join(source, relative, 'asm/include/openssl/opensslv.h'),
      'utf8',
    );
    assert.match(header, /OPENSSL_FULL_VERSION_STR\s+"3\.5\.10"/);
    generatedFiles.push(...inventory(join(source, relative), relative));
  }
  assert.ok(generatedFiles.length > 10);
  for (const file of generatedFiles) {
    const target = join(evidence, 'openssl-generated', file.path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(source, file.path), target);
  }
  const notices = [];
  for (const name of readdirSync(ssl).filter((x) =>
    /^(?:license|notice|copying|copyright|authors)(?:[._-]|$)/i.test(x),
  )) {
    const bytes = readFileSync(join(ssl, name));
    const path = '/usr/local/share/node-openssl-notices/' + name;
    const target = '/node-runtime' + path;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    mkdirSync(join(evidence, 'openssl-notices'), { recursive: true });
    writeFileSync(join(evidence, 'openssl-notices', name), bytes);
    notices.push({ path, sha256: sha(bytes) });
  }
  assert.ok(notices.some((x) => x.path.endsWith('/LICENSE.txt')));
  writeFileSync(
    join(evidence, 'openssl-update.json'),
    JSON.stringify(
      {
        version: pin.source.version,
        source: pin.source,
        generators: pin.generators,
        targets: pin.targets,
        nasm,
        generatedFiles,
        notices,
      },
      null,
      2,
    ) + '\n',
  );
} else if (mode === 'build') {
  run('./configure', configureArguments, { cwd: source });
  // Native ARM64 runners can take more than three hours to finish V8.
  run('make', ['-j2', 'node'], { cwd: source, timeout: 225 * 60 * 1000 });
} else {
  const binary = join(source, 'out/Release/node');
  const versions = JSON.parse(
    run(binary, ['-p', 'JSON.stringify(process.versions)'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  );
  assert.equal(versions.node, pin.nodeVersion);
  assert.equal(versions.modules, pin.abi);
  assert.equal(versions.openssl, pin.source.version);
  verifyArchive(
    readFileSync(join(source, nodePin.patchedFile)),
    nodePin.patchedSha256,
  );
  const update = JSON.parse(
    readFileSync(join(evidence, 'openssl-update.json')),
  );
  for (const file of update.generatedFiles)
    verifyArchive(readFileSync(join(source, file.path)), file.sha256);
  run(binary, [
    '-e',
    "const a=require('node:assert/strict');a.ok(require('node:tls').rootCertificates.length>100);a.equal(typeof require('node:zlib').createZstdDecompress,'function');",
  ]);
  mkdirSync('/node-runtime/usr/local/bin', { recursive: true });
  mkdirSync('/node-runtime/app', { recursive: true });
  copyFileSync(binary, '/node-runtime/usr/local/bin/node');
  copyFileSync(join(source, 'LICENSE'), '/node-runtime/usr/local/LICENSE');
  copyFileSync(join(source, 'LICENSE'), join(evidence, 'LICENSE.node.txt'));
  const metadata = {
    schemaVersion: 1,
    profile: 'node-zstd-openssl-backport-v1',
    officialBinary: false,
    architecture: process.arch === 'x64' ? 'amd64' : 'arm64',
    nodeVersions: versions,
    toolchain: pin.toolchain,
    upstreamPatch: nodePin.upstreamPatch,
    inputs: [...nodePin.inputs, pin.source],
    patchedFile: nodePin.patchedFile,
    patchedFileSha256: nodePin.patchedSha256,
    binarySha256: sha(readFileSync(binary)),
    configureArguments,
    configSha256: sha(readFileSync(join(source, 'config.gypi'))),
    opensslUpdate: update,
  };
  writeFileSync(manifestPath, JSON.stringify(metadata, null, 2) + '\n');
  writeFileSync(
    '/node-runtime/app/node-backport.json',
    JSON.stringify(metadata, null, 2) + '\n',
  );
  copyFileSync(join(source, 'config.gypi'), join(evidence, 'config.gypi'));
  console.log(
    JSON.stringify({
      event: 'node_openssl_verified',
      architecture: metadata.architecture,
      openssl: versions.openssl,
      binarySha256: metadata.binarySha256,
    }),
  );
}
