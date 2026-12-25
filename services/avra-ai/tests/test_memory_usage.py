"""Exercise-mode tests for InMemoryUsageStore. Red until the stub is solved."""

from datetime import date

from avra_ai.adapters.memory_usage import InMemoryUsageStore
from avra_ai.domain.models import AppId, AppUsageSummary, UsageRecord

DAY = date(2026, 12, 25)
NEXT_DAY = date(2026, 12, 26)


def test_new_store_counts_zero_for_an_unknown_user() -> None:
    store = InMemoryUsageStore()
    assert store.count_calls("user-1", DAY) == 0


def test_record_then_count_calls_for_that_user_and_date() -> None:
    store = InMemoryUsageStore()
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=DAY))
    store.record(UsageRecord(user_id="user-1", app_id=AppId.MY_DAY, on_date=DAY))
    assert store.count_calls("user-1", DAY) == 2


def test_count_calls_ignores_other_users_and_dates() -> None:
    store = InMemoryUsageStore()
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=DAY))
    store.record(UsageRecord(user_id="user-2", app_id=AppId.WORKOUT, on_date=DAY))
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=NEXT_DAY))
    assert store.count_calls("user-1", DAY) == 1


def test_summarize_groups_counts_by_app() -> None:
    store = InMemoryUsageStore()
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=DAY))
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=NEXT_DAY))
    store.record(UsageRecord(user_id="user-1", app_id=AppId.MY_DAY, on_date=DAY))
    store.record(UsageRecord(user_id="user-2", app_id=AppId.MY_DAY, on_date=DAY))

    assert store.summarize("user-1") == (
        AppUsageSummary(app_id=AppId.MY_DAY, call_count=1),
        AppUsageSummary(app_id=AppId.WORKOUT, call_count=2),
    )


def test_summarize_is_empty_when_the_user_has_no_records() -> None:
    store = InMemoryUsageStore()
    store.record(UsageRecord(user_id="user-2", app_id=AppId.WORKOUT, on_date=DAY))
    assert store.summarize("user-1") == ()
