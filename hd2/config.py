"""Application paths and persisted settings."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

from .util import atomic_write_json, read_json

APP_NAME = "Commander Terminal"
APP_NAME_ZH = "司令终端"
APP_ID = "CommanderTerminal"
LEGACY_APP_ID = "HelldiversTactical"
VERSION = "3.0.0"
# Native window lookups (FindWindowW) and the tray both key off this string,
# so the title must stay unique per running build.
WINDOW_TITLE = "司令终端 // COMMANDER TERMINAL"


def resource_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    return Path(__file__).resolve().parent.parent


def _can_use(path: Path) -> bool:
    try:
        path.mkdir(parents=True, exist_ok=True)
        probe = path / ".write-test"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return True
    except (OSError, PermissionError):
        return False


def _portable_dir() -> Path | None:
    """Return the folder-local data directory when the app ships one.

    A frozen build whose own folder contains ``userdata`` is treated as a
    portable install: settings, cache and the WebView2 profile all stay next
    to the executable instead of being written to %LOCALAPPDATA%.
    """
    if not getattr(sys, "frozen", False):
        return None
    candidate = Path(sys.executable).resolve().parent / "userdata"
    if candidate.is_dir() and _can_use(candidate):
        return candidate
    return None


def _migrate_legacy_data(target: Path, legacy: Path) -> None:
    """Carry user settings across the 1.x -> 司令终端 rename.

    A fresh install has no ``settings.json``; if the previous app left one
    behind, copy it (plus the alert state) so window position, layer and the
    selected module survive the rename. Anything already present wins.
    """
    try:
        if target == legacy or (target / "settings.json").exists():
            return
        source = legacy / "settings.json"
        if not source.is_file():
            return
        target.mkdir(parents=True, exist_ok=True)
        (target / "settings.json").write_bytes(source.read_bytes())
        old_state = legacy / "state" / "alerts.json"
        if old_state.is_file():
            state = target / "state"
            state.mkdir(parents=True, exist_ok=True)
            (state / "alerts.json").write_bytes(old_state.read_bytes())
    except OSError:
        pass


def app_data_dir() -> Path:
    """Pick a writable data directory.

    Priority: HD2_DATA_DIR, the portable ``userdata`` folder beside a frozen
    executable, %LOCALAPPDATA%\\CommanderTerminal, then TEMP.  A few locked-down
    Windows sessions deny writes to %LOCALAPPDATA%, so keep falling back rather
    than failing to start.
    """
    candidates: list[Path] = []
    override = os.environ.get("COMMANDER_DATA_DIR") or os.environ.get("HD2_DATA_DIR")
    if override:
        candidates.append(Path(override))
    portable = _portable_dir()
    if portable is not None:
        candidates.append(portable)
    root = os.environ.get("LOCALAPPDATA") or os.environ.get("APPDATA")
    if root:
        primary = Path(root) / APP_ID
        candidates.append(primary)
        _migrate_legacy_data(primary, Path(root) / LEGACY_APP_ID)
    candidates.append(Path.home() / f".{APP_ID.lower()}")
    candidates.append(resource_dir() / "userdata")
    candidates.append(Path(os.environ.get("TEMP") or os.environ.get("TMP") or ".") / APP_ID)
    if os.environ.get("HD2_DEBUG_DATA"):
        import sys as _sys
        for _p in candidates:
            print(f"datadir: {_p} usable={_can_use(_p)}", file=_sys.stderr)
    for path in candidates:
        if _can_use(path):
            return path
    # Last resort: a directory beside the executable/resource bundle.
    fallback = resource_dir() / "userdata"
    fallback.mkdir(parents=True, exist_ok=True)
    return fallback


RESOURCE_DIR = resource_dir()
WEB_DIR = RESOURCE_DIR / "web"
DATA_DIR = RESOURCE_DIR / "data"
USER_DIR = app_data_dir()
CACHE_DIR = USER_DIR / "cache"
STATE_DIR = USER_DIR / "state"
LOG_DIR = USER_DIR / "logs"
for _directory in (CACHE_DIR, STATE_DIR, LOG_DIR):
    _directory.mkdir(parents=True, exist_ok=True)

SETTINGS_PATH = USER_DIR / "settings.json"
ALERT_STATE_PATH = STATE_DIR / "alerts.json"
SNAPSHOT_CACHE_PATH = CACHE_DIR / "snapshot.json"

# Window layer values, ordered from the desktop upwards.
ZORDER_VALUES = ("bottom", "normal", "top")


def normalize_zorder(value: Any, legacy: dict[str, Any] | None = None) -> str:
    """Coerce a stored window layer, migrating the old boolean if needed."""
    if isinstance(value, str) and value.strip().lower() in ZORDER_VALUES:
        return value.strip().lower()
    if isinstance(legacy, dict) and "always_on_top" in legacy:
        # v1 stored a boolean only: True meant topmost, False meant plain.
        return "top" if bool(legacy.get("always_on_top")) else "normal"
    return "top"

def normalize_widget_rect(value: Any) -> list[int] | None:
    """Validate a stored [width, height, left, top] widget rect.

    Anything malformed, absurdly small or wildly off-screen is dropped, so a
    corrupt settings file just falls back to the default corner instead of
    opening the widget where the user cannot reach it.
    """
    if not isinstance(value, (list, tuple)) or len(value) != 4:
        return None
    try:
        width, height, left, top = (int(round(float(item))) for item in value)
    except (TypeError, ValueError):
        return None
    if not (200 <= width <= 10000 and 120 <= height <= 10000):
        return None
    if not (-20000 <= left <= 20000 and -20000 <= top <= 20000):
        return None
    return [width, height, left, top]


DEFAULT_SETTINGS: dict[str, Any] = {
    "alerts_enabled": True,
    "alert_focus": False,
    "poll_seconds": 60,
    "reduced_motion": False,
    "show_source_detail": True,
    "autostart": False,
    "last_autostart_check": 0,
    # Window layer: "bottom" (pinned to the desktop), "normal", or "top".
    "window_zorder": "top",
    # Legacy boolean mirror of window_zorder == "top"; kept so older
    # settings files (and anything reading the old key) keep working.
    "always_on_top": True,
    "window_opacity": 100,
    # Last small-window rect the user left behind: [width, height, left, top].
    # Restored on the next launch so the widget reopens where it was closed.
    "widget_rect": None,
    # Feature flags for the v2 expansion.  They stay off until the matching
    # feature ships, so the v1 widget behaves exactly as before.
    "features": {"notes": False, "events": True},
    # Bumped when a feature turns on by default; drives the one-time migration
    # below so existing settings files pick up newly shipped modules.
    "features_version": 3,
    # v3 plugin layer: dock order + active plugins.  ``features`` is kept as a
    # derived mirror (notes/events) so older code paths keep working.
    "plugins": {"version": 1, "order": ["notes", "hd2", "events"], "active": ["notes"]},
    # Notes plugin storage (newest first): [{"id": "...", "text": "...", "at": 1700000000}]
    "notes": [],
}


def load_settings() -> dict[str, Any]:
    settings = dict(DEFAULT_SETTINGS)
    stored = read_json(SETTINGS_PATH, {})
    if isinstance(stored, dict):
        settings.update({k: v for k, v in stored.items() if k in DEFAULT_SETTINGS})
    settings["window_zorder"] = normalize_zorder(stored.get("window_zorder"), stored)
    settings["always_on_top"] = settings["window_zorder"] == "top"
    try:
        settings["window_opacity"] = max(35, min(100, int(settings.get("window_opacity", 100))))
    except (TypeError, ValueError):
        settings["window_opacity"] = 100
    settings["widget_rect"] = normalize_widget_rect(settings.get("widget_rect"))
    features = dict(DEFAULT_SETTINGS["features"])
    stored_features = settings.get("features")
    if isinstance(stored_features, dict):
        features.update({key: bool(value) for key, value in stored_features.items() if key in features})
    try:
        features_version = int(stored.get("features_version") or 1)
    except (TypeError, ValueError):
        features_version = 1
    if features_version < 2:
        # v2 of the shell ships the events module; older settings files predate
        # the flag and would otherwise keep the module hidden forever.
        features["events"] = True
    settings["features"] = features
    settings["features_version"] = max(features_version, 3)

    # --- v3 plugin layer ------------------------------------------------
    # Existing installs keep the modules that were enabled through the old
    # feature flags; a brand-new settings file uses the catalog defaults
    # (notes only).  features then mirrors plugins.active.
    from . import plugins as plugin_registry  # lazy: plugins imports this module

    stored_plugins = stored.get("plugins") if isinstance(stored, dict) else None
    if isinstance(stored_plugins, dict):
        plugin_state = plugin_registry.normalize(stored_plugins)
    elif isinstance(stored, dict) and stored:
        legacy_on = ["hd2"]
        if features.get("events"):
            legacy_on.append("events")
        if features.get("notes"):
            legacy_on.append("notes")
        plugin_state = plugin_registry.normalize({}, fallback_active=legacy_on)
    else:
        plugin_state = plugin_registry.normalize({"active": plugin_registry.default_active()})
    settings["plugins"] = plugin_state
    active = set(plugin_state["active"])
    settings["features"] = {"notes": "notes" in active, "events": "events" in active}
    settings["features_version"] = max(features_version, 3)

    notes = settings.get("notes")
    clean_notes: list[dict[str, Any]] = []
    if isinstance(notes, list):
        for item in notes[:80]:
            if isinstance(item, dict) and str(item.get("text") or "").strip():
                clean_notes.append({
                    "id": str(item.get("id") or ""),
                    "text": str(item.get("text") or "").strip()[:500],
                    "at": int(item.get("at") or 0),
                })
    settings["notes"] = clean_notes
    return settings


def save_settings(settings: dict[str, Any]) -> None:
    atomic_write_json(SETTINGS_PATH, settings)


def static_planets() -> dict[str, dict]:
    return read_json(DATA_DIR / "planets.json", {}) or {}


def static_tasks() -> dict[str, dict]:
    return read_json(DATA_DIR / "tasks.json", {"en": {}, "zh": {}}) or {"en": {}, "zh": {}}
