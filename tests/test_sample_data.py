"""The sample data file lets the page be seen with every graph filled, without
AWS credentials. It has to stay exactly what a real build would write."""

import json

from tests.sample_data import SAMPLE_DATA_FILE, sample_data_file


def sample() -> dict:
    return json.loads(SAMPLE_DATA_FILE.read_bytes())


def test_the_committed_sample_is_what_the_build_makes_of_the_made_up_history():
    # If this fails after a change to the build, write the sample again:
    # uv run python -m tests.sample_data
    assert SAMPLE_DATA_FILE.read_bytes() == sample_data_file()


def test_the_sample_fills_the_change_by_lead_time_down_to_one_day():
    lead_times = [entry["lead_time"] for entry in sample()["change_by_lead_time"]]

    assert lead_times[-1] == 1
    assert lead_times == list(range(lead_times[0], 0, -1))


def test_the_sample_has_a_not_listed_gap_between_upcoming_prices():
    states = [entry["state"] for entry in sample()["upcoming_prices"]]

    gap = states.index("not_listed")
    assert "available" in states[:gap]
    assert "available" in states[gap:]


def test_the_sample_has_an_unavailable_upcoming_date():
    states = [entry["state"] for entry in sample()["upcoming_prices"]]

    assert "unavailable" in states


def test_the_sample_has_a_visit_date_that_left_the_calendar_and_came_back():
    histories = sample()["histories"].values()

    def came_back(history: list[dict]) -> bool:
        states = [sighting["state"] for sighting in history]
        gap = states.index("not_listed") if "not_listed" in states else None
        return gap is not None and "available" in states[:gap] and "available" in states[gap:]

    assert any(came_back(history) for history in histories)
