// GNU ar MRI treats @ in scoped package paths specially; use local archive aliases.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const file =
  '/app/node_modules/@confluentinc/kafka-javascript/deps/librdkafka/mklove/Makefile.base';
const original = readFileSync(file, 'utf8');
assert.equal(
  createHash('sha256').update(original).digest('hex'),
  'd07075169402ba70c6f43584911a429945d339a2e1c31f5211e7298a1c7b8769',
);
const before = '\t\techo "ADDLIB $$_f" >> $$_tmp ; \\';
assert.equal(original.split(before).length, 2);
const after =
  '\t\t_alias=$${_tmp}-$$(basename "$$_f") ; \\\n\t\tln -s "$$_f" "$$_alias" ; \\\n\t\techo "ADDLIB $$_alias" >> $$_tmp ; \\';
const patched = original
  .replace(before, () => after)
  .replace('\trm $$_tmp)', () => '\trm $$_tmp $${_tmp}-*.a)');
writeFileSync(file, patched);
writeFileSync(
  '/app/native-build/archive-patch.json',
  JSON.stringify({
    file: 'deps/librdkafka/mklove/Makefile.base',
    originalSha256: createHash('sha256').update(original).digest('hex'),
    patchedSha256: createHash('sha256').update(patched).digest('hex'),
    reason: 'GNU ar MRI scoped-path archive aliases',
  }) + '\n',
);

// Dependency configuration was completed and verified in the preceding offline layer.
// The vendor GYP action must not rebuild those same libraries concurrently.
const gyp =
  '/app/node_modules/@confluentinc/kafka-javascript/deps/librdkafka.gyp';
const gypSource = readFileSync(gyp, 'utf8');
const action = '"node", "../util/configure"';
assert.equal(gypSource.split(action).length, 2);
const gypPatched = gypSource.replace(
  action,
  () =>
    '"node", "-e", "require(\'node:fs\').accessSync(\'librdkafka/config.h\')"',
);
writeFileSync(gyp, gypPatched);
writeFileSync(
  '/app/native-build/gyp-action-patch.json',
  JSON.stringify({
    file: 'deps/librdkafka.gyp',
    originalSha256: createHash('sha256').update(gypSource).digest('hex'),
    patchedSha256: createHash('sha256').update(gypPatched).digest('hex'),
    reason:
      'Require explicitly configured dependency header without concurrent reconfiguration',
  }) + '\n',
);

const binding = '/app/node_modules/@confluentinc/kafka-javascript/binding.gyp';
const bindingSource = readFileSync(binding, 'utf8');
assert.equal(bindingSource.split("'src/binding.cc',").length, 2);
writeFileSync(
  binding,
  bindingSource.replace(
    "'src/binding.cc',",
    "'src/binding.cc', 'src/lab-native-curl-version.c',",
  ),
);
