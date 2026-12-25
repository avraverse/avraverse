"""Value objects and errors for the shared AI core."""

from dataclasses import dataclass
from datetime import date
from enum import Enum


class AppId(Enum):
    """Apps that may call the shared assistant."""

    WORKOUT = "workout"
    MY_DAY = "my_day"


class AvraAiError(Exception):
    """Base error for avra-ai domain and use-case failures."""


class EmptyMessageError(AvraAiError):
    """Raised when the user message is empty or only whitespace."""


class MessageTooLongError(AvraAiError):
    """Raised when the user message is longer than the allowed maximum."""


class DailyLimitExceededError(AvraAiError):
    """Raised when the user has already used today's allowed assistant calls."""


@dataclass(frozen=True, slots=True)
class AiRequest:
    """One question from a signed-in user of a given app."""

    app_id: AppId
    user_id: str
    message: str


@dataclass(frozen=True, slots=True)
class AiReply:
    """The assistant's answer to one request."""

    text: str


@dataclass(frozen=True, slots=True)
class UsageRecord:
    """One completed assistant call, used for daily limits and summaries."""

    user_id: str
    app_id: AppId
    on_date: date


@dataclass(frozen=True, slots=True)
class AppUsageSummary:
    """How many assistant calls one app made for a user."""

    app_id: AppId
    call_count: int
