"""v3 shell plugins: manifest discovery, catalogue and order/active helpers.

A plugin is described by ``plugins/<id>/plugin.json``.  The shell itself
stays generic: it renders whatever manifests exist, in the order the user
saved, and only the plugins listed as active appear in the dock.  Built-in
implementations register by id on the frontend; a manifest without an
implementation is still listed in the store but cannot be enabled.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Iterable

from .config import RESOURCE_DIR
from .util import read_json

PLUGIN_DIR = RESOURCE_DIR / "plugins"
# Dock order on a fresh install.  Notes is the one active by default.
DEFAULT_ORDER = ["notes", "hd2", "events"]
# Plugins implemented in this build.  Anything else in the catalog is listed
# as "coming soon" and cannot be toggled on.
IMPLEMENTED = {"notes", "hd2", "events"}
_STORE_FIELDS = ("category", "summary", "default_active")


def manifests() -> dict[str, dict[str, Any]]:
    """Read every ``plugins/*/plugin.json``; a broken manifest is skipped."""
    found: dict[str, dict[str, Any]] = {}
    if not PLUGIN_DIR.is_dir():
        return found
    for path in sorted(PLUGIN_DIR.glob("*/plugin.json")):
        raw = read_json(path, None)
        if not isinstance(raw, dict):
            continue
        pid = str(raw.get("id") or "").strip()
        name = str(raw.get("name") or "").strip()
        if not pid or not name or pid in found:
            continue
        store = raw.get("store") if isinstance(raw.get("store"), dict) else {}
        found[pid] = {
            "id": pid,
            "name": name,
            "en": str(raw.get("en") or ""),
            "short": str(raw.get("short") or name),
            "version": str(raw.get("version") or "0.0.0"),
            "type": str(raw.get("type") or "native"),
            "theme": str(raw.get("theme") or "paper"),
            "icon": str(raw.get("icon") or pid),
            "available": pid in IMPLEMENTED,
            "category": str(store.get("category") or ""),
            "summary": str(store.get("summary") or ""),
            "default_active": bool(store.get("default_active")),
        }
    return found


def default_order() -> list[str]:
    known = manifests()
    known_ids = [pid for pid in DEFAULT_ORDER if pid in known]
    known_ids += [pid for pid in known if pid not in known_ids]
    return known_ids


def default_active() -> list[str]:
    """Fresh-install defaults: whichever manifests ask to be on by default."""
    found = manifests()
    return [pid for pid, meta in found.items() if meta.get("default_active")]


def normalize(raw: Any, *, fallback_active: Iterable[str] | None = None) -> dict[str, Any]:
    """Clamp a stored ``{"active": [...], "order": [...]}`` block to the catalog."""
    found = manifests()
    raw = raw if isinstance(raw, dict) else {}
    order_raw = raw.get("order") if isinstance(raw.get("order"), list) else []
    order: list[str] = []
    for pid in order_raw:
        pid = str(pid)
        if pid in found and pid not in order:
            order.append(pid)
    for pid in default_order():
        if pid not in order:
            order.append(pid)
    active_raw = raw.get("active") if isinstance(raw.get("active"), list) else (fallback_active or [])
    active: list[str] = []
    for pid in active_raw:
        pid = str(pid)
        if pid in found and found[pid]["available"] and pid not in active:
            active.append(pid)
    return {"version": 1, "order": order, "active": active}


def catalog(settings_plugins: dict[str, Any]) -> list[dict[str, Any]]:
    """Plugin records in saved dock order, with the active flag baked in."""
    found = manifests()
    state = normalize(settings_plugins)
    active = set(state["active"])
    return [dict(found[pid], active=pid in active) for pid in state["order"] if pid in found]


def icon_list(settings_plugins: dict[str, Any]) -> list[dict[str, Any]]:
    """Just what the docks need (id, name, short, icon, theme, active)."""
    return [
        {key: item[key] for key in ("id", "name", "short", "icon", "theme", "active")}
        for item in catalog(settings_plugins)
    ]
