const { createRequire } = require('node:module');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

test('migration discovery bounds amplified ignore patterns', () => {
  const fromMigrator = createRequire(require.resolve('node-pg-migrate'));
  const { globSync } = fromMigrator('glob');
  const root = mkdtempSync(join(tmpdir(), 'lab-glob-ignore-'));
  try {
    const payload = Array.from(
      { length: 14 },
      (_, i) => `**/../x${i}/y${i}`,
    ).join('/');
    expect(() =>
      globSync('*', { cwd: root, ignore: [payload], platform: 'posix' }),
    ).toThrow(/too many patterns/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
