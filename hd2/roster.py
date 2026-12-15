"""Team roster scraped from Liquipedia's per-game team portals.

The events picker wants real teams grouped by region even when no schedule is
published.  Liquipedia maintains a curated ``Portal:Teams`` page per game with
regional sections, which is the closest thing to an authoritative list we can
reach without an API key.  This module fetches that page at a very low rate,
parses the team cards, and caches the result in ``data/teams.json`` so the app
never blocks on the network.

Only the portal HTML is parsed; no page is modified and no login is involved.
The fetch respects a 3 second gap between requests and re-uses the shared
:mod:`hd2.netcache` cache, so a blocked IP fails soft instead of hammering.
"""
from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from .netcache import http_cached

LOG = logging.getLogger("hd2.roster")

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CACHE_FILE = DATA_DIR / "teams.json"

#: portal URL per game; the trailing page is the curated team list
PORTALS = {
    "lol": ("leagueoflegends", "Portal:Teams"),
    "r6": ("rainbowsix", "Portal:Teams"),
}

#: heading text -> canonical region label (Chinese labels used by the UI)
REGION_ALIASES = {
    "china": "中国 LPL",
    "lpl": "中国 LPL",
    "korea": "韩国 LCK",
    "lck": "韩国 LCK",
    "europe": "欧洲 EMEA",
    "emea": "欧洲 EMEA",
    "lec": "欧洲 EMEA",
    "north america": "北美 LCS",
    "na": "北美 LCS",
    "lcs": "北美 LCS",
    "brazil": "巴西 CBLOL",
    "cblol": "巴西 CBLOL",
    "latin america": "拉美 LLA",
    "latin america north": "拉美 LLA",
    "latin america south": "拉美 LLA",
    "lla": "拉美 LLA",
    "vietnam": "越南 VCS",
    "vcs": "越南 VCS",
    "pacific": "亚太 PCS",
    "pcs": "亚太 PCS",
    "taiwan": "亚太 PCS",
    "japan": "日本 LJL",
    "ljl": "日本 LJL",
    "oceania": "大洋洲 OCE",
    "lco": "大洋洲 OCE",
    "international": "国际",
}


#: Rainbow Six portal sections do not map onto LoL league brands
REGION_ALIASES_R6 = {
    "asia": "亚太",
    "asia-pacific": "亚太",
    "apac": "亚太",
    "china": "中国",
    "korea": "韩国",
    "japan": "日本",
    "europe": "欧洲",
    "north america": "北美",
    "south america": "南美",
    "brazil": "巴西",
    "latin america": "拉美",
    "oceania": "大洋洲",
    "australia": "大洋洲",
    "middle east": "中东及非洲",
    "africa": "中东及非洲",
    "international": "国际",
}


def _region_label(raw: str, game: str = "lol") -> str:
    text = re.sub(r"\s+", " ", (raw or "").strip()).lower()
    text = re.sub(r"[^a-z0-9 ]+", "", text).strip()
    if not text:
        return ""
    table = REGION_ALIASES_R6 if game == "r6" else REGION_ALIASES
    if text in table:
        return table[text]
    for key, value in table.items():
        if key and key in text:
            return value
    return raw.strip()


class _PortalParser(HTMLParser):
    """Collect ``team-template-text`` anchors under the latest heading."""

    def __init__(self, wiki: str, game: str = "lol") -> None:
        super().__init__(convert_charrefs=True)
        self.wiki = wiki
        self.game = game
        self.region = ""
        self.regions: dict[str, list[str]] = {}
        self._heading = ""
        self._in_heading = False
        self._heading_tag = ""
        self._anchor_href = ""
        self._anchor_text = ""
        self._in_team = False

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag in ("h2", "h3", "h4", "h5"):
            self._in_heading = True
            self._heading_tag = tag
            self._heading = ""
        if tag == "span" and "team-template-text" in (data.get("class") or ""):
            self._in_team = True
        if tag == "a" and self._in_team:
            href = data.get("href") or ""
            if href.startswith(f"/{self.wiki}/"):
                self._anchor_href = href
                self._anchor_text = ""

    def handle_endtag(self, tag):
        if tag == self._heading_tag and self._in_heading:
            self._in_heading = False
            label = _region_label(self._heading, self.game)
            if label:
                self.region = label
        if tag == "a" and self._anchor_href:
            name = self._anchor_text.strip()
            if name and len(name) <= 48 and "/" not in name:
                bucket = self.regions.setdefault(self.region or "其他", [])
                if name not in bucket:
                    bucket.append(name)
            self._anchor_href = ""
        if tag == "span" and self._in_team:
            self._in_team = False

    def handle_data(self, data):
        if self._in_heading:
            self._heading += data
        elif self._anchor_href:
            self._anchor_text += data


def parse_portal(html: str, game: str) -> dict[str, list[str]]:
    """Return ``{region: [team, ...]}`` parsed from a portal page."""
    wiki = PORTALS.get(game, (game, ""))[0]
    parser = _PortalParser(wiki, game)
    parser.feed(html or "")
    return {region: teams for region, teams in parser.regions.items() if teams}


def _fetch(game: str, force: bool = False) -> str:
    wiki, page = PORTALS[game]
    url = f"https://liquipedia.net/{wiki}/{page}"
    payload, _status = http_cached(
        url,
        ttl=24 * 3600,
        headers={
            "User-Agent": "CommanderTerminal/2.2 (desktop widget; contact: local-user) python-urllib",
            "Accept-Encoding": "gzip",
            "Accept": "text/html",
        },
        timeout=25,
        force=force,
    )
    time.sleep(3)  # be a good citizen: at most one portal hit every few seconds
    return payload.decode("utf-8", "replace") if isinstance(payload, bytes) else str(payload or "")


def load_cache(path: Path | None = None) -> dict[str, Any]:
    source = path or CACHE_FILE
    try:
        return json.loads(source.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"schema": 1, "updated": None, "games": {}}


def save_cache(data: dict[str, Any], path: Path | None = None) -> None:
    source = path or CACHE_FILE
    source.parent.mkdir(parents=True, exist_ok=True)
    source.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def regions_for(game: str) -> dict[str, list[str]]:
    """Cached regions for one game, ``{}`` when nothing was fetched yet."""
    data = load_cache()
    return ((data.get("games") or {}).get(game) or {}).get("regions") or {}


def roster_payload(game: str) -> dict[str, list[dict]]:
    """Roster in the shape :func:`hd2.events.event_targets` expects."""
    teams: list[dict] = []
    for region, names in regions_for(game).items():
        for name in names:
            teams.append({"name": name, "region": region})
    return {"teams": teams, "events": []}


def is_stale(max_age: int = 24 * 3600) -> bool:
    data = load_cache()
    updated = data.get("updated")
    if not updated:
        return True
    try:
        when = datetime.fromisoformat(str(updated).replace("Z", "+00:00"))
    except ValueError:
        return True
    return (datetime.now(timezone.utc) - when).total_seconds() > max_age


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def import_html(game: str, html: str) -> dict[str, list[str]]:
    """Parse a locally saved Liquipedia portal page and cache it.

    This is the zero-network path: the user saves the portal page in their own
    browser (after solving any challenge) and the app only parses the file.
    Raises ``ValueError`` when the page contains no recognisable team list.
    """
    if game not in PORTALS:
        raise ValueError(f"unsupported game: {game}")
    regions = parse_portal(html, game)
    if not regions:
        raise ValueError("no teams found in page")
    data = load_cache()
    data.setdefault("schema", 1)
    data["updated"] = _utc_now()
    data.setdefault("games", {})[game] = {"regions": regions, "source": "local-file-import"}
    save_cache(data)
    LOG.info("Roster imported for %s: %s regions", game, len(regions))
    return regions


def refresh(game: str, force: bool = False) -> dict[str, list[str]]:
    """Fetch one portal, persist the parsed regions, return them.

    Network failures are swallowed: the previous cache stays in place and the
    caller keeps whatever it already had.
    """
    try:
        html = _fetch(game, force=force)
    except Exception as exc:  # noqa: BLE001 - providers may be down
        LOG.info("Roster portal fetch failed for %s: %s", game, exc)
        return regions_for(game)
    regions = parse_portal(html, game)
    if not regions:
        LOG.info("Roster portal for %s returned no teams", game)
        return regions_for(game)
    data = load_cache()
    data.setdefault("schema", 1)
    data["updated"] = _utc_now()
    data.setdefault("games", {})[game] = {"regions": regions, "source": f"https://liquipedia.net/{PORTALS[game][0]}/{PORTALS[game][1]}"}
    save_cache(data)
    LOG.info("Roster updated for %s: %s regions", game, len(regions))
    return regions
