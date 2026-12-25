"""Port for recording and reading assistant usage."""

from datetime import date
from typing import Protocol

from avra_ai.domain.models import AppUsageSummary, UsageRecord


class UsageStore(Protocol):
    """Stores completed assistant calls and answers usage questions."""

    def record(self, usage: UsageRecord) -> None:
        """Remember one completed call."""
        ...

    def count_calls(self, user_id: str, on_date: date) -> int:
        """Return how many calls ``user_id`` made on ``on_date``, across apps."""
        ...

    def summarize(self, user_id: str) -> tuple[AppUsageSummary, ...]:
        """Return this user's call counts grouped by app, across all dates."""
        ...
