# Contributing to Avraverse

Thank you for looking. Avraverse is a family app, built in public, and it is still early. Small, focused changes are the most helpful.

## No real children's data

**Never put real children's data in this project.**

That includes names, photos, voices, schoolwork, and any other personal information about a child. This rule covers issues, pull requests, commit messages, comments, test fixtures, sample data, and screenshots.

Use made-up examples ("the Monday routine", "a drawing of a moon"). If you are not sure whether something is personal, leave it out.

## Code of conduct

Everyone who participates agrees to the [Contributor Covenant](CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities in private. See [SECURITY.md](SECURITY.md). A public issue is the wrong place for a security report.

## Issues

- Search open and closed issues before you open a new one.
- Use a template (bug report or feature request). Each template repeats the children's-data rule above.
- Say what you saw, what you expected, and how to reproduce it.
- Do not paste secrets, tokens, or private family information.

## Pull requests

- Start from `main`.
- Keep the change small enough to review on its own.
- Fill in the pull request template, including the children's-data notice.
- The checks on every push are `pnpm lint`, `pnpm typecheck` and `pnpm test`, defined in `.github/workflows/ci.yml`.

## Branches

Branch off `main` and use a short, descriptive name, for example `docs/contributing` or `feat/routine-audio`. This repository does not require a stricter prefix.

## Commits

Write [Conventional Commits](https://www.conventionalcommits.org/) in English, in the imperative:

```
type(scope): short summary
```

Examples already in this history:

- `feat(routines): My Day routine domain, test first`
- `docs: MIT licence, "family group" naming, keep pipeline files private`
- `test(platform): expect the real Avraverse logo`

Types used here include `feat`, `fix`, `docs`, `test`, `chore`, and `ci`.

## Run the checks

You need Node.js 26 or newer and pnpm 12.23.0 (see `package.json`).

From the repository root:

```bash
pnpm install
pnpm lint
pnpm test
pnpm typecheck
```

To start the web app, run the `dev` script in `apps/web`:

```bash
cd apps/web
pnpm dev
```

## License

Code in this repository is under the [MIT License](LICENSE). The name Avraverse and the logo are not. See [TRADEMARK.md](TRADEMARK.md).
