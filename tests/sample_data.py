"""The made-up history behind the page's sample data file.

Every price here is invented. The sample is the real build run over this
history, so it always has the shape of a real data file. Write it again after
a change to the build:

    uv run python -m tests.sample_data
"""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
from zlib import crc32

from tests.fakes import ADULT, InMemoryArchive, calendar, day, store_snapshot
from usj_ticket_prices.data_file import build_data_file

SAMPLE_DATA_FILE = Path(__file__).resolve().parent.parent / "page" / "sample-data.json"

# 75 daily Snapshots, enough for the change by Lead Time to reach one day.
FIRST_SNAPSHOT = date(2026, 9, 1)
LAST_SNAPSHOT = date(2026, 11, 14)
# Each calendar lists the Snapshot's date and the 61 days after it.
CALENDAR_DAYS = 62

PRICES = (8400, 8900, 9400, 9900, 10400, 10900, 11400, 11900)
# Monday first. Weekends cost more.
WEEKDAY_TIERS = (1, 1, 1, 1, 2, 4, 3)

# Left the calendar for good, six Snapshots before the last.
DROPPED = date(2026, 12, 2)
DROPPED_FROM = date(2026, 11, 9)
# Left the calendar for five Snapshots and came back.
GONE_FOR_A_WHILE = date(2026, 11, 25)
GONE_BETWEEN = (date(2026, 10, 20), date(2026, 10, 24))
# Listed, but marked not purchasable in the last four Snapshots.
UNAVAILABLE = date(2026, 11, 21)
UNAVAILABLE_FROM = date(2026, 11, 11)


def sample_data_file() -> bytes:
    return build_data_file(sample_history())


def sample_history() -> InMemoryArchive:
    archive = InMemoryArchive()
    for offset in range((LAST_SNAPSHOT - FIRST_SNAPSHOT).days + 1):
        snapshot_date = FIRST_SNAPSHOT + timedelta(days=offset)
        days = []
        for ahead in range(CALENDAR_DAYS):
            visit_date = snapshot_date + timedelta(days=ahead)
            if _is_listed(visit_date, snapshot_date):
                purchasable = not (visit_date == UNAVAILABLE and snapshot_date >= UNAVAILABLE_FROM)
                days.append(
                    day(
                        visit_date.isoformat(),
                        {ADULT: _price(visit_date, lead_time=ahead)},
                        status=1 if purchasable else 0,
                    )
                )
        store_snapshot(archive, snapshot_date.isoformat(), calendar(*days))
    return archive


def _is_listed(visit_date: date, snapshot_date: date) -> bool:
    if visit_date == DROPPED:
        return snapshot_date < DROPPED_FROM
    if visit_date == GONE_FOR_A_WHILE:
        return not GONE_BETWEEN[0] <= snapshot_date <= GONE_BETWEEN[1]
    return True


def _price(visit_date: date, *, lead_time: int) -> int:
    """An invented price that depends on the day of the week and the season,
    and for some Visit Dates moves as the visit gets closer."""
    tier = WEEKDAY_TIERS[visit_date.weekday()]
    if (visit_date.month, visit_date.day) >= (12, 20) or (visit_date.month, visit_date.day) <= (1, 5):
        tier += 2
    # Stands in for chance, but gives the same answer on every run.
    draw = crc32(visit_date.isoformat().encode())
    tier += draw % 2
    if draw % 3 == 0 and lead_time <= 30:
        tier += 1
    if draw % 5 == 0 and lead_time <= 10:
        tier += 1
    if draw % 11 == 0 and lead_time <= 20:
        tier -= 1
    return PRICES[max(0, min(tier, len(PRICES) - 1))]


if __name__ == "__main__":
    SAMPLE_DATA_FILE.write_bytes(sample_data_file())
    print(f"Wrote {SAMPLE_DATA_FILE}")
