"""Test doubles for the store, the archive and S3."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path

import boto3
from botocore.stub import Stubber

FIXTURES = Path(__file__).parent / "fixtures"

# The SKU the saved SKU list shows as the 1 Day Studio Pass for an Adult.
ADULT = 30831


def fixture(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


def stubbed_s3():
    """An S3 client that answers only with the responses queued on its stubber."""
    s3 = boto3.client(
        "s3",
        region_name="ap-northeast-1",
        aws_access_key_id="testing",
        aws_secret_access_key="testing",
    )
    stubber = Stubber(s3)
    stubber.activate()
    return s3, stubber


class FakeStore:
    """Serves saved real responses and records every request made to it."""

    def __init__(self) -> None:
        self.requests: list[str] = []
        self.failing: set[str] = set()
        self.unreachable: set[str] = set()
        # Requests answered with a successful but empty price calendar, as the
        # store did for every product on 2026-12-03.
        self.empty: set[str] = set()

    def product_list(self, category: str) -> bytes:
        return self._respond(f"product-list/{category}", fixture(f"product-list-{category}.json"))

    def sku_list(self, product_id: int) -> bytes:
        return self._respond(f"sku-list/{product_id}", fixture("sku-list-139.json"))

    def price_calendar(self, product_id: int) -> bytes:
        return self._respond(f"price-calendar/{product_id}", fixture("price-calendar-139.json"))

    def _respond(self, request: str, body: bytes) -> bytes:
        self.requests.append(request)
        if request in self.unreachable:
            raise TimeoutError("timed out")
        if request in self.failing:
            return fixture("error-parameter-error.json")
        if request in self.empty:
            return EMPTY_CALENDAR
        return body


# The exact body the store returned for every product on 2026-12-03.
EMPTY_CALENDAR = b'{"status":1,"msg":"","data":{"ticket_type":2,"ticket_sell_deadline":"","prices":[]}}'


class InMemoryArchive:
    """Keeps responses in memory and, like the real archive, refuses to replace one."""

    def __init__(self) -> None:
        self.objects: dict[tuple[date, str], bytes] = {}
        self.fetch_times: dict[tuple[date, str], datetime] = {}
        self.manifests: dict[date, dict] = {}

    def snapshot_dates(self) -> list[date]:
        return sorted({stored_date for (stored_date, _) in self.objects})

    def stored_items(self, snapshot_date: date) -> set[str]:
        return {item for (stored_date, item) in self.objects if stored_date == snapshot_date}

    def read(self, snapshot_date: date, item: str) -> bytes:
        return self.objects[(snapshot_date, item)]

    def write(self, snapshot_date: date, item: str, body: bytes, fetched_at: datetime) -> bool:
        if (snapshot_date, item) in self.objects:
            raise AssertionError(f"attempted to replace stored response {item}")
        self.objects[(snapshot_date, item)] = body
        self.fetch_times[(snapshot_date, item)] = fetched_at
        return True

    def fetched_at(self, snapshot_date: date, item: str) -> datetime:
        return self.fetch_times[(snapshot_date, item)]

    def write_manifest(self, snapshot_date: date, manifest: dict) -> None:
        self.manifests[snapshot_date] = manifest


def day(visit_date: str, skus: dict, *, status: object = 1) -> dict:
    """One Visit Date of a price calendar, shaped as the store returns it.

    `skus` maps an SKU id to its price, or to the fields that differ from a
    purchasable SKU.
    """
    entries = {}
    for sku_id, fields in skus.items():
        if not isinstance(fields, dict):
            fields = {"price": fields}
        entries[str(sku_id)] = {
            "date": visit_date,
            "use_at": f"{visit_date} 00:00:00",
            "end_at": None,
            "session_id": "",
            "status": 1,
            "min_num": 0,
            "sort": 0,
            "max_num": 4,
            **fields,
        }
    prices = [entry["price"] for entry in entries.values()]
    price = prices[0] if prices else 0
    return {"date": visit_date, "price": price, "status": status, "sku": entries}


def calendar(*days: dict) -> bytes:
    data = {"ticket_type": 1, "ticket_sell_deadline": "", "prices": list(days)}
    return json.dumps({"status": 1, "msg": "", "data": data}).encode()


def store_snapshot(
    archive: InMemoryArchive,
    snapshot_date: str,
    price_calendar: bytes,
    *,
    sku_list: bytes | None = None,
) -> None:
    """Store the 1 Day Studio Pass responses of one Snapshot, fetched at 04:00 Japan time."""
    day_ = date.fromisoformat(snapshot_date)
    fetched_at = datetime.combine(day_, time(19, 0, 7), UTC) - timedelta(days=1)
    archive.write(day_, "sku-list/139.json", sku_list or fixture("sku-list-139.json"), fetched_at)
    archive.write(day_, "price-calendar/139.json", price_calendar, fetched_at)
