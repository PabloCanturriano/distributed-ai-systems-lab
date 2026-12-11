# ADR-0009: filtered Node runtime from the existing pinned image

Status: approved implementation refinement within the accepted Node/glibc container architecture; exact patch approved and published on 2026-11-27 in `251f11c`. No service, dependency version, privilege, network destination, HTTP/event contract or delivery guarantee changes.

## Decision

Build/dependency stages retain the existing official Node 24.22.3 bookworm digest. A build-time exporter selects the Node executable, its exact shared libraries, glibc NSS libraries, CA data, distribution/package metadata, original common-license texts and package notices. The final runtime copies only that exported filesystem into an empty OCI base. Application-role files/dependencies are copied as before. UID/GID, read-only filesystems, capabilities and role commands remain unchanged.

The final image has no inherited official-image layers, package installers, shell, login tools, unused compression libraries or compiler headers. Removing files in a later layer alone would not accomplish this. A machine-readable ledger records source image identity, copied-file hashes, bundled Node component versions and retained Debian binary/source package versions. Preserve corresponding sources with release evidence. Do not suppress vulnerabilities by hiding package metadata: retain accurate dpkg status for every retained Debian package and scan the actual final image.

## Evidence and boundaries

Read-only `ldd` inspection of Node and the pinned Kafka addon found only glibc, libstdc++ and libgcc dependencies. NSS and trust data are retained explicitly. Validate both native architectures, real initialization/migrations, Kafka, DNS/outage recovery, CLI and the full application gate before publication. Unsupported loader dependencies or missing copyright/source records fail the exporter.

The supported console uses Node and the business CLI; interactive shell conveniences in the original vendor image are not a supported runtime interface. The external PostgreSQL, Kafka, Redis and observability service images remain upstream references and require their separate applicability review. This refinement does not certify production security or static native dependency completeness.

## Debian Bookworm glibc security update

The runtime assembly stage updates glibc to Debian Bookworm security version `2.36-9+deb12u15` for [CVE-2026-136270](https://security-tracker.debian.org/tracker/CVE-2026-136270). Both supported architectures use the matching Debian `libc6` and `libc-bin` packages from Debian Snapshot. The pinned size and SHA-256 of each package were verified against Debian's signed Bookworm security index. The build verifies those pins and confirms the installed package versions and architecture after offline installation.

The export still selects only its existing files. The shipped dpkg records and corresponding-source manifest reflect the updated `libc6`; Debian installer tools and `libc-bin` are left in the assembly stage. The updated runtime must pass the same native integration tests, image scans and source-archive checks before publication.
