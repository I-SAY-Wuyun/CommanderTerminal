"""Tests for the events module: parsers, bundled calendar, module merging.

No network: provider fetchers are stubbed. Run with

    python -m unittest tests.test_events -v
"""
from __future__ import annotations

import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from hd2.events import Event, event_targets, load_builtin, parse_infobox, parse_lolesports
from hd2.modules import load_registry
from hd2.modules.events_mod import EventsModule

NOW = datetime.now(timezone.utc)


def iso_days(days: int) -> str:
    return (NOW + timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


INFOBOX = """{{Infobox league
|name=Six Invitational 2027
|sdate=2027-02-01
|edate=2027-02-14
|city=São Paulo
|country=Brazil
}}"""


class ParseInfoboxTests(unittest.TestCase):
    def test_parses_dates_and_city(self) -> None:
        event = parse_infobox(INFOBOX, game="r6", title="Six Invitational 2027", source="Liquipedia", url="https://x")
        self.assertIsNotNone(event)
        assert event is not None
        self.assertEqual(event.start.date().isoformat(), "2027-02-01")
        self.assertEqual(event.end.date().isoformat(), "2027-02-14")
        self.assertEqual(event.city, "São Paulo")
        self.assertEqual(event.country, "Brazil")
        self.assertEqual(event.source, "Liquipedia")

    def test_rejects_pages_without_dates(self) -> None:
        self.assertIsNone(parse_infobox("{{Infobox league|name=X}}", game="r6", title="X", source="s", url=""))

    def test_parses_single_date(self) -> None:
        event = parse_infobox("{{Infobox league\n|date=2027-05-04\n}}", game="lol", title="Season", source="s", url="")
        assert event is not None
        self.assertEqual(event.start.date().isoformat(), "2027-05-04")
        self.assertEqual(event.end.date().isoformat(), "2027-05-04")


class LolesportsTests(unittest.TestCase):
    def test_maps_match_rows(self) -> None:
        payload = {
            "data": {
                "schedule": {
                    "events": [
                        {
                            "startTime": "2027-01-10T08:00:00Z",
                            "league": {"name": "LPL"},
                            "match": {
                                "name": "LPL Spring",
                                "strategy": {"count": 3},
                                "teams": [{"name": "BLG"}, {"name": "TES"}],
                            },
                        }
                    ]
                }
            }
        }
        events = parse_lolesports(payload)
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0].title, "BLG vs TES")
        self.assertEqual(events[0].stage, "BO3")
        self.assertEqual(events[0].game, "lol")
        self.assertEqual(events[0].teams, ("BLG", "TES"))
        self.assertEqual(events[0].as_dict(NOW)["teams"], ["BLG", "TES"])

    def test_ignores_bad_payloads(self) -> None:
        self.assertEqual(parse_lolesports(None), [])
        self.assertEqual(parse_lolesports({"data": {}}), [])


class BuiltinCalendarTests(unittest.TestCase):
    def test_loads_shipped_file(self) -> None:
        events = load_builtin("r6")
        self.assertTrue(any("Six Invitational" in event.title for event in events))
        self.assertTrue(all(event.game == "r6" for event in events))

    def test_unknown_game_is_empty(self) -> None:
        self.assertEqual(load_builtin("nope"), [])

    def test_custom_file(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "events.json"
            path.write_text(json.dumps({"events": [
                {"game": "lol", "title": "Worlds", "start": iso_days(10)[:10], "end": iso_days(20)[:10]}
            ]}), encoding="utf-8")
            events = load_builtin("lol", path)
            self.assertEqual(len(events), 1)
            self.assertEqual(events[0].title, "Worlds")


class FakeProvider:
    def __init__(self, events: list[Event], status: str = "fresh") -> None:
        self.events = events
        self.status = status

    def __call__(self, *args, **kwargs):
        from hd2.events import ProviderResult

        return ProviderResult(self.events, self.status, None)


class ModuleMergeTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        data = Path(self._tmp.name)
        (data / "games.json").write_text(json.dumps([
            {"id": "r6", "name": "R6", "cn": "彩六", "module": "events", "enabled": True,
             "source": "liquipedia", "wiki": "rainbowsix", "pinned": ["Six Invitational/2027"]}
        ]), encoding="utf-8")
        (data / "events.json").write_text(json.dumps({"events": [
            {"game": "r6", "title": "Six Invitational 2027", "start": iso_days(30)[:10],
             "end": iso_days(45)[:10], "city": "São Paulo", "source": "Liquipedia"}
        ]}), encoding="utf-8")
        self.registry = load_registry({}, data / "games.json")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_module_starts_with_builtin_rows(self) -> None:
        module = self.registry.get("r6")
        self.assertIsInstance(module, EventsModule)
        payload = module.payload()
        self.assertEqual(payload["status"], "builtin")
        self.assertEqual(payload["items"][0]["title"], "Six Invitational 2027")

    def test_provider_rows_win_by_title(self) -> None:
        module = self.registry.get("r6")
        provider = FakeProvider([Event(
            game="r6", title="Six Invitational 2027", start=NOW + timedelta(days=20),
            end=NOW + timedelta(days=30), source="Liquipedia", url="https://x", city="São Paulo",
        )])
        module._fetch = provider  # type: ignore[attr-defined]
        module.sync(force=True)
        payload = module.payload()
        self.assertEqual(payload["status"], "fresh")
        self.assertEqual(len(payload["items"]), 1)
        self.assertLess(payload["items"][0]["starts_in"], 30 * 86400)

    def test_provider_failure_keeps_builtin(self) -> None:
        module = self.registry.get("r6")
        module._fetch = FakeProvider([], status="offline")  # type: ignore[attr-defined]
        module.sync(force=True)
        payload = module.payload()
        self.assertEqual(payload["status"], "builtin")
        self.assertTrue(payload["items"])


class TargetTests(unittest.TestCase):
    def _board(self) -> dict:
        return {
            "id": "lol",
            "items": [
                {
                    "id": "lol:A vs B:20270201",
                    "title": "A vs B",
                    "start_utc": "2027-02-01T10:00:00+00:00",
                    "end_utc": "2027-02-01T12:00:00+00:00",
                    "starts_in": 3600,
                    "teams": ["A", "B"],
                    "city": "Seoul",
                },
                {
                    "id": "lol:B vs C:20270205",
                    "title": "B vs C",
                    "start_utc": "2027-02-05T10:00:00+00:00",
                    "end_utc": "2027-02-05T12:00:00+00:00",
                    "starts_in": 7200,
                    "teams": ["B", "C"],
                },
            ],
        }

    def test_makes_event_and_team_targets(self) -> None:
        targets = event_targets(self._board())
        ids = [target["id"] for target in targets]
        self.assertIn("event:lol:A vs B:20270201", ids)
        self.assertIn("team:A", ids)
        self.assertIn("team:B", ids)
        self.assertIn("team:C", ids)
        self.assertEqual(len([target for target in targets if target["kind"] == "event"]), 2)

    def test_team_uses_next_match(self) -> None:
        targets = {target["label"]: target for target in event_targets(self._board()) if target["kind"] == "team"}
        # B plays twice; the earlier match must win.
        self.assertEqual(targets["B"]["title"] if "title" in targets["B"] else targets["B"]["sub"], "A vs B")
        self.assertEqual(targets["B"]["starts_in"], 3600)
        self.assertEqual(targets["B"]["city"], "Seoul")

    def test_targets_are_sorted_by_start(self) -> None:
        targets = event_targets(self._board())
        starts = [target["starts_in"] for target in targets if target["starts_in"] is not None]
        self.assertEqual(starts, sorted(starts))


if __name__ == "__main__":
    unittest.main()


class RosterSourceTests(unittest.TestCase):
    """Parsing the automatic, key-free roster sources."""

    def test_lolesports_regions_groups_by_league(self) -> None:
        from hd2 import roster

        html = (
            'xx{"__typename":"Team","id":"1","name":"T1","code":"T1",'
            '"homeLeague":{"id":"1","name":"LCK"}}'
            'yy{"__typename":"Team","id":"2","name":"TOP ESPORTS","code":"TES",'
            '"homeLeague":{"id":"2","name":"LPL"}}'
        )
        regions = roster._lolesports_regions(html)
        self.assertEqual(regions, {"韩国 LCK": ["T1"], "中国 LPL": ["TOP ESPORTS"]})

    def test_r6esports_regions_uses_region_logo(self) -> None:
        import json

        from hd2 import roster

        payload = {
            "props": {"pageProps": {"pageData": {"standings": {"teams": [
                {"name": "FaZe Clan", "regionLogo": "https://x/4f8e6c72-5e5c.png"},
                {"name": "Team Falcons", "regionLogo": "https://x/4954294b-812b.png"},
                {"name": "No name", "regionLogo": "https://x/none.png"},
            ]}}}}
        }
        html = '<script id="__NEXT_DATA__" type="application/json">' + json.dumps(payload) + '</script>'
        regions = roster._r6esports_regions(html)
        self.assertEqual(regions, {"南美": ["FaZe Clan"], "欧洲": ["Team Falcons"]})
