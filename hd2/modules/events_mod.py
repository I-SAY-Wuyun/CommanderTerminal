"""Adapter that turns a game's tournament calendar into a shell module card.

One instance is created per ``games.json`` entry whose ``module`` is ``events``
(``r6`` and ``lol`` today).  The module owns no UI: it refreshes from
:mod:`hd2.events`, keeps the last good result in memory, and exposes

* ``payload()`` - the per-game calendar the events page and widget render;
* ``widget_card()`` - the generic card the module strip shows.

Refreshing is manual or on the scheduler tick; both paths go through
``sync()`` which never raises so a flaky wiki cannot break the app.
"""
from __future__ import annotations

import logging
import threading
from datetime import datetime, timezone

from ..events import Event, fetch_liquipedia, fetch_lolesports, iso, load_builtin, now_utc
from .. import roster as roster_cache
from .base import BaseModule, GameInfo, WidgetCard

LOG = logging.getLogger(__name__)

STATUS_LABELS = {
    "fresh": "ONLINE",
    "cache": "CACHED",
    "stale": "STALE",
    "backoff": "BACKOFF",
    "offline": "OFFLINE",
    "idle": "STANDBY",
    "builtin": "离线赛历",
}


class EventsModule(BaseModule):
    """Tournament countdown for one game."""

    def __init__(self, info: GameInfo, services: dict[str, object] | None = None) -> None:
        super().__init__(info)
        self.services = dict(services or {})
        self._lock = threading.Lock()
        # Ship with the bundled calendar so the first paint never depends on a
        # reachable provider (Liquipedia rate-limits desktop IPs).
        self._events: list[Event] = load_builtin(self.info.id)
        self._status = "builtin" if self._events else "idle"
        self._updated: datetime | None = None
        self._error = ""

    # -- config -----------------------------------------------------------
    @property
    def config(self) -> dict:
        return dict(self.info.extra or {})

    @property
    def source(self) -> str:
        return str(self.config.get("source") or "liquipedia").lower()

    # -- module contract --------------------------------------------------
    def bootstrap(self) -> None:
        # No network on startup: the scheduler and the manual refresh own that.
        return None

    def refresh(self) -> None:
        self.sync(force=True)

    def sync(self, force: bool = False) -> None:
        cfg = self.config
        fallback = load_builtin(self.info.id)
        # One roster request per manual refresh at most; the portal cache is 24h.
        if roster_cache.is_stale(game=self.info.id) or force:
            roster_cache.refresh(self.info.id)
        try:
            injected = getattr(self, "_fetch", None)
            if callable(injected):
                # Test seam: let a fake provider drive the merge logic.
                result = injected(self)
            elif self.source == "lolesports":
                result = fetch_lolesports(game=self.info.id, force=force)
            else:
                years = cfg.get("years") or [now_utc().year, now_utc().year + 1]
                result = fetch_liquipedia(
                    game=self.info.id,
                    wiki=str(cfg.get("wiki") or "rainbowsix"),
                    pinned=cfg.get("pinned") or (),
                    discover=bool(cfg.get("discover", True)),
                    years=[int(year) for year in years],
                    max_pages=int(cfg.get("max_pages") or 8),
                    force=force,
                )
        except Exception as exc:  # noqa: BLE001 - a provider must never break the shell
            LOG.warning("Events refresh failed for %r: %s", self.info.id, exc)
            with self._lock:
                if fallback:
                    self._events = fallback
                    self._status = "builtin"
                else:
                    self._status = "offline"
                self._error = str(exc)
            return
        merged, provider_ok = _merge(result.events, fallback)
        with self._lock:
            if merged:
                self._events = merged
            self._status = result.status if provider_ok or not fallback else "builtin"
            self._updated = result.fetched_at
            self._error = ""

    # -- shell surface ----------------------------------------------------
    def payload(self, at: datetime | None = None) -> dict:
        at = at or now_utc()
        with self._lock:
            events = list(self._events)
            status = self._status
            updated = self._updated
            error = self._error
        return {
            "id": self.info.id,
            "name": self.info.name,
            "cn": self.info.cn,
            "accent": self.info.accent,
            "source": "lolesports" if self.source == "lolesports" else "Liquipedia",
            "status": status,
            "status_label": STATUS_LABELS.get(status, status.upper()),
            "updated_utc": iso(updated) if updated else None,
            "error": error,
            "items": [event.as_dict(at) for event in events[:8]],
            "roster": roster_cache.roster_payload(self.info.id),
        }

    def widget_card(self) -> WidgetCard | None:
        data = self.payload()
        items = data["items"]
        metrics: list[tuple[str, str]] = []
        title = self.info.cn
        subtitle = f"{data['source']} · {data['status_label']}"
        if items:
            first = items[0]
            title = first["title"]
            metrics.append(("START", _short_time(first["starts_in"])))
            if len(items) > 1:
                metrics.append(("NEXT", str(len(items) - 1)))
        return WidgetCard(
            module_id=self.info.id,
            title=title,
            subtitle=subtitle,
            status=data["status_label"],
            metrics=tuple(metrics),
            updated_utc=data["updated_utc"],
        )


def _merge(provided: list[Event], fallback: list[Event]) -> tuple[list[Event], bool]:
    """Provider rows win by title; the bundled rows fill the gaps."""
    merged: list[Event] = []
    seen: set[str] = set()
    for event in provided:
        key = event.title.strip().lower()
        if key in seen:
            continue
        seen.add(key)
        merged.append(event)
    for event in fallback:
        key = event.title.strip().lower()
        if key in seen:
            continue
        seen.add(key)
        merged.append(event)
    merged.sort(key=lambda event: event.start)
    return merged, bool(provided)


def _short_time(seconds: int) -> str:
    seconds = max(0, int(seconds))
    days, rest = divmod(seconds, 86400)
    hours, rest = divmod(rest, 3600)
    if days:
        return f"{days}D {hours:02d}H"
    minutes = rest // 60
    return f"{hours:02d}:{minutes:02d}"
