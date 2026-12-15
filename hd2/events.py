"""Esports tournament calendar: Liquipedia (default) and lolesports providers.

The events module only needs *when* a tournament runs, not brackets or scores, so
the provider layer stays deliberately small:

* Liquipedia is queried through its MediaWiki API (JSON + gzip, one request per
  2 seconds via :mod:`hd2.netcache`).  Titles are discovered with the search API
  for the current and next year, then each page's ``Infobox league`` is parsed
  for ``sdate`` / ``edate``; pages without a concrete date are skipped.
* lolesports exposes a public schedule endpoint; it is kept as an optional
  provider because the endpoint is behind a key that is region-dependent.

Both providers return :class:`Event` objects in UTC and never raise: a network
failure comes back as an empty list plus a status string ("offline", "stale",
"cache", "fresh") that the UI shows next to the source name.
"""
from __future__ import annotations

import html
import json
import logging
import re
from dataclasses import dataclass, field
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable
from urllib.parse import quote, urlencode

from . import netcache
from .config import DATA_DIR

LOG = logging.getLogger(__name__)

LIQUIPEDIA = "https://liquipedia.net"
LOLESPORTS_SCHEDULE = "https://esports-api.lolesports.com/persisted/gw/getSchedule?hl=zh-CN"
#: Public desktop key shipped by the lolesports web client; the provider degrades
#: to "offline" when the endpoint rejects it, which is the common case off-region.
LOLESPORTS_KEY = "0TvQnueqKa5mxJntVWt0w4LpLSSiF19a8wLoPLD"
GZIP = {"Accept-Encoding": "gzip"}
SIX_HOURS = 6 * 3600.0

_YEAR_RE = re.compile(r"(?:19|20)\d{2}")
_DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_NOISE_TITLES = ("Main Page", "Portal:", "Rankings", "Statistics", "/Team", "Tournaments")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_day(value: Any) -> datetime | None:
    """Parse ``YYYY-MM-DD`` (Liquipedia infobox format) into a UTC midnight."""
    if not isinstance(value, str):
        return None
    match = _DATE_RE.match(value.strip())
    if not match:
        return None
    try:
        return datetime(int(match.group(1)), int(match.group(2)), int(match.group(3)), tzinfo=timezone.utc)
    except ValueError:
        return None


@dataclass(frozen=True)
class Event:
    game: str
    title: str
    start: datetime
    end: datetime
    source: str
    url: str = ""
    city: str = ""
    country: str = ""
    stage: str = ""
    #: Team names this event is between, when the provider exposes them.
    teams: tuple[str, ...] = ()

    @property
    def key(self) -> str:
        return f"{self.game}:{self.title}:{self.start:%Y%m%d}"

    def as_dict(self, at: datetime | None = None) -> dict:
        at = at or now_utc()
        status = "ended" if self.end < at else ("live" if self.start <= at else "upcoming")
        return {
            "id": self.key,
            "game": self.game,
            "title": self.title,
            "stage": self.stage,
            "start_utc": iso(self.start),
            "end_utc": iso(self.end),
            "status": status,
            "teams": list(self.teams),
            "starts_in": int((self.start - at).total_seconds()),
            "ends_in": int((self.end - at).total_seconds()),
            "source": self.source,
            "url": self.url,
            "city": self.city,
            "country": self.country,
        }


class ProviderResult:
    """Events plus the freshness of the data behind them."""

    def __init__(self, events: Iterable[Event] = (), status: str = "offline", fetched_at: datetime | None = None) -> None:
        self.events = list(events)
        self.status = status
        self.fetched_at = fetched_at or now_utc()


# -- Liquipedia ---------------------------------------------------------------


def _api(wiki: str, params: dict[str, Any]) -> str:
    return f"{LIQUIPEDIA}/{wiki}/api.php?" + urlencode(params)


def _clean_title(title: str) -> str:
    return re.sub(r"\s+", " ", title.replace("_", " ")).strip()


def discover_titles(wiki: str, years: Iterable[int], limit: int = 10) -> list[str]:
    """Search Liquipedia for tournament pages of the given years.

    Liquipedia's search index is good enough for "2027"-style queries; the
    results are filtered to titles that contain one of the years and are not
    portals / team pages / ranking pages.
    """
    years = [str(year) for year in years]
    titles: list[str] = []
    for year in years:
        url = _api(wiki, {"action": "query", "list": "search", "srsearch": year, "srlimit": 20, "format": "json", "formatversion": 2})
        payload, _status = netcache.http_cached(url, ttl=SIX_HOURS, headers=GZIP, timeout=15)
        if not isinstance(payload, dict):
            continue
        rows = (payload.get("query") or {}).get("search") or []
        for row in rows:
            title = _clean_title(str(row.get("title") or ""))
            if not title or not _YEAR_RE.search(title):
                continue
            if any(noise.lower() in title.lower() for noise in _NOISE_TITLES):
                continue
            if title not in titles:
                titles.append(title)
    return titles[:limit]


def parse_infobox(wikitext: str, *, game: str, title: str, source: str, url: str) -> Event | None:
    """Read the tournament window out of an ``Infobox league`` block."""
    if not wikitext:
        return None
    text = re.sub(r"<!--.*?-->", "", wikitext, flags=re.S)
    fields: dict[str, str] = {}
    for key in ("sdate", "edate", "date", "name", "city", "country"):
        match = re.search(r"\|\s*" + key + r"\s*=\s*([^\n|}]*)", text)
        if match:
            fields[key] = html.unescape(match.group(1)).strip()
    start = parse_day(fields.get("sdate") or fields.get("date"))
    if start is None:
        return None
    end = parse_day(fields.get("edate")) or start
    if end < start:
        end = start
    name = fields.get("name") or title.split("/")[0]
    return Event(
        game=game,
        title=name,
        start=start,
        end=end,
        source=source,
        url=url,
        city=fields.get("city", ""),
        country=fields.get("country", ""),
    )


def fetch_liquipedia(
    *,
    game: str,
    wiki: str,
    pinned: Iterable[str] = (),
    discover: bool = True,
    years: Iterable[int] | None = None,
    max_pages: int = 8,
    force: bool = False,
) -> ProviderResult:
    years = list(years or [])
    titles = [_clean_title(title) for title in pinned if str(title).strip()]
    if discover:
        for title in discover_titles(wiki, years or [now_utc().year, now_utc().year + 1], limit=max_pages):
            if title not in titles:
                titles.append(title)
    titles = titles[:max_pages]
    events: list[Event] = []
    statuses: list[str] = []
    for title in titles:
        url = _api(wiki, {"action": "parse", "page": title, "prop": "wikitext", "format": "json", "formatversion": 2})
        payload, status = netcache.http_cached(url, ttl=SIX_HOURS, headers=GZIP, timeout=20, force=force)
        statuses.append(status)
        if status in {"offline", "backoff"} and not events:
            # The host is rate-limited or unreachable: stop hammering it and let
            # the module fall back to the bundled calendar.
            break
        if not isinstance(payload, dict):
            continue
        wikitext = ((payload.get("parse") or {}).get("wikitext")) or ""
        page_url = f"{LIQUIPEDIA}/{wiki}/{quote(title.replace(' ', '_'))}"
        event = parse_infobox(wikitext, game=game, title=title, source="Liquipedia", url=page_url)
        if event:
            events.append(event)
    events = _upcoming(events)
    return ProviderResult(events, _combine(statuses), None)


# -- lolesports ---------------------------------------------------------------


def parse_lolesports(payload: Any) -> list[Event]:
    """Map the public schedule payload into events (one per match)."""
    events: list[Event] = []
    if not isinstance(payload, dict):
        return events
    data = payload.get("data") or {}
    schedule = data.get("schedule") or {}
    for match in schedule.get("events") or []:
        if not isinstance(match, dict):
            continue
        start = match.get("startTime")
        try:
            start_dt = datetime.fromisoformat(str(start).replace("Z", "+00:00"))
        except (TypeError, ValueError):
            continue
        league = match.get("league") or {}
        name = str((match.get("match") or {}).get("name") or league.get("name") or "LoL Match")
        best_of = (match.get("match") or {}).get("strategy") or {}
        stage = ""
        if best_of.get("count"):
            stage = f"BO{best_of.get('count')}"
        raw_teams = (match.get("match") or {}).get("teams") or []
        team_names = tuple(
            str((team or {}).get("name") or (team or {}).get("code") or "").strip()
            for team in raw_teams
        )
        team_names = tuple(name for name in team_names if name)
        team_a = team_names[0] if len(team_names) > 0 else None
        team_b = team_names[1] if len(team_names) > 1 else None
        title = f"{team_a} vs {team_b}" if team_a and team_b else name
        events.append(
            Event(
                game="lol",
                title=title,
                start=start_dt,
                end=start_dt + timedelta(hours=1),
                source="lolesports",
                url="https://lolesports.com",
                stage=stage,
                teams=team_names,
            )
        )
    events.sort(key=lambda event: event.start)
    return events


def fetch_lolesports(*, game: str = "lol", force: bool = False) -> ProviderResult:
    payload, status = netcache.http_cached(
        LOLESPORTS_SCHEDULE,
        ttl=2 * 3600,
        headers={"x-api-key": LOLESPORTS_KEY, **GZIP},
        timeout=15,
        force=force,
    )
    if not isinstance(payload, dict):
        return ProviderResult([], "offline" if status == "error" else "stale")
    events = [event for event in parse_lolesports(payload) if event.game == game]
    return ProviderResult(_upcoming(events), status)


# -- bundled calendar ---------------------------------------------------------


def load_builtin(game: str, path: Any = None) -> list[Event]:
    """Read the shipped fallback calendar (``data/events.json``)."""
    source = Path(path) if path is not None else DATA_DIR / "events.json"
    try:
        payload = json.loads(source.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    events: list[Event] = []
    for row in payload.get("events") or []:
        if not isinstance(row, dict) or str(row.get("game") or "").lower() != game:
            continue
        start = parse_day(row.get("start"))
        if start is None:
            continue
        end = parse_day(row.get("end")) or start
        events.append(
            Event(
                game=game,
                title=str(row.get("title") or "Tournament"),
                start=start,
                end=end,
                source=str(row.get("source") or "BUILTIN"),
                url=str(row.get("url") or ""),
                city=str(row.get("city") or ""),
                country=str(row.get("country") or ""),
            )
        )
    return _upcoming(events)


# -- helpers ------------------------------------------------------------------


def _upcoming(events: Iterable[Event], horizon: timedelta = timedelta(days=500)) -> list[Event]:
    cutoff = now_utc() - timedelta(days=1)
    limit = now_utc() + horizon
    kept = [event for event in events if event.end >= cutoff and event.start <= limit]
    kept.sort(key=lambda event: event.start)
    return kept


def _combine(statuses: Iterable[str]) -> str:
    statuses = list(statuses)
    for wanted in ("fresh", "cache", "stale", "backoff"):
        if wanted in statuses:
            return wanted
    return "offline"


def event_targets(board: dict) -> list[dict]:
    """Turn one game's calendar into selectable countdown targets.

    Events become ``event:`` targets; teams mentioned by provider rows become
    ``team:`` targets pointing at their next match.  Every target carries the
    same fields so the renderer can tick them with one code path.
    """
    targets: list[dict] = []
    teams: dict[str, dict] = {}
    for item in board.get("items") or []:
        if not isinstance(item, dict) or not item.get("start_utc"):
            continue
        starts_in = item.get("starts_in")
        start_in = starts_in if isinstance(starts_in, int) else None
        targets.append(
            {
                "id": f"event:{item.get('id') or item.get('title')}",
                "game": board.get("id"),
                "kind": "event",
                "label": str(item.get("title") or ""),
                "sub": str(item.get("stage") or item.get("source") or ""),
                "start_utc": item.get("start_utc"),
                "end_utc": item.get("end_utc"),
                "starts_in": start_in,
                "city": item.get("city") or "",
                "country": item.get("country") or "",
                "teams": list(item.get("teams") or []),
            }
        )
        for raw_team in item.get("teams") or []:
            team = str(raw_team).strip()
            if not team:
                continue
            current = teams.get(team)
            if current is None or (start_in is not None and (current["starts_in"] is None or start_in < current["starts_in"])):
                teams[team] = {
                    "id": f"team:{team}",
                    "game": board.get("id"),
                    "kind": "team",
                    "label": team,
                    "sub": str(item.get("title") or ""),
                    "start_utc": item.get("start_utc"),
                    "end_utc": item.get("end_utc"),
                    "starts_in": start_in,
                    "city": item.get("city") or "",
                    "country": item.get("country") or "",
                    "teams": list(item.get("teams") or []),
                }
    targets.extend(teams.values())
    known = {target["id"] for target in targets}
    for row in (board.get("roster") or {}).get("teams") or []:
        name = str((row or {}).get("name") or "").strip()
        target_id = f"team:{name}"
        if not name or target_id in known:
            continue
        known.add(target_id)
        region = str((row or {}).get("region") or "").strip()
        targets.append(
            {
                "id": target_id,
                "game": board.get("id"),
                "kind": "team",
                "label": name,
                "sub": f"{region} · 赛程待定" if region else "赛程待定",
                "region": region,
                "start_utc": None,
                "end_utc": None,
                "starts_in": None,
                "city": "",
                "country": "",
                "teams": [name],
            }
        )
    targets.sort(key=lambda target: (target["starts_in"] is None, target["starts_in"] or 0))
    return targets
