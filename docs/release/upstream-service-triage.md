# Upstream service-image decision for the local evaluation RC

Status: the owner accepted the original local-evaluation scope on 2026-11-27 and the refreshed inventory on 2026-12-07. Exact implementation-patch review and hosted validation remain pending. The linked inventory records the latest accepted snapshot.

The project publishes its own eight application roles. PostgreSQL/pgvector, Kafka, Redis and observability services remain unmodified publisher images referenced by immutable digests. The original accepted scans on both AMD64 and ARM64 are preserved in [the individual finding inventory](upstream-service-findings.json). Every high/critical record retains its identifier, package/version, target, severity, reported fixed version, image identity and architectures. The original database was updated on 2026-11-27 at 13:04 UTC; the refresh below records newer advisory data. No global ignore or private-network waiver was applied.

## Current observations

Both architectures returned the same counts in this snapshot:

| Pinned upstream service                 | Critical | High | Observation                                                                                                                                                                      |
| --------------------------------------- | -------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL 17 / pgvector 0.8.7 bookworm | 4        | 141  | Current same-version tag still resolves to the pinned digest. Trixie alternative retains two critical findings and increases high records; it was not adopted as a security fix. |
| Kafka 4.4.0                             | 1        | 11   | Current same-version tag still resolves to the pinned digest.                                                                                                                    |
| Redis 8.10.3 refreshed trixie image     | 0        | 51   | Newer 8.12.0 candidate did not improve the measured OS findings.                                                                                                                 |
| Jaeger 2.23.0                           | 0        | 4    | Current same-version tag still resolves to the pinned digest.                                                                                                                    |
| Prometheus 3.16.0                       | 0        | 2    | Current same-version tag still resolves to the pinned digest.                                                                                                                    |
| Collector 0.166.0                       | 0        | 0    | Already refreshed and tested.                                                                                                                                                    |

The 214 high/critical records per architecture include repeated package matches; the inventory contains 83 distinct advisory identifiers. They are not 214 demonstrated remotely exploitable application defects. Neither that distinction nor a successful scanner exit makes them fixed.

## Individual critical-record review

- **CVE-2023-45853, PostgreSQL image `zlib1g`:** the [Debian tracker](https://security-tracker.debian.org/tracker/CVE-2023-45853) identifies contrib/MiniZip as not built into the affected bookworm zlib binary packages. This specific vendor applicability explanation is retained alongside the raw scanner record. It is not extended to other zlib advisories.
- **CVE-2025-68121, PostgreSQL image `usr/local/bin/gosu`:** the actual helper reports `1.19 (go1.24.6 on linux/arm64; gc)`. This advisory requires TLS session resumption with mutated certificate authority configuration. The pinned helper's [main](https://github.com/tianon/gosu/blob/1.19/main.go) and [user-switch implementation](https://github.com/tianon/gosu/blob/1.19/setup-user.go) select a user and execute a process; they provide no TLS session/configuration interface. This is a bounded helper-role applicability assessment, not an assertion that every Go finding is harmless. No publisher-signed VEX is claimed.
- **CVE-2025-7458, PostgreSQL image `libsqlite3-0`:** [Debian reports the package as vulnerable](https://security-tracker.debian.org/tracker/CVE-2025-7458). The triggering condition is crafted SQLite SQL; the supported business interface uses PostgreSQL and exposes neither SQLite nor arbitrary SQL. The vulnerable package remains distributed by the upstream image. This is an exposure limitation, not a fixed-package or absent-code claim.
- **CVE-2026-6653, PostgreSQL image `libxml2`:** [Debian reports bookworm and trixie vulnerable](https://security-tracker.debian.org/tracker/CVE-2026-6653). PostgreSQL can expose XML functionality to SQL callers. The application sends parameterized PostgreSQL statements and has no business XML interface, but the affected library is still present. Do not classify the whole server image as unaffected.
- **CVE-2026-111497, Kafka image `brotli-libs`:** Alpine reports a fixed package `1.2.1-r0`; the pinned image still carries the finding. [Kafka's protocol codecs](https://kafka.apache.org/44/configuration/producer-configs/#producerconfigs_compression.type) do not include Brotli. This limits the direct Kafka-record path, not all possible uses of the packaged library. No complete JVM/native call-graph exclusion is claimed.

All remaining high findings are explicitly unresolved in the individual inventory. No unattended package upgrade, database major upgrade or derived service image is hidden in this proposal.

## Accepted decision

For the already-selected local evaluation scope, retain these upstream references and publish their known-finding inventory with the RC, while requiring zero unresolved high/critical findings in project-owned images and verified Node/Kafka native corrections. Any new high/critical image/package/advisory combination must fail release preparation for renewed review. Retain all raw reports and do not rename vulnerable records as fixed. The documentation and release notes must say that this is a local evaluation candidate with known upstream findings and no production security support.

The alternative is to keep the RC blocked while replacing or maintaining derived upstream service images and validating their compatibility and redistribution obligations. That is additional infrastructure maintenance and requires a concrete design review; a distribution/version change alone is not evidence of remediation.

Accepting the evaluation scope would close only the upstream triage decision. It would not waive exact-patch review, native security/source/NOTICE gates, both native CI jobs, protected publication, anonymous image journeys or artifact review.

## Proposed advisory refresh, 2026-11-28

Fresh sequential AMD64/ARM64 scans used the same advisory database, updated at `2026-11-29T01:03:49Z` (2026-11-28 local time). The exact service digests, 214 high/critical matches per architecture and 83 distinct advisory IDs are unchanged. Raw refreshed reports are retained under `artifacts/upstream-review-refresh/`.

The guard correctly rejected two changed fixed-version records in the PostgreSQL image: `CVE-2026-124851` for `libzstd1` and `zstd`, both installed as `1.5.4+dfsg2-5`. [Debian now lists `1.5.4+dfsg2-5+deb12u1` as fixed](https://security-tracker.debian.org/tracker/CVE-2026-124851). A fresh publisher-tag lookup still resolves to the pinned `b513c485…` image index; that image has not incorporated the correction. No package is represented as fixed merely because an advisory now names a fixed version.

The proposed inventory updates those two fixed-version values and refreshes exact report identities/counts. The already accepted local-evaluation scope is unchanged. This refresh is part of the uncommitted exact patch and still requires owner review before commit; the original scope approval does not constitute approval of that implementation patch. Production use and exceptions for project-owned images remain excluded.

## Approved advisory refresh, 2026-12-07

Trivy 0.76.2 scanned all six pinned service images for both Linux architectures against an advisory database updated at `2026-12-07T13:03:22.937858219Z` and a Java index updated at `2026-12-07T01:00:23.190710995Z`. Each architecture has 209 high and five critical matches across 84 distinct advisory IDs, with the same critical matches as the previous reviewed snapshot.

The guard flagged 18 new high package/advisory matches per architecture in Kafka and Jaeger, including BusyBox, OpenSSL and the Kafka image's Java dependencies. It also flagged five newly reported fixed-version values per architecture for packages retained in PostgreSQL and Redis. The exact services remain pinned to the same digests. The raw reports, report hashes and comparison evidence were retained locally under `artifacts/rc-verification-2026-12-07/`. The AMD64 reports were scanned from platform-specific archives pulled by pinned digest, with archive identities recorded and the original scanner output retained alongside the report that identifies each service by its pinned reference.

The owner reviewed the pending inventory with SHA-256 `48b3c860c9b227b755c4e81e772fbaa1fa9593bf9a449aceaef6956f0a0f3255` and accepted those exact findings for local evaluation. The [inventory](upstream-service-findings.json) records that approval. All 12 reports pass the guard with the updated inventory. New findings or changed fix data still stop preparation for review. The project-owned image checks still require their own successful scan and notice review.

## Advisory refresh, 2026-12-10

Trivy 0.76.2 scanned all six pinned images for Linux AMD64 and ARM64. The vulnerability database was updated at `2026-12-10T19:09:16.908625157Z` and the Java index at `2026-12-10T00:59:47.81308465Z`. The exact reviewed inventory was `dd44fbdd2cb4d8241b49ee1d392ef5fae7911910cf383ab3bb6cfa321ba40818` (SHA-256). This acceptance applies to the unmodified upstream images in the local evaluation environment.

- AMD64 had 6 new high and 0 new critical package/advisory matches, with 9 changes in vendor-reported fixed versions.
- ARM64 had 6 new high and 0 new critical package/advisory matches, with 9 changes in vendor-reported fixed versions.

The scanner reports retain the installed versions. A vendor fix entry does not change the contents of a pinned image. All 12 reports pass the guard against the refreshed inventory. The separate requirements for project-owned images and protected publication still apply.
