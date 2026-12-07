const { execFileSync } = require('node:child_process');
test('release admission rejects an old OpenSSL runtime or incomplete source evidence', () => {
  const code = `
    import {assessNodeBuild} from './scripts/node-release-policy.mjs';
    import {readFileSync} from 'node:fs';
    const read = (name) => JSON.parse(readFileSync('infra/docker/' + name));
    const node = read('node-backport-inputs.json');
    const openssl = read('node-openssl-inputs.json');
    const sha256 = 'a'.repeat(64);
    const build = {
      profile: 'node-zstd-openssl-backport-v1', officialBinary: false,
      architecture: 'arm64', toolchain: node.toolchain,
      nodeVersions: {node: node.version, modules: node.abi, openssl: openssl.source.version},
      inputs: [...node.inputs, openssl.source], upstreamPatch: node.upstreamPatch,
      patchedFileSha256: node.patchedSha256, binarySha256: sha256, configSha256: sha256,
      opensslUpdate: {
        version: openssl.source.version, source: openssl.source,
        generators: openssl.generators, targets: openssl.targets,
        nasm: openssl.nasm?.arm64,
        generatedFiles: ['linux-aarch64', 'linux-x86_64'].map((arch) => ({
          path: 'deps/openssl/config/archs/' + arch + '/asm/include/openssl/opensslv.h',
          sha256,
        })),
        notices: [{path: '/usr/local/share/node-openssl-notices/LICENSE.txt', sha256}],
      },
    };
    const assess = (value) => assessNodeBuild(value, 'arm64', node, openssl);
    const changeUpdate = (update) => ({...build, opensslUpdate: {...build.opensslUpdate, ...update}});
    console.log(JSON.stringify({
      valid: assess(build),
      old: assess({...build, nodeVersions: {...build.nodeVersions, openssl: '3.5.9'}}),
      source: assess(changeUpdate({source: {...openssl.source, sha256: 'b'.repeat(64)}})),
      missing: assess(changeUpdate({generatedFiles: []})),
      wrongAssembler: assess(changeUpdate({nasm: {...openssl.nasm?.amd64, sha256}})),
      missingAssembler: assess(changeUpdate({nasm: undefined})),
    }));`;
  const result = JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  );
  expect(result.valid).toEqual([]);
  expect(result.old).toContain('node_component_mismatch');
  expect(result.source).toContain('node_openssl_source_mismatch');
  expect(result.missing).toContain('node_generated_evidence_missing');
  expect(result.wrongAssembler).toContain('node_openssl_nasm_mismatch');
  expect(result.missingAssembler).toContain('node_openssl_nasm_mismatch');
});
