# ADR-0012: update the source-built Node OpenSSL dependency

Status: architecture approved by the owner on 2026-12-02 for implementation and testing. Exact implementation-patch review remains required before code commits. This extends ADR-0011 with the OpenSSL update described below.

## Context

The ADR-0011 ARM64 candidate built successfully with Node 24.22.3 and ABI 137. Its exact Zstandard regression, eight upstream Zstandard test files and a real default-trust HTTPS request passed. Its bundled OpenSSL remains 3.5.9, as does the separately built Kafka candidate.

Fresh advisory data now identifies OpenSSL findings beyond the original review, including CVE-2026-107494 and CVE-2026-124709. [OpenSSL lists 3.5.10 as the corrected 3.5 release](https://openssl-library.org/news/vulnerabilities-3.5/). Upstream severity and distribution-scanner severity differ; neither classification permits silently excluding known affected bytes from our review. The project's eight runtime images have no local-evaluation exception for unresolved high/critical findings.

The official Node release index was checked on 2026-12-02: the newest 24.x release is 24.23.0, which still lists OpenSSL 3.5.9 and ABI 137. Updating to that release alone does not establish this correction. ADR-0011 explicitly excludes arbitrary additional runtime-fork changes, so the new vendored-library update needs this review first.

## Proposed decision

Retain Node 24.22.3, ABI 137, the exact approved Zstandard patch, the pinned compiler image and the existing static OpenSSL linkage. Update only the vendored OpenSSL dependency to the upstream 3.5.10 source release. Do not add a shared-library runtime dependency or change application APIs, roles, privileges, network boundaries, TLS feature selection or business contracts.

Pin the [publisher's release archive](https://github.com/openssl/openssl/releases/tag/openssl-3.5.10):

- Archive: `openssl-3.5.10.tar.gz` (53,337,293 bytes).
- URL: `https://github.com/openssl/openssl/releases/download/openssl-3.5.10/openssl-3.5.10.tar.gz`.
- Publisher release-asset SHA256: `809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03`.

After integrity verification, replace the vendored OpenSSL source and regenerate the supported Linux AMD64/ARM64 configuration, generated headers, assembly and GYP input lists using the Makefile and generators already present in the exact Node source. Follow [Node's documented maintenance procedure](https://github.com/nodejs/node/blob/v24.22.3/doc/contributing/maintaining/maintaining-openssl.md), adapting its download step to the explicit verified release archive rather than a mutable latest-tag lookup. Use the existing pinned Linux toolchain and preserve its Node OpenSSL build options. Configuration generation and compilation run without networking; no Docker socket is passed into a build or application container.

On 2026-12-07 the owner approved adding NASM to the OpenSSL configuration step. The Node generator requires NASM even on Linux, and the pinned compiler image does not contain it. Fetch Debian Bookworm's `nasm` package `2.16.01-1` for the build architecture. Pin and verify each package's published byte length and SHA-256, then extract it in the builder for offline configuration. Record the selected assembler package in the OpenSSL provenance ledger. The application runtime receives only the existing runtime export and legal/provenance files. [Debian AMD64 package](https://packages.debian.org/bookworm/amd64/nasm/download) · [Debian ARM64 package](https://packages.debian.org/bookworm/arm64/nasm/download)

The upstream generator calls `git clean -f ../openssl` between configuration targets. Initialize an isolated Git index in the parent of the extracted OpenSSL source and stage only the verified archive files so the generator can resolve that path. Remove the temporary Git metadata after generation and before creating the source evidence inventory.

Set the generator's Perl module path to the copy of `Text::Template` already included in the verified OpenSSL release archive. This lets `generate_headers.pl` run with the same vendored module as OpenSSL's own build scripts.

Use a separate build stage derived from the existing source-build stage. It may reuse unchanged compiler/V8 objects and rebuild affected OpenSSL/Node objects incrementally. The original intermediate binary stays inside the builder. Only the final verified binary and corresponding legal/provenance files enter the filtered runtime; no old binary or source-build layer is inherited by a published application image. A cold runner still performs the full construction.

Record and check actual OpenSSL 3.5.10, Node version/ABI, final binary hash, source inputs, generator identities and complete generated-file hashes. Extend the Node provenance profile and release checks so the former 3.5.9 candidate cannot satisfy the new gate. Preserve the original Node source, exact Zstandard patch/modified C file, complete OpenSSL archive, generated configuration evidence and exact original OpenSSL license text alongside the original combined Node license. Source availability and archive checksums do not constitute independent signature verification or bit-for-bit reproducibility.

Kafka's separate OpenSSL source pin should also move to 3.5.10 within ADR-0010's already approved native-dependency construction. That change does not replace this Node update.

## Validation and alternatives

Required evidence includes the existing compiled Zstandard red/green regression; all eight upstream Node Zstandard test files; selected upstream TLS/crypto tests relevant to the changed dependency; actual default-trust HTTPS; exact final native linked versions and thirteen original features; all application, PostgreSQL, Kafka, crash/repair/outage and reviewer controls; final eight-image scan/SBOM/notice/source inventories; native AMD64/ARM64 CI and anonymous published-image journeys. Record what actually runs and its limits, including unavailable FIPS certification and untested Kafka TLS/OIDC paths.

If generation, linkage, API compatibility or checks fail, keep publication blocked. A rollback to the previous candidate retains its blocker and must not be represented as fixed. Waiting for an official supported Node release with verified corrections avoids maintaining this extension and is the alternative; a Node major upgrade, shared-OpenSSL redesign or component/severity suppression is outside this decision.

Architecture approval authorizes preparing and testing this exact construction. The full implementation patch still requires owner approval before code commits; push and protected publication retain their separate authorizations and mandatory checks.
