const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hash = (value) =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function assessNodeBuild(build, architecture, nodePin, opensslPin) {
  const issues = [];
  if (
    build?.profile !== 'node-zstd-openssl-backport-v1' ||
    build.officialBinary !== false ||
    build.architecture !== architecture
  )
    issues.push('node_identity_mismatch');
  if (
    build?.nodeVersions?.node !== nodePin.version ||
    build?.nodeVersions?.modules !== nodePin.abi ||
    build?.nodeVersions?.openssl !== opensslPin.source.version
  )
    issues.push('node_component_mismatch');
  if (
    build?.toolchain !== nodePin.toolchain ||
    !same(build?.inputs, [...nodePin.inputs, opensslPin.source]) ||
    build?.upstreamPatch !== nodePin.upstreamPatch ||
    build?.patchedFileSha256 !== nodePin.patchedSha256 ||
    !hash(build?.binarySha256) ||
    !hash(build?.configSha256)
  )
    issues.push('node_source_mismatch');
  const update = build?.opensslUpdate;
  if (
    update?.version !== opensslPin.source.version ||
    !same(update?.source, opensslPin.source) ||
    !same(update?.generators, opensslPin.generators) ||
    !same(update?.targets, opensslPin.targets)
  )
    issues.push('node_openssl_source_mismatch');
  if (
    !opensslPin.nasm?.[architecture] ||
    !same(update?.nasm, opensslPin.nasm[architecture])
  )
    issues.push('node_openssl_nasm_mismatch');
  const files = update?.generatedFiles;
  if (
    !Array.isArray(files) ||
    !files.length ||
    new Set(files.map((x) => x.path)).size !== files.length ||
    files.some(
      (x) =>
        !hash(x.sha256) ||
        x.path.split('/').includes('..') ||
        !/^deps\/openssl\/(?:openssl\/|config\/archs\/linux-(?:aarch64|x86_64)\/)/.test(
          x.path,
        ),
    ) ||
    ['linux-aarch64', 'linux-x86_64'].some(
      (arch) =>
        !files.some(
          (x) =>
            x.path ===
            'deps/openssl/config/archs/' +
              arch +
              '/asm/include/openssl/opensslv.h',
        ),
    )
  )
    issues.push('node_generated_evidence_missing');
  const notices = update?.notices;
  if (
    !Array.isArray(notices) ||
    !notices.some(
      (x) => x.path === '/usr/local/share/node-openssl-notices/LICENSE.txt',
    ) ||
    notices.some(
      (x) =>
        !hash(x.sha256) ||
        !/^\/usr\/local\/share\/node-openssl-notices\/(?:license|notice|copying|copyright|authors)(?:[._-][a-z0-9._-]+)?$/i.test(
          x.path,
        ),
    )
  )
    issues.push('node_openssl_notices_missing');
  return issues;
}
