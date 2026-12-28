"""Ask-assistant use case. Exercise-mode stub."""

from collections.abc import Callable
from datetime import date

from avra_ai.config import DAILY_CALL_LIMIT, MAX_MESSAGE_LENGTH
from avra_ai.domain.models import AiReply, AiRequest
from avra_ai.ports.ai_provider import AiProvider
from avra_ai.ports.usage_store import UsageStore


class AskAssistant:
    """Coordinate guardrails, the app prompt, a provider, and a usage store.

    The constructor stores its collaborators. ``execute`` is left for Exercise mode.
    """

    def __init__(
        self,
        provider: AiProvider,
        usage_store: UsageStore,
        *,
        max_message_length: int = MAX_MESSAGE_LENGTH,
        daily_call_limit: int = DAILY_CALL_LIMIT,
        today: Callable[[], date] = date.today,
    ) -> None:
        """Keep the provider, store, limits, and clock this use case will need."""
        self._provider = provider
        self._usage_store = usage_store
        self._max_message_length = max_message_length
        self._daily_call_limit = daily_call_limit
        self._today = today

    def execute(self, request: AiRequest) -> AiReply:
        """Answer ``request`` if it is allowed, then remember the call.

        Use the collaborators and limits stored on this instance.

        Expected behaviour once solved:

        1. Read today's date from ``self._today()``.
        2. Ask the usage store how many calls ``request.user_id`` already made
           on that date.
        3. Validate ``request.message`` with the domain guardrails, passing
           this instance's max length, daily limit, and today's call count.
           If validation raises ``EmptyMessageError``, ``MessageTooLongError``,
           or ``DailyLimitExceededError``, let that error propagate. Do not
           call the provider and do not record usage.
        4. Look up the system prompt for ``request.app_id``.
        5. Call the provider with that prompt and ``request.message``.
        6. Record a usage entry for this user, app, and date.
        7. Return the provider's ``AiReply`` unchanged.

        A successful call increases today's count for that user by one.
        Failed validation must leave the store unchanged.
        """
        raise NotImplementedError("Not solved yet")
