"""In-memory usage store. Exercise-mode stub."""

from datetime import date

from avra_ai.domain.models import AppUsageSummary, UsageRecord


class InMemoryUsageStore:
    """``UsageStore`` that keeps records in process memory.

    The constructor is ready so tests can create a store. ``record``,
    ``count_calls``, and ``summarize`` are left for Exercise mode.
    """

    def __init__(self) -> None:
        """Create an empty store."""
        self._records: list[UsageRecord] = []

    def record(self, usage: UsageRecord) -> None:
        """Store one completed assistant call.

        Keep every record, including several calls from the same user, app, and
        date. Do not merge or drop duplicates. ``usage`` is a frozen
        ``UsageRecord`` with ``user_id``, ``app_id``, and ``on_date``.

        After this returns, later ``count_calls`` and ``summarize`` results
        must include this record. Return ``None``.
        """
        raise NotImplementedError("Not solved yet")

    def count_calls(self, user_id: str, on_date: date) -> int:
        """Return how many stored calls ``user_id`` made on ``on_date``.

        Count records whose ``user_id`` and ``on_date`` both match, across every
        ``AppId``. Ignore other users and other dates. If nothing matches,
        return ``0``. Do not raise for an unknown user.
        """
        raise NotImplementedError("Not solved yet")

    def summarize(self, user_id: str) -> tuple[AppUsageSummary, ...]:
        """Return ``user_id``'s call counts grouped by app, across all dates.

        Include one ``AppUsageSummary`` for each ``AppId`` that has at least one
        record for this user. ``call_count`` is the total number of matching
        records for that app. Omit apps with a count of zero. Ignore other
        users.

        If this user has no records, return an empty tuple.

        Sort the result by ``AppId`` value in ascending order (``my_day`` before
        ``workout``) so the tuple is stable in tests.
        """
        raise NotImplementedError("Not solved yet")
