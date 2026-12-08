# Evaluation release procedure

Status: published source `daab264` passed [Foundation on AMD64/native ARM64](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46031158793) and [preparation-only release validation](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/46033805432). The newer source builds and artifact-reuse implementation are approved and committed locally through `6de4c10`. [Local ARM64 acceptance and all eight application image checks passed](../quality/phase6.md#verification-on-2026-12-07). The owner accepted the [refreshed upstream inventory](upstream-service-triage.md#approved-advisory-refresh-2026-12-07) for local evaluation. The repository is public, private vulnerability reporting is enabled, and the `release` environment requires owner review from `main`. Fresh hosted validation, image publication, anonymous published-image verification and prerelease finalization remain open.

## Trust and authorization

The prepared workflow is manual and accepts only main plus an explicit `v0.x.y-rc.N` version. Its preflight requires a successful push-triggered foundation run at the exact source SHA. Preparation has read-only repository permissions and uses pinned actions/scanners. Application images never receive registry tokens or the Docker socket.

The proposed main-push Foundation jobs build and test all eight application roles on native AMD64 and ARM64, then prepare checksummed source-bound candidates with complete scans, CycloneDX inventories, per-image legal texts and corresponding Debian/native/Node sources. Release preparation selects the successful push run at that exact source SHA, verifies all archive checksums and image identities, reuses those image/source artifacts, and refreshes every project/upstream scan and notice export. It rejects inherited official Node layers, incorrect retained-file ledgers or source evidence. The new reuse path still needs its first hosted execution. Exact historical Gitleaks fingerprints cover only the two reviewed documentation false positives; new findings fail. Unfixed high/critical findings, incorrect image identities/platforms, missing notices and unresolved links fail the candidate gate. No global ignore-unfixed or severity exclusion is used. The six pinned upstream service images use a separate owner-approved local-evaluation inventory: new high/critical findings or changed fix information block preparation. This acceptance never applies to the eight project-owned images.

`publish=false`, the default, performs preparation only. A failing scan still leaves its bounded reports for seven days; it does not produce successful image archives or publish anything. Raw application logs, environment dumps, credential volumes and database contents are excluded.

Publication requires all of the following:

- Owner approval of the exact implementation patches, committed source and successful foundation CI.
- Closure of the committed release-gate record with evidence; current open issues intentionally block publication.
- A public repository, enabled GitHub private vulnerability reporting and a configured `release` environment with required reviewers. The workflow checks these prerequisites before registry authentication; an automatically created unprotected environment is insufficient.
- Explicit `publish=true` and environment approval. Package-write permission exists only in the image-push job; release-write permission is separated into finalization.

## Artifact paths and verification

The release review record is backed by the [Foundation run for the single-build candidate](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/48102241111). Both native jobs passed the application checks. The preserved artifacts contain 16 passing application-image vulnerability and notice reviews, 16 SBOMs, 12 upstream scans matching the approved inventory, and four verified Kafka source archives per architecture. The Node provenance check passed for all 16 built images. The four local Node source archives were independently verified against the image's ARM64 provenance.

The first hosted preparation stopped at the Kafka source checksum step because it used a component identifier as the on-disk filename. The verifier now uses the exported URL basename for Kafka and the declared archive filename for Node. Closing the review record leaves the next exact-SHA Foundation run responsible for packaging and verifying every source archive and rechecking both architectures. Release preparation refreshes the scans and verifies the archived images before protected publication.

Image archives are bound to checksummed manifests and the source SHA. Publication loads and verifies both architectures before the first registry mutation. Each role receives an explicit version tag and a multi-platform manifest; `published-manifest.json` records immutable digest references. No `latest` tag is created and existing Git release tags are not moved.

The published-image journey must pull those references anonymously on both native architectures and run both tenant demos, stable duplicate receipts and stopped-executor recovery from new volumes. The application roles use only the published images; the tiny pinned broker initialization image is still built locally from the source-controlled bootstrap script. No host npm install or model credential is required by that journey.

Only after both journeys pass may finalization create the GitHub prerelease and attach the immutable manifest and per-architecture scan/SBOM/notice evidence. New GHCR packages may initially be private: the owner must configure their intended visibility, and anonymous-pull verification must pass before a public release is advertised. A failed push may leave partial registry artifacts; inspect them and use a new candidate version rather than treating a partial run as a release.

The pipeline checks repository visibility, reporting and release reviewers; their current settings were configured separately under the owner's instruction. It does not configure package visibility, branch protection or a hosted deployment. It does not claim signed provenance or production security support.

## Local checks and limits

Use `npm run check`, actionlint and the real Docker checks appropriate to each patch. The scanner installer verifies pinned archive checksums; these are not independent signature attestations. The release policy has executable cases for mutable/source/role/platform rejection and unresolved critical findings.

A real GHCR publication, anonymous multi-platform journey and GitHub prerelease are intentionally not represented as tested until actually observed. Final source-build validation, exact implementation review and new hosted/anonymous publication checks remain required; see [the security inventory](security-inventory.md) and [phase-six readiness](../quality/phase6.md).
