# Contributing to TU Class Check

Issues and pull requests are welcome in Thai or English. For a bug report, include the steps to reproduce it, the expected result, and what happened. Use fictional student records and remove names, account IDs, and private schedule links from screenshots.

## Development

1. Create a branch from `dev` and follow the [local setup](README.md#run-locally). Use your own Appwrite project for integration work. Keep credentials in ignored local environment files.
2. Add or update tests beside the code you change. For planner changes, check both class and exam conflicts. For interface changes, try Thai and English on narrow and wide screens.
3. Run `pnpm lint` and `pnpm test`. Run `pnpm build` for changes affecting the production build.
4. Open a pull request against `dev`. Explain the change and list the checks you ran. Include screenshots for visual changes.

Codex instructions are in [AGENTS.md](AGENTS.md). For curriculum corrections, link the official source and identify the program and academic year. Only submit material you have permission to share.

## Security

Report suspected vulnerabilities privately to the maintainer. Keep credentials, student data, and sensitive reproduction details out of public issues. See the [security notes](docs/security.md) for application safeguards.
