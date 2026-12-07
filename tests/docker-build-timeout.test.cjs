const { execFileSync } = require('node:child_process');
test('cold source compilation budget does not extend runtime or business commands', () => {
  const code = `import{dockerBuildTimeout as t}from'./scripts/docker-build-timeout.mjs';console.log(JSON.stringify([t(['build','cli'],3000),t(['up','--build'],3000),t(['up','--wait'],3000),t(['run','cli','--build'],3000)]));`;
  expect(
    JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', code], {
        encoding: 'utf8',
      }),
    ),
  ).toEqual([10800000, 10800000, 3000, 3000]);
});
