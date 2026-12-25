"""Sanity checks for the fake provider. These tests pass in v0."""

from avra_ai.adapters.fake_provider import FakeAiProvider
from avra_ai.domain.models import AiReply


def test_fake_provider_returns_a_reply() -> None:
    provider = FakeAiProvider()
    reply = provider.complete("Be kind.", "How do I start?")
    assert isinstance(reply, AiReply)
    assert reply.text != ""


def test_fake_provider_is_deterministic() -> None:
    provider = FakeAiProvider()
    first = provider.complete("Be kind.", "How do I start?")
    second = provider.complete("Be kind.", "How do I start?")
    assert first == second


def test_fake_provider_includes_prompt_and_user_message() -> None:
    provider = FakeAiProvider()
    reply = provider.complete("Workout prompt", "Count my swings")
    assert "Workout prompt" in reply.text
    assert "Count my swings" in reply.text
