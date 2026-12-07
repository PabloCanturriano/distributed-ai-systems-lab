import { execFileSync } from 'node:child_process';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  createReadStream,
  copyFileSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { releasePlan, assessReleaseImage } from './release-policy.mjs';
import { assessUpstreamImage } from './upstream-release-policy.mjs';
import { assessNodeBuild } from './node-release-policy.mjs';
import { verifyPreparedCandidate } from './release-candidate.mjs';

const [version, destination, reuseDirectory, ...extra] = process.argv.slice(2);
if (!destination || extra.length)
  throw Error(
    'Usage: node scripts/prepare-release.mjs <version> <output-directory> [verified-foundation-directory]',
  );
const run = (command, args, timeout = 600000) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout,
  });
if (run('git', ['status', '--porcelain']).trim())
  throw Error('Release source must be committed and clean');
const plan = releasePlan(version, run('git', ['rev-parse', 'HEAD']).trim());
const architecture = JSON.parse(
  run('docker', ['info', '--format', '{{json .Architecture}}']),
);
const arch =
  architecture === 'aarch64'
    ? 'arm64'
    : architecture === 'x86_64'
      ? 'amd64'
      : architecture;
if (!['amd64', 'arm64'].includes(arch))
  throw Error('Unsupported release architecture');
const root = resolve(destination, arch);
mkdirSync(root, { recursive: true });
if (readdirSync(root).length)
  throw Error('Release output directory must be empty');
let reused;
if (reuseDirectory) {
  const source = resolve(reuseDirectory, arch);
  reused = await verifyPreparedCandidate(source, version, plan.revision, arch);
  for (const name of Object.keys(reused.checksums))
    if (
      plan.roles.some((role) => name === role + '.tar') ||
      /^(corresponding-sources|native-sources|node-sources)\//.test(name)
    ) {
      const target = join(root, name);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(source, name), target);
    }
}
const scanner = process.env.TRIVY_BIN;
if (!scanner) throw Error('TRIVY_BIN must identify the pinned scanner');
const images = [],
  blocked = [];
const baseRef = readFileSync('infra/docker/Dockerfile', 'utf8').match(
  /^FROM (node:[^ ]+@sha256:[a-f0-9]{64}) AS manifests$/m,
)?.[1];
if (!baseRef) throw Error('Pinned Node base identity is required');
run('docker', ['pull', baseRef]);
const baseImage = JSON.parse(run('docker', ['image', 'inspect', baseRef]))[0];
const upstreamPolicy = JSON.parse(
  readFileSync('docs/release/upstream-service-findings.json'),
);
const upstreamRefs = [
  ...new Set(
    run('docker', ['compose', '--profile', '*', 'config', '--images'])
      .trim()
      .split('\n')
      .filter((ref) => ref.includes('@sha256:')),
  ),
];
if (
  JSON.stringify([...upstreamRefs].sort()) !==
  JSON.stringify(Object.keys(upstreamPolicy.images).sort())
)
  throw Error('Unreviewed upstream reference set');
const bootstrapBase = readFileSync('infra/kafka/Dockerfile', 'utf8').match(
  /^FROM (\S+)$/m,
)?.[1];
if (!upstreamRefs.includes(bootstrapBase))
  throw Error('Unreviewed broker bootstrap base');
const upstreamRoot = join(root, 'upstream');
mkdirSync(upstreamRoot);
writeFileSync(
  join(upstreamRoot, 'reviewed-findings.json'),
  JSON.stringify(upstreamPolicy, null, 2) + '\n',
);
writeFileSync(
  join(upstreamRoot, 'review.md'),
  readFileSync('docs/release/upstream-service-triage.md'),
);
for (let i = 0; i < upstreamRefs.length; i++) {
  const ref = upstreamRefs[i],
    reportPath = join(upstreamRoot, 'image-' + i + '.json');
  run(scanner, [
    'image',
    '--image-src',
    'remote',
    '--platform',
    'linux/' + arch,
    '--scanners',
    'vuln,license',
    '--license-full',
    '--format',
    'json',
    '--output',
    reportPath,
    ref,
  ]);
  const issues = assessUpstreamImage(
    JSON.parse(readFileSync(reportPath)),
    ref,
    arch,
    upstreamPolicy,
  );
  if (issues.length)
    throw Error('Upstream release review required: ' + issues.join(','));
}
let runtimeInventory;
let nativeBuild;
const nativePin = JSON.parse(
  readFileSync('infra/docker/kafka-native-inputs.json'),
);
const nodePin = JSON.parse(
  readFileSync('infra/docker/node-backport-inputs.json'),
);
const opensslPin = JSON.parse(
  readFileSync('infra/docker/node-openssl-inputs.json'),
);
for (const role of plan.roles) {
  const local = `lab-release-${role}:${plan.revision}-${arch}`;
  console.log(
    JSON.stringify({
      event: reused ? 'release_image_revalidation' : 'release_image_build',
      role,
      arch,
    }),
  );
  const reusedImage = reused?.images.find((image) => image.role === role);
  if (reusedImage)
    run('docker', ['load', '--input', join(root, role + '.tar')]);
  else {
    run(
      'docker',
      [
        'build',
        '--file',
        'infra/docker/Dockerfile',
        '--target',
        role,
        '--tag',
        local,
        '.',
      ],
      10800000,
    );
  }
  const inspection = JSON.parse(
    run('docker', ['image', 'inspect', reusedImage?.image ?? local]),
  )[0];
  const image = inspection.Id;
  if (
    inspection.Architecture !== arch ||
    (reusedImage && image !== reusedImage.image)
  )
    throw Error('Reused image identity mismatch');
  if (
    inspection.RootFS.Layers.some((layer) =>
      baseImage.RootFS.Layers.includes(layer),
    )
  )
    throw Error('Unfiltered base layer is still distributed');
  const reportPath = join(root, `${role}.scan.json`);
  run(scanner, [
    'image',
    '--image-src',
    'docker',
    '--scanners',
    'vuln,license',
    '--license-full',
    '--format',
    'json',
    '--output',
    reportPath,
    image,
  ]);
  run(scanner, [
    'convert',
    '--format',
    'cyclonedx',
    '--output',
    join(root, `${role}.sbom.cdx.json`),
    reportPath,
  ]);
  run(process.execPath, [
    'scripts/export-image-notices.mjs',
    image,
    join(root, `${role}.notices`),
  ]);
  const notices = JSON.parse(
    readFileSync(join(root, `${role}.notices/manifest.json`), 'utf8'),
  );
  const profile = notices.runtimeInventory;
  if (
    profile?.profile !== 'filtered-node-glibc-v1' ||
    profile.sourceImage !== baseRef ||
    profile.architecture !== arch
  )
    throw Error('Filtered runtime provenance mismatch');
  if (
    runtimeInventory &&
    JSON.stringify(runtimeInventory) !== JSON.stringify(profile)
  )
    throw Error('Role runtime inventories differ');
  if (!runtimeInventory) {
    runtimeInventory = profile;
    const inventoryPath = join(root, 'runtime-inventory.json');
    writeFileSync(inventoryPath, JSON.stringify(profile, null, 2) + '\n');
    if (!reused) {
      run(process.execPath, [
        'scripts/export-runtime-sources.mjs',
        inventoryPath,
        join(root, 'corresponding-sources'),
      ]);
    } else {
      const source = JSON.parse(
        readFileSync(join(root, 'corresponding-sources/manifest.json')),
      );
      const expected = [
        ...new Set(
          profile.osPackages.map((p) => p.sourceName + '@' + p.sourceVersion),
        ),
      ].sort();
      if (
        source.sourceImage !== baseRef ||
        source.architecture !== arch ||
        JSON.stringify(
          source.packages.map((p) => p.name + '@' + p.version).sort(),
        ) !== JSON.stringify(expected)
      )
        throw Error('Corresponding-source identity mismatch');
    }
  }
  const nodeBuild = profile.nodeBuild;
  if (assessNodeBuild(nodeBuild, arch, nodePin, opensslPin).length)
    throw Error('Unreviewed Node security build');
  if (notices.nativeBuild) {
    const build = notices.nativeBuild;
    if (
      build.architecture !== arch ||
      build.librdkafkaVersion !== '2.16.0' ||
      JSON.stringify(build.client) !== JSON.stringify(nativePin.client) ||
      build.toolchain !== nativePin.toolchain ||
      JSON.stringify(build.sources) !== JSON.stringify(nativePin.sources) ||
      JSON.stringify([...build.features].sort()) !==
        JSON.stringify([...nativePin.expectedFeatures].sort())
    )
      throw Error('Unreviewed native source build');
    if (nativeBuild && JSON.stringify(build) !== JSON.stringify(nativeBuild))
      throw Error('Native role builds differ');
    nativeBuild = build;
  } else if (['relay', 'consumer'].includes(role))
    throw Error('Missing native source identity');
  const issues = assessReleaseImage(
    JSON.parse(readFileSync(reportPath, 'utf8')),
    notices,
    image,
    arch,
  );
  if (issues.length) blocked.push({ role, issues });
  images.push({ role, local, image, architecture: arch });
}
if (!nativeBuild) throw Error('Native build evidence required');
for (const [target, folder, expected] of [
  ['kafka-native-evidence', 'native-sources', nativeBuild],
  ['node-backport-evidence', 'node-sources', runtimeInventory.nodeBuild],
]) {
  const output = join(root, folder);
  if (!reused) {
    run(
      'docker',
      [
        'build',
        '--file',
        'infra/docker/Dockerfile',
        '--target',
        target,
        '--output',
        'type=local,dest=' + output,
        '.',
      ],
      10800000,
    );
  }
  const actual = JSON.parse(readFileSync(join(output, 'manifest.json')));
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error('Source evidence identity mismatch');
  if (actual.client) {
    const bytes = readFileSync(
      join(output, 'sources', actual.client.resolved.split('/').pop()),
    );
    if (
      'sha512-' + createHash('sha512').update(bytes).digest('base64') !==
      actual.client.integrity
    )
      throw Error('Native client source checksum mismatch');
  } else if (
    createHash('sha256')
      .update(readFileSync(join(output, 'zstd_decompress_block.patched.c')))
      .digest('hex') !== nodePin.patchedSha256
  )
    throw Error('Node modified source checksum mismatch');
  if (actual.opensslUpdate) {
    for (const file of actual.opensslUpdate.generatedFiles)
      if (
        createHash('sha256')
          .update(readFileSync(join(output, 'openssl-generated', file.path)))
          .digest('hex') !== file.sha256
      )
        throw Error('Node generated OpenSSL source mismatch');
    for (const file of actual.opensslUpdate.notices)
      if (
        createHash('sha256')
          .update(
            readFileSync(
              join(output, 'openssl-notices', file.path.split('/').pop()),
            ),
          )
          .digest('hex') !== file.sha256
      )
        throw Error('Node OpenSSL notice mismatch');
  }
  for (const input of actual.sources ?? actual.inputs)
    if (
      createHash('sha256')
        .update(
          readFileSync(
            join(output, 'sources', input.name ?? input.url.split('/').pop()),
          ),
        )
        .digest('hex') !== input.sha256
    )
      throw Error('Source evidence checksum mismatch');
}
if (!blocked.length && !reused)
  for (const image of images)
    run('docker', [
      'save',
      '--output',
      join(root, `${image.role}.tar`),
      image.local,
    ]);
const checksums = {};
async function inventory(path, prefix = '') {
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const name = prefix + entry.name;
    if (entry.isDirectory())
      await inventory(join(path, entry.name), name + '/');
    else if (entry.isFile()) {
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(join(path, entry.name)))
        hash.update(chunk);
      checksums[name] = hash.digest('hex');
    } else throw Error('Unexpected release artifact type');
  }
}
await inventory(root);
writeFileSync(
  join(root, 'manifest.json'),
  JSON.stringify(
    {
      ...plan,
      architecture: arch,
      images,
      blocked,
      checksums,
      preparedFrom: reused
        ? {
            revision: reused.revision,
            manifestSha256: createHash('sha256')
              .update(
                readFileSync(resolve(reuseDirectory, arch, 'manifest.json')),
              )
              .digest('hex'),
          }
        : undefined,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  JSON.stringify({
    event: 'release_candidate_prepared',
    arch,
    images: images.length,
    blocked,
  }),
);
if (blocked.length) process.exitCode = 1;
