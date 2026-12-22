# AI-assisted development

TrainIQ is developed by one person with the help of AI coding agents. The agents
follow the repository's [engineering guidelines](../AGENTS.md).

1. The developer defines the requirements and makes the product, architecture,
   and security decisions.
2. Agents help implement a focused change, including tests and documentation,
   and help debug and review it.
3. Relevant automated checks run locally. GitHub Actions runs the CI checks on
   pull requests.
4. The developer tests the behavior manually on the affected platforms.
5. The developer reviews and approves the code, and controls Git history and
   merges.

This describes how TrainIQ is built, not what it does. The app has no AI
features today; recommendations are
[planned for V2](../ROADMAP.md#5-v2--future-recommendations).
