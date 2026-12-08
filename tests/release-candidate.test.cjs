const { execFileSync } = require('node:child_process');
test('prepared artifacts reject changed source, missing archives and corrupt bytes before reuse', () => {
  const code = `import{verifyPreparedCandidate as verify}from'./scripts/release-candidate.mjs';import{releasePlan}from'./scripts/release-policy.mjs';import{mkdtempSync,writeFileSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{createHash}from'node:crypto';const root=mkdtempSync(join(tmpdir(),'lab-candidate-'));try{const p=releasePlan('v0.1.0-rc.1','a'.repeat(40));const digest=createHash('sha256').update('archive').digest('hex');const m={...p,architecture:'arm64',blocked:[],images:p.roles.map(role=>({role,image:'sha256:'+'b'.repeat(64),architecture:'arm64'})),checksums:Object.fromEntries(p.roles.map(role=>[role+'.tar',digest]))};for(const r of p.roles)writeFileSync(join(root,r+'.tar'),'archive');writeFileSync(join(root,'manifest.json'),JSON.stringify(m));await verify(root,p.version,p.revision,'arm64');const rejected=[];try{await verify(root,p.version,'c'.repeat(40),'arm64')}catch{rejected.push('source')}writeFileSync(join(root,'api.tar'),'corrupt');try{await verify(root,p.version,p.revision,'arm64')}catch{rejected.push('bytes')}writeFileSync(join(root,'api.tar'),'archive');delete m.checksums['api.tar'];writeFileSync(join(root,'manifest.json'),JSON.stringify(m));try{await verify(root,p.version,p.revision,'arm64')}catch{rejected.push('missing')}console.log(JSON.stringify(rejected));}finally{rmSync(root,{recursive:true,force:true})}`;
  expect(
    JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', code], {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }),
    ),
  ).toEqual(['source', 'bytes', 'missing']);
});

test('verifies the exported filenames for both native and Node source archives', () => {
  const code = `
    import assert from 'node:assert/strict';
    import { createHash } from 'node:crypto';
    import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
    import { tmpdir } from 'node:os';
    import { join } from 'node:path';
    import { verifySourceArchives } from './scripts/release-candidate.mjs';

    const directory = mkdtempSync(join(tmpdir(), 'lab-source-archives-'));
    try {
      const sha256 = createHash('sha256').update('archive').digest('hex');
      const native = { sources: [
        { name: 'zstd', url: 'https://example.invalid/zstd-1.6.0.tar.gz', sha256 },
      ] };
      const node = { inputs: [
        { name: 'zstd-security.patch', url: 'https://example.invalid/upstream.patch', sha256 },
      ] };
      writeFileSync(join(directory, 'zstd-1.6.0.tar.gz'), 'archive');
      writeFileSync(join(directory, 'zstd-security.patch'), 'archive');
      verifySourceArchives(directory, native);
      verifySourceArchives(directory, node);
      writeFileSync(join(directory, 'zstd-1.6.0.tar.gz'), 'changed');
      assert.throws(() => verifySourceArchives(directory, native), /Source evidence checksum mismatch/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  `;
  execFileSync(process.execPath, ['--input-type=module', '-e', code]);
});
