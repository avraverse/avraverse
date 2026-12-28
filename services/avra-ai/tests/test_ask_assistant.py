"""Exercise-mode tests for AskAssistant. Red until the stub is solved."""

from datetime import date

import pytest
from avra_ai.adapters.fake_provider import FakeAiProvider
from avra_ai.adapters.memory_usage import InMemoryUsageStore
from avra_ai.application.ask_assistant import AskAssistant
from avra_ai.domain.models import (
    AiRequest,
    AppId,
    DailyLimitExceededError,
    EmptyMessageError,
    MessageTooLongError,
    UsageRecord,
)
from avra_ai.domain.prompts import system_prompt_for

DAY = date(2026, 12, 25)


def _assistant(
    store: InMemoryUsageStore | None = None,
    *,
    max_message_length: int = 40,
    daily_call_limit: int = 2,
) -> tuple[AskAssistant, InMemoryUsageStore]:
    usage_store = store if store is not None else InMemoryUsageStore()
    assistant = AskAssistant(
        FakeAiProvider(),
        usage_store,
        max_message_length=max_message_length,
        daily_call_limit=daily_call_limit,
        today=lambda: DAY,
    )
    return assistant, usage_store


def test_allowed_request_returns_the_provider_reply() -> None:
    assistant, _store = _assistant()
    request = AiRequest(
        app_id=AppId.WORKOUT,
        user_id="user-1",
        message="How many swings?",
    )

    reply = assistant.execute(request)

    assert "How many swings?" in reply.text
    assert system_prompt_for(AppId.WORKOUT) in reply.text


def test_allowed_request_records_usage_for_today() -> None:
    assistant, store = _assistant()
    request = AiRequest(
        app_id=AppId.MY_DAY,
        user_id="user-1",
        message="What is next?",
    )

    assistant.execute(request)

    assert store.count_calls("user-1", DAY) == 1
    assert store.summarize("user-1")[0].app_id == AppId.MY_DAY


def test_empty_message_does_not_record_usage() -> None:
    assistant, store = _assistant()
    request = AiRequest(app_id=AppId.WORKOUT, user_id="user-1", message="   ")

    with pytest.raises(EmptyMessageError):
        assistant.execute(request)

    assert store.count_calls("user-1", DAY) == 0


def test_too_long_message_is_rejected() -> None:
    assistant, store = _assistant(max_message_length=8)
    request = AiRequest(
        app_id=AppId.MY_DAY,
        user_id="user-1",
        message="this is too long",
    )

    with pytest.raises(MessageTooLongError):
        assistant.execute(request)

    assert store.count_calls("user-1", DAY) == 0


def test_daily_limit_blocks_another_call() -> None:
    store = InMemoryUsageStore()
    store.record(UsageRecord(user_id="user-1", app_id=AppId.WORKOUT, on_date=DAY))
    store.record(UsageRecord(user_id="user-1", app_id=AppId.MY_DAY, on_date=DAY))
    assistant, _store = _assistant(store, daily_call_limit=2)
    request = AiRequest(
        app_id=AppId.WORKOUT,
        user_id="user-1",
        message="One more?",
    )

    with pytest.raises(DailyLimitExceededError):
        assistant.execute(request)
