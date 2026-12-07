import {
  readFileSync,
  createReadStream,
  lstatSync,
  realpathSync,
} from 'node:fs';
import { resolve, join, sep, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { releasePlan } from './release-policy.mjs';
export async function verifyPreparedCandidate(
  directory,
  version,
  revision,
  architecture,
) {
  if (!['amd64', 'arm64'].includes(architecture))
    throw Error('Unsupported candidate architecture');
  const plan = releasePlan(version, revision),
    root = realpathSync(resolve(directory));
  const manifest = JSON.parse(
    readFileSync(join(root, 'manifest.json'), 'utf8'),
  );
  if (
    manifest.schemaVersion !== 1 ||
    manifest.revision !== revision ||
    manifest.version !== version ||
    manifest.architecture !== architecture ||
    manifest.registry !== plan.registry ||
    !Array.isArray(manifest.blocked) ||
    manifest.blocked.length ||
    JSON.stringify(manifest.images?.map((x) => x.role)) !==
      JSON.stringify(plan.roles) ||
    !manifest.checksums ||
    typeof manifest.checksums !== 'object'
  )
    throw Error('Unapproved or mismatched release candidate');
  for (const [name, digest] of Object.entries(manifest.checksums)) {
    const path = resolve(root, name);
    if (
      isAbsolute(name) ||
      name.split('/').includes('..') ||
      !path.startsWith(root + sep) ||
      !realpathSync(path).startsWith(root + sep) ||
      !lstatSync(path).isFile() ||
      !/^[a-f0-9]{64}$/.test(digest)
    )
      throw Error('Invalid artifact identity');
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if (hash.digest('hex') !== digest)
      throw Error('Release artifact checksum mismatch');
  }
  for (const image of manifest.images)
    if (
      !manifest.checksums[image.role + '.tar'] ||
      !/^sha256:[a-f0-9]{64}$/.test(image.image) ||
      image.architecture !== architecture
    )
      throw Error('Missing immutable image artifact');
  return manifest;
}
