# Project documentation

- [Reviewer quickstart](release/reviewer-quickstart.md) runs the tenant demos, duplicate receipt check and executor recovery with Docker.
- [Architecture overview](architecture/overview.md) explains the ticket workflow. See the [HTTP and event contracts](architecture/contracts.md), [data model](architecture/data-model.md) and [security boundaries](architecture/security.md) for implementation details.
- [Acceptance evidence](quality/phase6.md) records the latest verified runs and outstanding gates. The [test strategy](quality/testing.md) lists the local checks.
- [Operations](operations/local-environment.md) covers the local stack, [recovery](operations/recovery.md), [CLI](operations/ticket-cli.md) and [observability](operations/observability.md).
- [Release procedure](release/publication.md) documents native checks, image evidence and the protected GitHub release.

The [decision records](adr/) explain why the project uses durable execution, bounded offline tools and a filtered runtime. The [historical implementation reviews](https://github.com/PabloCanturriano/distributed-ai-systems-lab/tree/a17933eae69da898dc4cd195fdad5f8172e0b91c/docs/quality/reviews) and [original roadmap](https://github.com/PabloCanturriano/distributed-ai-systems-lab/blob/a17933eae69da898dc4cd195fdad5f8172e0b91c/docs/roadmap.md) remain available at the reviewed revision.
