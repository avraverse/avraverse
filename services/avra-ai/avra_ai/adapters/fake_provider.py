"""Deterministic stand-in for a real language-model provider."""

from avra_ai.domain.models import AiReply


class FakeAiProvider:
    """Local ``AiProvider`` that never calls a network or a paid API.

    The reply text is stable for the same inputs, so tests can assert on it.
    """

    def complete(self, system_prompt: str, user_message: str) -> AiReply:
        """Return a reply that includes both the system prompt and the user message."""
        return AiReply(text=f"{system_prompt}\n---\n{user_message}")
