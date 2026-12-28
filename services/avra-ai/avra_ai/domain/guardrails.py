"""Request checks that run before any model call. Exercise-mode stub."""


def validate_request(
    message: str,
    *,
    max_message_length: int,
    daily_call_limit: int,
    calls_today: int,
) -> None:
    """Reject a request that is empty, too long, or over today's call limit.

    Check the inputs in this order and stop at the first failure:

    1. Empty or whitespace-only message.
       If ``message`` is empty, or ``message.strip()`` is empty, raise
       ``EmptyMessageError``. Spaces, tabs, and newlines alone all count as empty.
       A message with real text and surrounding spaces is not empty.

    2. Message longer than the allowed maximum.
       Measure ``len(message)`` on the original string, including surrounding
       spaces. If that length is greater than ``max_message_length``, raise
       ``MessageTooLongError``. A message whose length equals
       ``max_message_length`` is allowed.

    3. Daily call limit already reached.
       ``calls_today`` is how many assistant calls this user has already made
       on the current date, across apps. If ``calls_today`` is greater than or
       equal to ``daily_call_limit``, raise ``DailyLimitExceededError``.
       A user with ``calls_today == daily_call_limit - 1`` may still make this
       call. A ``daily_call_limit`` of ``0`` means every call is over the limit.

    If every check passes, return ``None``. Do not trim or otherwise change
    ``message``. Do not call a provider or write usage from this function.

    ``EmptyMessageError``, ``MessageTooLongError``, and
    ``DailyLimitExceededError`` are the only errors this function should raise
    for a bad request.
    """
    raise NotImplementedError("Not solved yet")
