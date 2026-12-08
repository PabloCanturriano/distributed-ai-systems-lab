# Phase 6: reviewer-ready release preparation

Status: in progress. Published source `daab264` passed [all four Foundation jobs](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46031158793) and [preparation-only release checks](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46033805432) on AMD64/native ARM64. These results precede the new Kafka/Node source builds and artifact reuse. The owner approved both build architectures and the exact local-only upstream finding inventory; the implementation remains pending final local checks, exact-patch review and new hosted validation. The repository is public, private vulnerability reporting is enabled, and the `release` environment requires owner review from `main`. No RC or application GHCR images have been published. See [current review 0030](reviews/0030-native-source-builds-and-local-rc-scope.md).

## Current slice

- A targeted migration-dependency override, verified by a fresh install, consistent dependency tree, production audit and all 215 real PostgreSQL cases.
- Exportable OpenAPI for the five explicit implemented HTTP operations. Twenty contract tests exercise actual loopback HTTP responses, health states, receipts, lifecycle/results, safe errors, headers, local references and rejected extra authority. No public documentation endpoint or SDK is added.
- An isolated Docker-only reviewer journey, a tested source snapshot helper that preserves the owner's Git index, and sanitized startup/resource observations. It checks both tenant demos, stable duplicate receipts and queued-work recovery.
- Published CI steps for production advisories, OpenAPI export and the reviewer journey on x64 and native ARM64, verified by the hosted run above.

The OpenAPI artifact is produced by `npm run export:openapi` at `artifacts/openapi-v1.json`. It uses [OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html) and the existing Zod dependency's [JSON Schema conversion](https://zod.dev/json-schema). JSON Schema descriptions call out UTF-8 byte, trimming, ownership and cross-field constraints that conversion cannot fully express; tests do not claim an independent full OpenAPI metaschema audit.

## Release readiness

| Item                                                                                 | State and evidence                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline application and migration behavior                                           | Published phase-five tree; 345 fast and 215 SQL cases, seventeen local controls                                                                                                                                                              |
| New HTTP contract and snapshot behavior                                              | 366 fast cases across 27 suites in the approved phase-six slice                                                                                                                                                                              |
| Production dependency advisories                                                     | Approved slice audit: zero findings; [triage and scope](../release/dependency-triage.md) retain the initial three moderate entries                                                                                                           |
| Reviewer journey and measured observations                                           | [Commands and measurement scope](../release/reviewer-quickstart.md); approved slice passed all three reviewer checks with four resource samples and scoped cleanup                                                                           |
| CI-ARM-01                                                                            | Resolved: `f0a3315` installs host dependencies; the subsequent hosted ARM64 job passed                                                                                                                                                       |
| OBS-CLI-01                                                                           | Resolved in published source: bounded isolated lookup and permanent cold-DNS scenario passed locally and hosted on both architectures. Historical attribution remains limited; [follow-up](reviews/0028-release-policy-and-dns-isolation.md) |
| License and private reporting channel                                                | Apache-2.0 is published; GitHub private reporting is enabled on the public repository; [policy](../release/policy-options.md). release environment requires owner review                                                                     |
| OS/image and secret scans, image/license inventories                                 | Scanned 18 ARM64 images and Git/source secrets; [findings and candidate fix](../release/security-inventory.md). Base-image triage and full license/NOTICE review remain open                                                                 |
| Registry destination, release identity, immutable manifests and publication workflow | GitHub Releases/GHCR and `v0.1.0-rc.1` selected; [pipeline prepared for review](../release/publication.md), no publication executed                                                                                                          |
| Public working release                                                               | Pending remaining security/native gates and exact artifact review                                                                                                                                                                            |

## Commit size

Keep each candidate commit focused on a reviewable behavior with its tests: dependency fix; HTTP contract/export; source snapshot/reviewer journey; CI checks; documentation. Shared package scripts can be staged by purpose. The phase-five integration patch was similarly repartitioned without changing its approved contents; intermediate trees passed their appropriate checks before publication.

This document is a readiness record, not an approval to publish images, change repository visibility, configure a private reporting channel or deploy a service.

## Approved slice verification record

- `npm run check`: 366 fast tests in 27 suites, plus formatting, types and builds, passed.
- All six PostgreSQL suites: 215 tests passed against the patched migration dependency.
- Fresh install and `npm ls --all`: consistent graph; production audit changed from three moderate entries to zero findings. This excludes development-only and OS/image findings.
- OpenAPI host/image exports: byte-identical five-operation output; artifact SHA256 `a115367c0fc1804a7416bba3fb27a4cd9e1b2c571fe691414fd0d9f24497eef8`.
- Reviewer candidate journey: both cited tenant demos, duplicate receipt and stopped-executor recovery passed with cleanup, bound to the report's implementation digest.
- CI-ARM-01: fresh lockfile install and the twelve-case workflow evaluation passed in an isolated Git checkout; the published correction also passed hosted ARM64 CI.
- `actionlint` 1.7.12 passed the candidate workflow. No release or settings were published.

A production-source inventory was also generated with `npm sbom --omit=dev --sbom-format cyclonedx`: `artifacts/source-sbom.cdx.json` contains 156 components in the tool's CycloneDX 1.5 output. It inventories npm source dependencies, not OS packages or final-image contents, and does not select a license for the owner's code. Full license/notice and image inventories remain pending.

## Release-policy follow-up

The owner accepted the release recommendations on 2026-11-26 and requested focused commits plus real Docker checks. Runtime-tool removal is committed locally as `557b471`; subsequent implementation patches remain pending exact-patch approval. The selected source license and metadata are prepared separately from notice export, service-image refreshes and publication tooling.

The prepared notice exporter inventories all eight application roles, preserves Node/Debian/npm/native notices and records Debian source-package versions. Its real-image run reports no missing package license texts after capturing embedded README notices and two explicitly sourced supplements. This completes that inventory pass, not the final static-component/source-availability review. See [third-party notices](../../THIRD_PARTY_NOTICES.md).

Redis's same-version image rebuild reduces raw records from 239 to 209 on both scanned architectures. Collector 0.166.0 reports zero findings in the same vulnerability-database snapshot on AMD64 and ARM64. These are candidate-image observations, not claims that the full stack is clear. The remaining Node-based image gates still block high/critical OS records.

The ten fresh-volume OBS-CLI-01 baseline runs produced eight passes and two failures. A temporary instrumented snapshot also reproduced PostgreSQL connection acquisition timeouts during an API read while all four execution jobs were already completed. A cold internal collector alias reproduced the failure with stalled PostgreSQL DNS before TCP. The prepared fix isolates collector DNS from libuv's shared getaddrinfo pool, with two pending resolutions and a 350 ms deadline, preserving PostgreSQL/CLI limits. Three equivalent cold-alias runs and the strengthened permanent scenario passed. The exact patch and hosted validation remain pending; the initial historical failure cannot be attributed retrospectively with certainty.

Final candidate verification passed all seventeen application controls and 59 criteria, including 373 fast cases in 30 suites, 215 real PostgreSQL cases in six suites and the permanent cold-DNS collector scenario. Twelve scripted workflow cases passed; offline Recall@5 remains 0.95 with the same two recorded misses. The final source-built reviewer journey passed all three checks with cleanup. The rebuilt eight-role image inventory and CycloneDX output remain blocked by OS findings; the original Node-layer inventory also retains four unresolved notice-text records. These are local candidate results, not a public release or new hosted-CI claim.

## Current source-build follow-up

The earlier slices above preserve their original scope and measurements. The current uncommitted candidate has passed 379 general tests in 36 suites and 215 PostgreSQL tests in six suites. Its first complete seventeen-control attempt stopped at tracing when Node compilation exceeded the two-hour build budget. The build-only budget is now three hours, with unchanged readiness/business deadlines; the retry remains pending.

The actual ARM64 native source-build probe verifies all thirteen original client features plus Zstandard 1.6.0, zlib 1.4, OpenSSL 3.5.9 and curl 8.23.0. Node's independent Zstandard history-window fix has a real compiled red/green regression. Final images must retain these source/binary identities and original legal texts, and still pass the strict image gate. The owner-approved publisher-image findings apply only to the pinned external local-evaluation recipe; they never waive findings in project-owned images.

The proposed workflow reuses checksummed Foundation images for the exact source SHA and refreshes every release scan/notice export, avoiding a second full Node compilation. The first hosted execution, protected publication, package visibility, both anonymous native journeys and final prerelease remain pending.

## Verification on 2026-12-07

- `npm run check` passed 382 tests in 39 suites, including formatting, type checks and builds. The PostgreSQL container suites passed all 215 cases. `actionlint` and `git diff --check` passed.
- The isolated production install resolved Kafka's `tar` dependency to 8.1.0 and the migration tool's `glob` dependency to 14.0.6. The npm production audit returned zero findings. Trivy's updated scan of the root lockfile reported one low finding and no high or critical findings. Final application image scans are separate.
- The ARM64 Kafka build exported its source manifest and verified all thirteen client features, OpenSSL 3.5.10, Zstandard 1.6.0, zlib 1.4 and curl 8.23.0.
- The [OpenSSL build](../adr/0012-node-openssl-security-update.md) generated OpenSSL 3.5.10 configuration for Linux AMD64 and ARM64 using verified NASM packages, an isolated temporary index for the upstream cleanup command and the Perl module from the OpenSSL archive itself. The final ARM64 Node binary verified Node 24.22.3, ABI 137 and OpenSSL 3.5.10. The compiled Zstandard source regression distinguished the original and patched code, all eight upstream Zstandard tests and five selected TLS and crypto tests passed, and default-trust HTTPS returned 200.
- All twelve upstream-image scans passed the guard against the [owner-approved December inventory](../release/upstream-service-triage.md#approved-advisory-refresh-2026-12-07). All eight project-owned ARM64 image scans reported zero high or critical findings. Their notice inventories and CycloneDX SBOMs were verified. The Node source evidence verified four inputs and 508 generated OpenSSL files, and the final runtime ledgers matched all three corresponding Debian source packages.
- All 17 local acceptance controls and 59 criteria passed, including the real Kafka, crash recovery and collector-outage scenarios. The three reviewer quickstart checks passed with cleanup. The reports share implementation digest `6eab1e639fc823260ace977e52a2d173ef678eba94c7190d453dcf0722d994c5`. The approved source commits are `f45f24c` and `6de4c10`.

The OpenSSL build step recompiled V8 and took 129 minutes and 32 seconds on ARM64 with the original Node build already cached. On a cold build both compiler stages share the 180-minute build budget. Cold execution on hosted AMD64 and ARM64 and the artifact reuse path still require verification. The project release gates and anonymous published-image journeys remain open.

## Single-build candidate verification

On 2026-12-08 the approved candidate `d2888a7` completed local ARM64 verification. Node compiled once in 130 minutes and 9 seconds with the Zstandard and OpenSSL source corrections already applied. The final binary verified Node 24.22.3, ABI 137 and OpenSSL 3.5.10. Eight upstream Zstandard tests and five selected TLS and crypto tests passed. Default-trust HTTPS returned 200.

All 17 acceptance commands and the three quickstart checks passed on implementation digest `14c3384c1b8fcb4c21124661943719b8a14daad3b711f5b2080dea9d691e4036`. An initial API liveness timeout and failures during a host suspension affected the aggregate attempts. The successful checks were retained separately against the same source digest. The quickstart verified cleanup.

All eight project images passed the ARM64 notice, SBOM and provenance review. Trivy advisories updated on 2026-12-08 at 13:05 UTC also passed the image controls for those eight images and the approved upstream controls for all six pinned services on both architectures. The first hosted run of this candidate must still verify both native architectures and artifact reuse before public release.
