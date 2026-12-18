"""v3 shell plugin layer: manifest catalogue, settings migration and notes."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from hd2 import config
from hd2 import plugins as plugin_registry


class PluginCatalogTests(unittest.TestCase):
    def test_catalog_lists_the_three_builtin_plugins(self):
        items = plugin_registry.catalog({})
        self.assertEqual([item["id"] for item in items], ["notes", "hd2", "events"])
        for item in items:
            self.assertTrue(item["available"])
            self.assertTrue(item["name"])
            self.assertTrue(item["icon"])
            self.assertTrue(item["summary"])

    def test_only_notes_is_on_by_default(self):
        self.assertEqual(plugin_registry.default_active(), ["notes"])
        self.assertEqual(plugin_registry.normalize({})["active"], [])

    def test_normalize_clamps_order_and_active(self):
        state = plugin_registry.normalize({
            "order": ["events", "ghost", "events", "notes"],
            "active": ["events", "ghost", "events"],
        })
        self.assertEqual(state["order"], ["events", "notes", "hd2"])
        self.assertEqual(state["active"], ["events"])

    def test_catalog_flags_follow_active_list(self):
        state = {"order": ["hd2", "notes"], "active": ["notes"]}
        items = plugin_registry.catalog(state)
        self.assertEqual([item["id"] for item in items], ["hd2", "notes", "events"])
        self.assertEqual({item["id"]: item["active"] for item in items},
                         {"hd2": False, "notes": True, "events": False})


class SettingsMigrationTests(unittest.TestCase):
    def _load(self, stored=None):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "settings.json"
            if stored is not None:
                path.write_text(json.dumps(stored), encoding="utf-8")
            with mock.patch.object(config, "SETTINGS_PATH", path), \
                    mock.patch.object(config, "USER_DIR", Path(tmp)):
                return config.load_settings()

    def test_fresh_install_activates_notes_only(self):
        settings = self._load(None)
        self.assertEqual(settings["plugins"]["active"], ["notes"])
        self.assertEqual(settings["features"], {"notes": True, "events": False})
        self.assertEqual(settings["notes"], [])

    def test_legacy_features_become_active_plugins(self):
        settings = self._load({"features": {"events": True, "notes": False}, "features_version": 2})
        self.assertEqual(settings["plugins"]["active"], ["hd2", "events"])
        self.assertTrue(settings["features"]["events"])
        self.assertFalse(settings["features"]["notes"])

    def test_legacy_notes_flag_is_kept(self):
        settings = self._load({"features": {"events": False, "notes": True}, "features_version": 2})
        self.assertEqual(settings["plugins"]["active"], ["hd2", "notes"])

    def test_stored_plugin_block_wins(self):
        settings = self._load({
            "features": {"events": True, "notes": True},
            "plugins": {"order": ["events", "hd2", "notes"], "active": ["events"]},
        })
        self.assertEqual(settings["plugins"]["active"], ["events"])
        self.assertEqual(settings["features"], {"notes": False, "events": True})

    def test_notes_are_sanitised(self):
        long_text = "x" * 900
        stored = {"notes": [
            {"id": "a", "text": "  买牛奶  ", "at": 10},
            {"id": "b", "text": "   ", "at": 11},
            {"id": "c", "text": long_text, "at": "12"},
            "garbage",
        ]}
        notes = self._load(stored)["notes"]
        self.assertEqual(len(notes), 2)
        self.assertEqual(notes[0]["text"], "买牛奶")
        self.assertEqual(len(notes[1]["text"]), 500)
        self.assertEqual(notes[1]["at"], 12)


if __name__ == "__main__":
    unittest.main()
