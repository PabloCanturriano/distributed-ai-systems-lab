# Distributed AI Systems Lab

An event-driven support backend that turns a ticket into a tenant-scoped, cited answer. The lab demonstrates how a distributed workflow handles duplicate requests, worker crashes, broker outages, and recovery.

[![Foundation checks](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/workflows/foundation.yml/badge.svg?branch=main)](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/workflows/foundation.yml)

## Start here

- [Docker reviewer quickstart](docs/release/reviewer-quickstart.md) runs two tenant demos, repeats a request to verify a stable receipt, and recovers a queued ticket after restarting the executor.
- [Architecture overview](docs/architecture/overview.md) explains the API, durable job state, outbox relay, Kafka consumer, and detached executor.
- [Acceptance evidence](docs/quality/phase6.md#single-build-candidate-verification) records the checks, results, and release status.

The [v0.1.0-rc.1 prerelease](https://github.com/PabloCanturriano/distributed-ai-systems-lab/releases/tag/v0.1.0-rc.1) includes eight public, digest-pinned application images for AMD64 and ARM64. Both platforms passed the published-image reviewer journey, including anonymous pulls, cited tenant demos, duplicate receipts, and executor recovery. [Release evidence](https://github.com/PabloCanturriano/distributed-ai-systems-lab/actions/runs/48920968953)

## Follow a ticket

```mermaid
flowchart LR
    CLI[CLI or HTTP client] --> API[NestJS API]
    API -->|Persist ticket and outbox in one transaction| DB[(PostgreSQL)]
    DB --> Relay[Outbox relay]
    Relay --> Kafka[Kafka]
    Kafka --> Consumer[Scheduling consumer]
    Consumer -->|Admit a job| DB
    DB --> Executor[Job executor]
    Executor --> Agent[Offline retrieval and bounded agent]
    Agent -->|Persist result and citations| DB
```

- **Durable processing.** PostgreSQL owns ticket, outbox, and job state. Kafka delivers at least once. Stable event identities and fenced database writes protect committed state when messages repeat or workers lose their leases. External calls can repeat after a crash. [Execution decision](docs/adr/0001-durable-ai-execution.md)
- **Grounded responses.** The local agent searches a versioned corpus, uses scoped read-only tools, and records evidence with the result. The offline lexical evaluation reached **0.95 macro Recall@5** on 30 cases. The deterministic agent passed 12 scripted workflow cases and executed zero forbidden tool calls. [Retrieval and evaluation](docs/operations/knowledge.md) · [Phase-five evidence](docs/quality/phase5.md)
- **Operational visibility.** OpenTelemetry traces correlate the HTTP request, publication, scheduling, and execution. The failure scenarios cover broker outage, crash recovery, replay, and recovery from a collector outage. [Trace correlation](docs/operations/trace-correlation.md) · [Recovery](docs/operations/recovery.md)

## Run the local demo

Run from a checkout with Docker Engine and Compose. The first source build compiles Node and native Kafka dependencies. The demo uses fictional seed data and requires no model API key.

```sh
docker compose build cli
docker compose --profile messaging --profile execution up --build --detach --wait --wait-timeout 180
docker compose run --rm --no-deps -T cli demo --identity summit.requester --json
```

The response contains a simulated answer, an immutable citation, and an execution summary. The quickstart covers a second tenant, duplicate receipts, executor recovery, and cleanup. [Reviewer quickstart](docs/release/reviewer-quickstart.md)

## Interfaces and scope

The [HTTP and event contracts](docs/architecture/contracts.md) describe the supported interfaces. The [documentation map](docs/README.md) covers the data model, security design, CLI, evaluations, testing, and operations.

This is a local evaluation lab. The deterministic provider and lexical retrieval measure scripted behavior and citation coverage. Real-model semantic quality, production hosting, and high availability are outside the evaluation.

The project is licensed under [Apache-2.0](LICENSE). See the [security policy](SECURITY.md), [third-party notices](THIRD_PARTY_NOTICES.md), and [contribution guide](CONTRIBUTING.md).
