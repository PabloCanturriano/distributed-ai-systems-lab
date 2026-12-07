import { createHash } from 'node:crypto';
export function verifyArchive(bytes, expected) {
  if (
    !/^[a-f0-9]{64}$/.test(expected) ||
    createHash('sha256').update(bytes).digest('hex') !== expected
  )
    throw Error('Native input integrity mismatch');
}
export function patchRecipe(source, pin) {
  verifyArchive(Buffer.from(source), pin.recipeSha256);
  const version = 'local ver=' + pin.previousVersion;
  const checksum = 'local checksum="' + pin.previousSha256 + '"';
  if (source.split(version).length !== 2 || source.split(checksum).length !== 2)
    throw Error('Unexpected native source recipe');
  return source
    .replace(version, 'local ver=' + pin.version)
    .replace(checksum, 'local checksum="' + pin.sha256 + '"')
    .replace(/make -j(?=\s|$)/g, 'make -j2');
}
