# Review 0030: native source builds and local RC scope

Date: 2026-11-27. Status: implementation in progress; new code remains uncommitted pending exact-patch review. No RC or project GHCR images have been published.

## Approved and published source

The owner approved the exact 23-file review manifest `1787d2b95fe5efc4705b17d0cdfcba40300906cb3c9fe08d10955863c50b0616`. Three focused commits were pushed: `251f11c` (filtered runtime), `47244d8` (sources/notices), and `daab264` (release gates). [Foundation run 46031158793](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46031158793) passed all four jobs on x64/native ARM64. [Release preparation 46033805432](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46033805432) passed both architecture jobs with `publish=false`; publication and anonymous journeys were skipped. These results precede the new source builds below.

The owner separately approved [ADR-0010](../../adr/0010-reproducible-kafka-native-build.md), [ADR-0011](../../adr/0011-node-zstandard-security-backport.md), and the exact [local upstream-image evaluation scope](../../release/upstream-service-triage.md). Those decisions authorize implementation/testing and the stated evaluation policy, not unreviewed code commits.

## Kafka candidate

The client stays at 1.11.0/librdkafka 2.16.0/ABI 137. Its source archive is checked against the lockfile's SHA512 integrity. Native dependency sources are pinned by SHA256: Zstandard 1.6.0, zlib 1.4, OpenSSL 3.5.9 and curl 8.23.0. OpenSSL/Zstandard hashes were also compared with publisher release-asset metadata. The immutable official full Node image supplies the build toolchain; application images retain the filtered runtime and no build tools. Compilation runs without networking after verified inputs are downloaded.

The actual ARM64 linked-version probe returned Zstandard 1.6.0, zlib 1.4, OpenSSL 3.5.9, libcurl 8.23.0, LZ4 1.9.4 and cJSON 1.7.19. All thirteen original client features remain enabled. `-Bsymbolic` binds defined native symbols locally so Node's independent codec implementations do not silently replace patched definitions. A read-only C provenance entry point calls libcurl's otherwise hidden version function; it does not change the JavaScript client API. Original embedded source identities, notices, link map, compiler/configuration and binary hashes accompany the source bundle. Source identity, rather than an invented upstream version, identifies embedded code without an independent version declaration.

Real build failures identified two vendor packaging assumptions: parallel configuration used `config.h` before it existed, and GNU ar MRI treats `@` in npm scoped paths as control syntax. Configuration is now completed separately; GYP verifies the existing header instead of rebuilding dependencies concurrently. Temporary local archive aliases avoid MRI path parsing. An intermediate replacement-string dollar-escaping mistake was corrected before the successful source build. No broker contract, lease/transaction rule or application dependency version was changed.

## Node candidate

The same Node 24.22.3 source and ABI receive the exact upstream Zstandard patch `0c9d297531a9f15a717ff24604afc0843b3b1427`. The source archive matches the publisher's SHA256 file; the patch and complete modified-source hash are pinned. A compiled regression fails with `stale_external_history` on original source and passes after the patch, including removal of fully expired history. This is a real red/green source regression, not a version-string assertion.

The runtime is labeled as a project-built security backport, with `officialBinary=false`, actual binary hash, source/patch identities and build configuration. Its complete original source, upstream patch, modified file and Node/bundled-component license text are release evidence. The initial cold build was interrupted at the two-hour compilation budget with no compiler error observed. The reviewed construction is being retried with a three-hour build-only budget and the same two-job memory bound; version/ABI/default-trust, final runtime isolation and combined application results are not yet claimed.

Node's zlib fork is a separate review scope from the addon's zlib 1.4. The original pinned Node source retains gzip-file writer implementations; they are not represented as absent source. A bounded scan of 3,688 Node/V8 core files under `src/`, `lib/` and `deps/v8/src/` found no `gzwrite`, `gzprintf`, `gzvprintf`, `gzclearerr` or `gzfwrite` call files. This limits the observed core call surface; symbol absence or this text scan alone is not a blanket zlib non-applicability waiver. The addon instead binds its independently verified zlib 1.4 definitions locally.

## Release guard and boundaries

The six upstream publisher images were freshly scanned on AMD64 and ARM64 using advisory data updated at 2026-11-27 13:04 UTC. Each architecture has 214 high/critical image/package matches and 83 distinct advisory IDs. The owner accepted their exact inventory only for the local evaluation RC. Individual critical-record applicability assessments and unresolved cases remain explicit. No upstream image is mirrored into the project namespace.

The new guard accepts only reviewed immutable references, architectures and exact finding identities. New high/critical records, changed fixed-version information, a changed bootstrap base or an unreviewed reference set fail preparation. Fresh raw reports and the reviewed inventory accompany each architecture's evidence. The project-owned image gate still rejects unresolved high/critical findings and incomplete notices; it receives no upstream-policy exceptions.

Native and Node source-evidence exports must match actual image ledgers, source/archive hashes and client integrity. Release notes state the custom Node origin and known upstream evaluation findings. Existing source-SHA CI, required environment review, immutable image manifests and both anonymous native journeys remain mandatory. To avoid recompiling Node in a second workflow, successful main-push foundation jobs prepare source-bound candidates after application checks. Release preparation selects that exact successful run, verifies every archive checksum and image identity, and refreshes all project/upstream scans and notices. It copies only verified source artifacts and revalidates their identities. Changed source, missing archives, corrupt bytes and unreviewed findings are rejected. Finalization downloads refreshed release candidates, published manifests and published journeys in separate bounded groups, preventing the new Foundation artifacts from overwriting refreshed evidence. The first hosted execution of this reuse path remains pending.

## Verification so far

- Native input integrity/recipe guard: observed missing implementation failure, then passing changed-recipe/bad-archive rejection.
- Upstream policy: observed missing implementation failure, then passing reviewed/new-finding/unapproved-scope/new-fix/architecture cases; all twelve real upstream reports match the reviewed scope.
- Docker driver budget tests preserve runtime/business deadlines while allowing bounded cold source compilation. Workflow job budgets include that compilation; startup readiness limits are unchanged.
- `npm run check` passed formatting/types/builds and 379 tests in 36 suites. All 215 real PostgreSQL cases in six suites passed. The first source-bound seventeen-control run stopped at tracing because Node compilation exceeded the two-hour build budget. The deadline regression was updated first and observed failing, then passed after extending only cold-build commands to three hours. The retry and final gate remain pending.
- Focused policy/notice/release tests, actionlint, whitespace and modified-document links passed at this stage.
- Working-source Gitleaks snapshot returned only the same two reviewed historical documentation false positives; raw exit 1 is retained. No broad exclusion was added.
- Exact linked versions and all four native source archives plus client SRI/link-map hashes were verified in the local evidence export. The refreshed final export preserves the source-comment/license-header adjustment and addon SHA256 `12795a24954d235ba365b7fd605a6d4a2c85af1d57294617c82f23b3b58254c6`.

Evidence is ignored locally under `artifacts/native-source-final-review`, `artifacts/upstream-review-2026-11-27` and `/private/tmp/lab-node-backport-*`. Inputs/configurations are pinned; bit-for-bit reproducibility across independent builds and independent signature attestations are not claimed. Real TLS/OIDC Kafka transport behavior is not established by the compiled feature inventory. Final combined application, migration, Kafka, crash/outage and reviewer checks remain pending before exact implementation-patch review.

## Advisory refresh on 2026-11-28

All twelve publisher-image reports were repeated sequentially against one advisory database updated at `2026-11-29T01:03:49Z` (2026-11-28 local time). No new high/critical identity appeared: both architectures still have 214 matches and 83 distinct IDs. The guard rejected the newly available Debian fixed version for two PostgreSQL records, `libzstd1`/`zstd` under `CVE-2026-124851`. A fresh publisher tag lookup still resolves to the pinned image. The proposed inventory updates those two fixed-version values and raw report identities; the [refresh review](../../release/upstream-service-triage.md#proposed-advisory-refresh-2026-11-28) remains part of the uncommitted exact patch for owner review. All twelve real reports match the proposed updated inventory.
