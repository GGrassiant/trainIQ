# AI-assisted development

**Human-led engineering. AI-assisted development.**

TrainIQ is developed collaboratively with AI coding agents. They assist with
implementation, testing, documentation, debugging, and code review, guided by
the project's [engineering guidelines](../AGENTS.md). Their suggestions and
changes are inputs to the development process, not independent product or
release decisions.

The human defines requirements and architectural direction; agents help
implement a focused change and review its code, tests, and documentation.
Relevant automated checks support review, while the human validates behavior
manually across the affected platforms. Changes can be proposed through pull
requests, with GitHub Actions providing additional checks. The human decides
what is approved or merged and controls the resulting Git history.

The human developer retains ownership of product vision and prioritization,
architecture and technical trade-offs, manual testing and validation, security
considerations, and final code approval. Git history and merge decisions also
remain with the human developer.

AI assistance in development is distinct from product functionality. Adaptive
recommendations are a [future direction](../ROADMAP.md#5-v2--future-recommendations),
not a claim that the current application is AI-powered.
