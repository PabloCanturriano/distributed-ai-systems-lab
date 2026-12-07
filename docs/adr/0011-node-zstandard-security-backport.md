# ADR-0011: Node Zstandard security backport

Status: architecture approved by the owner on 2026-11-27; implementation and validation in progress. Exact implementation-patch review remains required before code commits.

## Context

The approved runtime ledger records Node 24.22.3 and its bundled Zstandard 1.5.7. The pinned Node source lacks the history-window bound in the [upstream security fix](https://github.com/meta/zstd/commit/0c9d297531a9f15a717ff24604afc0843b3b1427). Node's bundled Undici can select Zstandard response decoding. Rebuilding Kafka under ADR-0010 does not replace Node's independent copy. A zero-high OS package scan cannot close this review.

## Proposed decision

Build the same Node 24.22.3 source release and ABI 137 with the upstream Zstandard security correction backported to its vendored source. Pin and verify the Node source archive, patch bytes and build toolchain. Fail on unexpected patch context, changed source identity, ABI, Node version or shared-library set. Preserve the established Node/glibc runtime export, application role commands, privileges, network boundaries and HTTP/Kafka contracts.

Retain the exact original source, original patch and modified-source changes with release evidence, together with the Node license and bundled-component notices. Label the runtime as a project-built security-backport candidate; do not represent its binary as an unmodified official Node release or claim upstream support for the custom build. Keep build tools outside all runtime roles. Record binary hashes, applied patch, build configuration and component versions. Version strings alone do not demonstrate the backport; verify the actual source correction and regression coverage.

This approval would authorize preparing and testing the implementation. Exact code-patch approval before commits, both native architecture checks, source availability and publication protections still apply. It does not authorize a Node major upgrade or arbitrary runtime fork changes.

## Alternatives and validation

Waiting for a supported official Node runtime with the verified fix avoids maintaining custom binaries but leaves publication blocked. Globally monkey-patching compression APIs or suppressing the component record is rejected. Changing dependencies' supported transport features is outside this decision.

Required checks include upstream Zstandard regression coverage, Node version/ABI and default TLS trust, native addon loading, DNS isolation, actual HTTP contracts, all application/SQL/Kafka/crash/outage controls, final image security/notice inventories and anonymous reviewer journeys on both AMD64 and ARM64. Rollback uses the previous reviewed source/image identities and retains the release gate; an unpatched rollback must not be advertised as a fixed release.
