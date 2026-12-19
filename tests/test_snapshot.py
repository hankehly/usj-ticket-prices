from datetime import UTC, date, datetime

import pytest

from tests.fakes import EMPTY_CALENDAR, FakeStore, InMemoryArchive, fixture
from usj_ticket_prices.handler import run
from usj_ticket_prices.snapshot import (
    StoreError,
    check_response,
    looks_like_outage,
    product_ids,
    snapshot_date,
    take_snapshot,
)

DAY = date(2026, 11, 15)
STUDIO_PASS_IDS = product_ids(fixture("product-list-studio-pass.json"))
EXPRESS_PASS_IDS = product_ids(fixture("product-list-express-pass.json"))
ALL_IDS = STUDIO_PASS_IDS + EXPRESS_PASS_IDS


def test_first_run_of_the_day_stores_everything_the_store_lists():
    store, archive = FakeStore(), InMemoryArchive()

    result = take_snapshot(DAY, store, archive)

    expected = {"product-list/studio-pass.json", "product-list/express-pass.json"}
    for product_id in ALL_IDS:
        expected |= {f"sku-list/{product_id}.json", f"price-calendar/{product_id}.json"}
    assert archive.stored_items(DAY) == expected
    assert result.complete
    assert archive.manifests[DAY]["complete"] is True
    assert archive.manifests[DAY]["missing"] == []


def test_responses_are_stored_exactly_as_received_with_their_fetch_time():
    store, archive = FakeStore(), InMemoryArchive()
    fetched_at = datetime(2026, 11, 14, 19, 0, tzinfo=UTC)

    take_snapshot(DAY, store, archive, now=lambda: fetched_at)

    assert archive.read(DAY, "price-calendar/139.json") == fixture("price-calendar-139.json")
    assert archive.read(DAY, "product-list/studio-pass.json") == fixture(
        "product-list-studio-pass.json"
    )
    assert archive.fetched_at(DAY, "price-calendar/139.json") == fetched_at


def test_second_run_on_the_same_date_asks_the_store_for_nothing():
    store, archive = FakeStore(), InMemoryArchive()
    take_snapshot(DAY, store, archive)
    store.requests.clear()

    result = take_snapshot(DAY, store, archive)

    assert store.requests == []
    assert result.fetched == []
    assert result.complete


def test_a_failure_reported_by_the_store_is_not_stored():
    store, archive = FakeStore(), InMemoryArchive()
    store.failing = {"price-calendar/139"}

    result = take_snapshot(DAY, store, archive)

    assert result.missing == ["price-calendar/139.json"]
    assert not result.complete
    assert "price-calendar/139.json" not in archive.stored_items(DAY)
    assert archive.manifests[DAY]["complete"] is False
    assert archive.manifests[DAY]["missing"] == ["price-calendar/139.json"]


def test_an_unreachable_store_counts_as_a_failure():
    store, archive = FakeStore(), InMemoryArchive()
    store.unreachable = {"sku-list/145"}

    result = take_snapshot(DAY, store, archive)

    assert result.missing == ["sku-list/145.json"]


def test_a_later_run_fetches_only_what_is_missing_and_replaces_nothing():
    store, archive = FakeStore(), InMemoryArchive()
    store.failing = {"price-calendar/139", "sku-list/145"}
    take_snapshot(DAY, store, archive)
    stored_by_first_run = dict(archive.objects)
    store.failing = set()
    store.requests.clear()

    # InMemoryArchive raises if any stored response is written again.
    result = take_snapshot(DAY, store, archive)

    assert sorted(store.requests) == ["price-calendar/139", "sku-list/145"]
    assert result.complete
    for key, body in stored_by_first_run.items():
        assert archive.objects[key] == body


class OverlappedArchive(InMemoryArchive):
    """An archive in which another run stores one response just before this run does."""

    def __init__(self, contested_item: str) -> None:
        super().__init__()
        self.contested_item = contested_item

    def write(self, snapshot_date, item, body, fetched_at) -> bool:
        if item == self.contested_item:
            self.objects[(snapshot_date, item)] = body  # the other run's write
            return False
        return super().write(snapshot_date, item, body, fetched_at)


def test_a_response_stored_first_by_an_overlapping_run_does_not_stop_this_run():
    store, archive = FakeStore(), OverlappedArchive("product-list/studio-pass.json")

    result = take_snapshot(DAY, store, archive)

    assert result.complete
    assert "product-list/studio-pass.json" not in result.fetched
    assert "price-calendar/139.json" in archive.stored_items(DAY)
    assert archive.manifests[DAY]["complete"] is True


def test_a_failed_product_list_leaves_the_other_category_captured():
    store, archive = FakeStore(), InMemoryArchive()
    store.failing = {"product-list/express-pass"}

    result = take_snapshot(DAY, store, archive)

    assert result.missing == ["product-list/express-pass.json"]
    for product_id in STUDIO_PASS_IDS:
        assert f"price-calendar/{product_id}.json" in archive.stored_items(DAY)
    for product_id in EXPRESS_PASS_IDS:
        assert f"price-calendar/{product_id}.json" not in archive.stored_items(DAY)


def test_the_run_stops_asking_after_repeated_failures():
    store, archive = FakeStore(), InMemoryArchive()
    for product_id in ALL_IDS:
        store.failing |= {f"sku-list/{product_id}", f"price-calendar/{product_id}"}

    result = take_snapshot(DAY, store, archive, failure_limit=5)

    product_requests = [r for r in store.requests if not r.startswith("product-list/")]
    assert len(product_requests) == 5
    assert len(result.missing) == 2 * len(ALL_IDS)


def all_calendars() -> set[str]:
    return {f"price-calendar/{product_id}" for product_id in ALL_IDS}


def test_a_run_whose_price_calendars_are_mostly_empty_stores_none_of_them():
    store, archive = FakeStore(), InMemoryArchive()
    store.empty = all_calendars()

    result = take_snapshot(DAY, store, archive)

    calendars = sorted(f"{request}.json" for request in all_calendars())
    assert not any(item.startswith("price-calendar/") for item in archive.stored_items(DAY))
    assert sorted(result.missing) == calendars
    assert sorted(result.refused) == calendars
    assert not result.complete
    assert archive.manifests[DAY]["complete"] is False
    assert sorted(archive.manifests[DAY]["refused"]) == calendars
    # The product and SKU lists are still kept, so later runs agree on the products.
    assert f"sku-list/{ALL_IDS[0]}.json" in archive.stored_items(DAY)


def test_a_later_run_fetches_the_refused_calendars_again():
    store, archive = FakeStore(), InMemoryArchive()
    store.empty = all_calendars()
    take_snapshot(DAY, store, archive)
    store.empty = set()
    store.requests.clear()

    result = take_snapshot(DAY, store, archive)

    assert sorted(store.requests) == sorted(all_calendars())
    assert result.complete
    assert result.refused == []
    assert archive.read(DAY, "price-calendar/139.json") == fixture("price-calendar-139.json")


def test_a_few_empty_price_calendars_are_stored_as_received():
    # Normally one or two products have nothing on sale.
    store, archive = FakeStore(), InMemoryArchive()
    empty = {f"price-calendar/{product_id}" for product_id in ALL_IDS[:2]}
    store.empty = empty

    result = take_snapshot(DAY, store, archive)

    assert result.complete
    assert result.refused == []
    for request in empty:
        assert archive.read(DAY, f"{request}.json") == EMPTY_CALENDAR


def test_exactly_half_empty_is_stored_but_one_more_is_refused():
    calendars = [fixture("price-calendar-139.json")] * 3 + [EMPTY_CALENDAR] * 3
    assert not looks_like_outage(calendars)
    assert looks_like_outage(calendars + [EMPTY_CALENDAR])


def test_too_few_calendars_never_count_as_an_outage():
    # A retry run that fetches only the last few calendars must not refuse a
    # product that really has nothing on sale.
    assert not looks_like_outage([EMPTY_CALENDAR] * 4)
    assert looks_like_outage([EMPTY_CALENDAR] * 5)


def test_a_calendar_sent_as_a_bare_empty_list_counts_as_empty():
    assert looks_like_outage([b'{"status":1,"msg":"","data":[]}'] * 5)


def test_a_reply_with_no_data_counts_as_empty_rather_than_crashing():
    assert looks_like_outage([b'{"status":1,"msg":""}'] * 5)


def test_calendars_with_prices_are_stored_even_when_most_others_are_empty():
    store, archive = FakeStore(), InMemoryArchive()
    full = {f"price-calendar/{product_id}" for product_id in ALL_IDS[:3]}
    store.empty = all_calendars() - full

    result = take_snapshot(DAY, store, archive)

    for request in full:
        assert f"{request}.json" in archive.stored_items(DAY)
    assert sorted(result.refused) == sorted(f"{r}.json" for r in all_calendars() - full)


def test_empty_calendars_wait_while_the_rest_of_the_day_is_missing():
    # A run cut short by failures must not store the few empty replies it got
    # before the cut, since they may be the start of an outage.
    store, archive = FakeStore(), InMemoryArchive()
    store.empty = {f"price-calendar/{ALL_IDS[0]}"}
    store.failing = {f"sku-list/{product_id}" for product_id in ALL_IDS[1:]}

    result = take_snapshot(DAY, store, archive, failure_limit=5)

    assert f"price-calendar/{ALL_IDS[0]}.json" not in archive.stored_items(DAY)
    assert f"price-calendar/{ALL_IDS[0]}.json" in result.refused


def test_a_retry_stores_a_truly_empty_calendar_once_the_day_is_otherwise_full():
    store, archive = FakeStore(), InMemoryArchive()
    last = f"price-calendar/{ALL_IDS[-1]}"
    store.unreachable = {last}
    take_snapshot(DAY, store, archive)
    store.unreachable, store.empty = set(), {last}

    result = take_snapshot(DAY, store, archive)

    assert result.complete
    assert archive.read(DAY, f"{last}.json") == EMPTY_CALENDAR


def test_an_outage_that_outlasts_a_cut_short_run_is_still_refused_on_retry():
    # The first run holds back its empty calendars because a few timed out.
    # The retry fetches them all again, finds the whole day empty, and
    # refuses it.
    store, archive = FakeStore(), InMemoryArchive()
    late = {f"price-calendar/{product_id}" for product_id in ALL_IDS[:5]}
    store.unreachable = late
    store.empty = all_calendars()
    first = take_snapshot(DAY, store, archive)
    assert first.refused  # Held because the timed-out calendars were missing.
    store.unreachable = set()

    second = take_snapshot(DAY, store, archive)

    assert not any(item.startswith("price-calendar/") for item in archive.stored_items(DAY))
    assert not second.complete


def test_a_run_that_refuses_every_calendar_still_starts_a_build_and_does_not_alert_early():
    store, archive, alerts = FakeStore(), InMemoryArchive(), Alerts()
    store.empty = all_calendars()
    builds = []

    run({}, store, archive, alerts, on_new_data=lambda: builds.append(1), now=lambda: NOW)

    assert builds == [1]  # The product and SKU lists were stored.
    assert alerts.sent == []


def test_the_final_run_alert_says_when_calendars_were_refused_as_empty():
    store, archive, alerts = FakeStore(), InMemoryArchive(), Alerts()
    store.empty = all_calendars()

    run({"final": True}, store, archive, alerts, on_new_data=lambda: None, now=lambda: NOW)

    assert len(alerts.sent) == 1
    assert "empty" in alerts.sent[0][1]


def test_a_snapshot_belongs_to_the_japan_time_date():
    # 19:00 UTC on the 14th is 04:00 on the 15th in Japan.
    assert snapshot_date(datetime(2026, 11, 14, 19, 0, tzinfo=UTC)) == date(2026, 11, 15)
    assert snapshot_date(datetime(2026, 11, 14, 14, 59, tzinfo=UTC)) == date(2026, 11, 14)


def test_a_status_zero_response_is_a_failure_even_though_it_is_valid_json():
    with pytest.raises(StoreError, match="Parameter Error"):
        check_response(fixture("error-parameter-error.json"))
    with pytest.raises(StoreError):
        check_response(b"<html>home page</html>")


class Alerts:
    def __init__(self) -> None:
        self.sent: list[tuple[str, str]] = []

    def __call__(self, subject: str, message: str) -> None:
        self.sent.append((subject, message))


NOW = datetime(2026, 11, 15, 1, 0, tzinfo=UTC)  # 10:00 Japan time


def test_the_final_run_alerts_once_when_the_snapshot_is_incomplete():
    store, archive, alerts = FakeStore(), InMemoryArchive(), Alerts()
    store.failing = {"price-calendar/139"}

    run({"final": True}, store, archive, alerts, on_new_data=lambda: None, now=lambda: NOW)

    assert len(alerts.sent) == 1
    subject, message = alerts.sent[0]
    assert "2026-11-15" in subject
    assert "price-calendar/139.json" in message


def test_earlier_runs_do_not_alert_because_a_later_run_may_fill_the_gap():
    store, archive, alerts = FakeStore(), InMemoryArchive(), Alerts()
    store.failing = {"price-calendar/139"}

    run({"final": False}, store, archive, alerts, on_new_data=lambda: None, now=lambda: NOW)

    assert alerts.sent == []


def test_the_final_run_stays_quiet_when_the_snapshot_is_complete():
    store, archive, alerts = FakeStore(), InMemoryArchive(), Alerts()

    result = run({"final": True}, store, archive, alerts, on_new_data=lambda: None, now=lambda: NOW)

    assert alerts.sent == []
    assert result.snapshot_date == date(2026, 11, 15)


class Builds:
    def __init__(self) -> None:
        self.started = 0

    def __call__(self) -> None:
        self.started += 1


def test_a_run_that_added_data_starts_a_build_of_the_data_file():
    store, archive, builds = FakeStore(), InMemoryArchive(), Builds()

    run({"final": False}, store, archive, Alerts(), on_new_data=builds, now=lambda: NOW)

    assert builds.started == 1


def test_a_run_that_added_nothing_starts_no_build():
    store, archive, builds = FakeStore(), InMemoryArchive(), Builds()
    run({"final": False}, store, archive, Alerts(), on_new_data=lambda: None, now=lambda: NOW)

    run({"final": False}, store, archive, Alerts(), on_new_data=builds, now=lambda: NOW)

    assert builds.started == 0


def test_an_incomplete_final_run_that_added_data_both_alerts_and_starts_a_build():
    store, archive, alerts, builds = FakeStore(), InMemoryArchive(), Alerts(), Builds()
    store.failing = {"price-calendar/139"}

    run({"final": True}, store, archive, alerts, on_new_data=builds, now=lambda: NOW)

    assert len(alerts.sent) == 1
    assert builds.started == 1


def test_a_build_still_starts_when_the_alert_cannot_be_sent():
    store, archive, builds = FakeStore(), InMemoryArchive(), Builds()
    store.failing = {"price-calendar/139"}

    def broken_alert(subject: str, message: str) -> None:
        raise ConnectionError("alert service unreachable")

    with pytest.raises(ConnectionError):
        run({"final": True}, store, archive, broken_alert, on_new_data=builds, now=lambda: NOW)

    assert builds.started == 1


class FailingManifestArchive(InMemoryArchive):
    """An archive that stores responses but cannot write the manifest."""

    def write_manifest(self, snapshot_date, manifest) -> None:
        raise ConnectionError("storage unreachable")


def test_a_run_that_crashes_after_storing_data_still_starts_a_build():
    store, archive, builds = FakeStore(), FailingManifestArchive(), Builds()

    with pytest.raises(ConnectionError):
        run({"final": False}, store, archive, Alerts(), on_new_data=builds, now=lambda: NOW)

    assert "price-calendar/139.json" in archive.stored_items(date(2026, 11, 15))
    assert builds.started == 1


class ReadOnlyArchive(InMemoryArchive):
    """An archive that refuses every write."""

    def write(self, snapshot_date, item, body, fetched_at) -> bool:
        raise ConnectionError("storage unreachable")


def test_a_run_that_crashes_before_storing_anything_starts_no_build():
    store, archive, builds = FakeStore(), ReadOnlyArchive(), Builds()

    with pytest.raises(ConnectionError):
        run({"final": False}, store, archive, Alerts(), on_new_data=builds, now=lambda: NOW)

    assert builds.started == 0
