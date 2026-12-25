"""Exercise-mode tests for validate_request. Red until the stub is solved."""

import pytest
from avra_ai.domain.guardrails import validate_request
from avra_ai.domain.models import (
    DailyLimitExceededError,
    EmptyMessageError,
    MessageTooLongError,
)

_LIMITS = {
    "max_message_length": 10,
    "daily_call_limit": 3,
    "calls_today": 0,
}


def test_empty_message_is_rejected() -> None:
    with pytest.raises(EmptyMessageError):
        validate_request("", **_LIMITS)


def test_whitespace_only_message_is_rejected() -> None:
    with pytest.raises(EmptyMessageError):
        validate_request("  \n\t  ", **_LIMITS)


def test_message_longer_than_the_maximum_is_rejected() -> None:
    with pytest.raises(MessageTooLongError):
        validate_request("12345678901", **_LIMITS)


def test_message_at_the_maximum_length_is_allowed() -> None:
    validate_request("1234567890", **_LIMITS)


def test_daily_limit_already_reached_is_rejected() -> None:
    with pytest.raises(DailyLimitExceededError):
        validate_request(
            "hello",
            max_message_length=10,
            daily_call_limit=3,
            calls_today=3,
        )


def test_call_below_the_daily_limit_is_allowed() -> None:
    validate_request(
        "hello",
        max_message_length=10,
        daily_call_limit=3,
        calls_today=2,
    )


def test_zero_daily_limit_rejects_every_call() -> None:
    with pytest.raises(DailyLimitExceededError):
        validate_request(
            "hello",
            max_message_length=10,
            daily_call_limit=0,
            calls_today=0,
        )


def test_empty_message_is_checked_before_length_and_limit() -> None:
    with pytest.raises(EmptyMessageError):
        validate_request(
            "   ",
            max_message_length=1,
            daily_call_limit=0,
            calls_today=0,
        )
