const { execFileSync } = require('node:child_process');
test('native source preparation rejects changed vendor recipes and archive bytes', () => {
  const code = `import {patchRecipe,verifyArchive} from './infra/docker/kafka-native-policy.mjs';import{createHash}from'node:crypto';const original='local ver=1.5.7\\nlocal checksum="'+'a'.repeat(64)+'"\\nmake -j\\n';const pin={recipeSha256:createHash('sha256').update(original).digest('hex'),previousVersion:'1.5.7',previousSha256:'a'.repeat(64),version:'1.6.0',sha256:'b'.repeat(64)};const patched=patchRecipe(original,pin);let changed=false,badArchive=false;try{patchRecipe(original+'changed',pin)}catch{changed=true}try{verifyArchive(Buffer.from('wrong'),pin.sha256)}catch{badArchive=true}console.log(JSON.stringify({patched,changed,badArchive}));`;
  const result = JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  );
  expect(result.patched).toContain('ver=1.6.0');
  expect(result.patched).toContain('make -j2');
  expect(result.changed).toBe(true);
  expect(result.badArchive).toBe(true);
});
