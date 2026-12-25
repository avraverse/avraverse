# avra-ai

Shared AI core for Avraverse apps, starting with **Avra Workout** and **Avra My Day**.

This folder is a self-contained Python package. It is not part of the pnpm or Turborepo workspace, and it does not change `apps/`, `packages/`, or the Cloudflare Pages builds.

v0 is pure Python: no FastAPI, no database, and no paid API calls. A fake provider stands in for a real model so the core can be practised and tested offline.

## Hexagonal layout

The same ports-and-adapters idea as the rest of Avraverse, in Python:

```
avra_ai/
  domain/         models, prompts, guardrail stubs — no I/O
  ports/          AiProvider and UsageStore protocols
  application/    AskAssistant use case (Exercise-mode stub)
  adapters/       FakeAiProvider (working) and InMemoryUsageStore (stub)
  config.py       message length and daily call limits
tests/            pytest, plain assert, fakes injected by hand
```

- **Domain** holds the request, reply, usage records, family-safe system prompts, and the errors the rest of the package raises.
- **Ports** describe what the core needs from the outside world: complete a prompt, and remember usage.
- **Application** is the use case that will later check the request, pick a prompt, call a provider, and record usage.
- **Adapters** plug in a fake model for local runs and tests. A real provider can replace it later without changing the domain.

## Exercise mode

Scaffolding is already written: models, prompts, ports, the fake provider, config, and tests.

Three pieces are left as exercises. Each method body is only `raise NotImplementedError("Not solved yet")`. The docstrings state the contract. The matching tests are red until those methods are solved:

| File | What to solve |
|---|---|
| `avra_ai/domain/guardrails.py` | `validate_request` — empty message, max length, daily call limit |
| `avra_ai/adapters/memory_usage.py` | `InMemoryUsageStore` — record, count by user and date, summarize by app |
| `avra_ai/application/ask_assistant.py` | `AskAssistant.execute` — guardrails, prompt, provider, usage store |

Work through them in that order. A solved method turns its tests green. Do not change the tests to match a partial solution.

Sanity tests for `prompts.py` and `fake_provider.py` already pass.

## Commands

You need Python 3.12 or newer and [uv](https://docs.astral.sh/uv/).

From the repository root:

```bash
cd services/avra-ai
uv sync
uv run pytest
uv run ruff check .
uv run mypy .
```

Until the Exercise-mode methods are solved, `uv run pytest` is expected to fail those tests with `NotImplementedError: Not solved yet`. `uv run ruff check .` and `uv run mypy .` should already pass.

## What v1 will add

v1 is planned as a small HTTP service: FastAPI, short-lived user auth tokens, and spend caps so a family cannot run up a bill. v0 stays a local Python core so those pieces can sit on top of a solved use case.
