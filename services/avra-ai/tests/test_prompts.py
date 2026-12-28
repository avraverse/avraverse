"""Sanity checks for per-app system prompts. These tests pass in v0."""

from avra_ai.domain.models import AppId
from avra_ai.domain.prompts import system_prompt_for


def test_each_app_has_a_non_empty_prompt() -> None:
    for app_id in AppId:
        prompt = system_prompt_for(app_id)
        assert prompt.strip() != ""


def test_workout_and_my_day_prompts_are_different() -> None:
    workout = system_prompt_for(AppId.WORKOUT)
    my_day = system_prompt_for(AppId.MY_DAY)
    assert workout != my_day


def test_prompts_stay_family_safe_in_plain_language() -> None:
    for app_id in AppId:
        prompt = system_prompt_for(app_id).lower()
        assert "plain language" in prompt
        assert "buy" in prompt or "buying" in prompt
