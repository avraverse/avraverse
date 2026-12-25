"""Port for completing a prompt with a language model."""

from typing import Protocol

from avra_ai.domain.models import AiReply


class AiProvider(Protocol):
    """A model that turns a system prompt and a user message into a reply."""

    def complete(self, system_prompt: str, user_message: str) -> AiReply:
        """Return a reply for ``user_message`` under ``system_prompt``.

        Implementations must be safe to call from tests without a network.
        """
        ...
