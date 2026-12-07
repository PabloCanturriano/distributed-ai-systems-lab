const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createRequire } = require('node:module');
const fromSDK = createRequire(
  require.resolve('@confluentinc/kafka-javascript'),
);
const tar = fromSDK('tar');
function header(name, size, type) {
  const b = Buffer.alloc(512);
  const text = (offset, value) => b.write(value, offset, 'ascii');
  text(0, name);
  text(100, '0000644\0');
  text(108, '0000000\0');
  text(116, '0000000\0');
  text(124, size.toString(8).padStart(11, '0') + '\0');
  text(136, '00000000000\0');
  b.fill(32, 148, 156);
  text(156, type);
  text(257, 'ustar\0');
  text(263, '00');
  const sum = b.reduce((a, x) => a + x, 0);
  text(148, sum.toString(8).padStart(6, '0') + '\0 ');
  return b;
}
test('archive parser cannot inherit a global PAX link target for a regular file', async () => {
  const value = 'linkpath=../outside\n';
  let length = value.length + 3;
  let pax;
  do {
    pax = `${length} ${value}`;
    if (pax.length === length) break;
    length = pax.length;
  } while (true);
  const archive = Buffer.concat([
    header('global', pax.length, 'g'),
    Buffer.from(pax),
    Buffer.alloc((512 - (pax.length % 512)) % 512),
    header('safe.txt', 1, '0'),
    Buffer.from('x'),
    Buffer.alloc(511),
    Buffer.alloc(1024),
  ]);
  const entries = [];
  const temporary = mkdtempSync(join(tmpdir(), 'lab-tar-pax-'));
  try {
    const file = join(temporary, 'probe.tar');
    writeFileSync(file, archive);
    await expect(
      tar.t({
        file,
        strict: true,
        onReadEntry(entry) {
          entries.push({
            path: entry.path,
            type: entry.type,
            linkpath: entry.linkpath ?? '',
          });
          entry.resume?.();
        },
      }),
    ).rejects.toMatchObject({ code: 'TAR_BAD_ARCHIVE' });
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
  expect(entries).toEqual([]);
});
