"""Widget position persistence: settings validation and round-trip."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from hd2 import config


VALID = [380, 160, 1524, 856]


class NormalizeWidgetRectTest(unittest.TestCase):
    def test_accepts_list_and_tuple(self):
        self.assertEqual(config.normalize_widget_rect(VALID), VALID)
        self.assertEqual(config.normalize_widget_rect(tuple(VALID)), VALID)

    def test_rounds_floats_and_numeric_strings(self):
        self.assertEqual(
            config.normalize_widget_rect(["380.4", 160.6, "1e3", -0.2]),
            [380, 161, 1000, 0],
        )

    def test_rejects_malformed(self):
        for value in (None, "380,160,0,0", [380, 160], [1, 2, 3, 4, 5], {"w": 1}):
            self.assertIsNone(config.normalize_widget_rect(value), value)

    def test_rejects_absurd_sizes_and_offsets(self):
        self.assertIsNone(config.normalize_widget_rect([10, 10, 0, 0]))
        self.assertIsNone(config.normalize_widget_rect([380, 160, 99999, 0]))
        self.assertIsNone(config.normalize_widget_rect([380, 160, 0, -99999]))

    def test_rejects_non_numeric(self):
        self.assertIsNone(config.normalize_widget_rect(["a", 160, 0, 0]))
        self.assertIsNone(config.normalize_widget_rect([None, 160, 0, 0]))


class WidgetRectSettingsTest(unittest.TestCase):
    def settings_path(self, tmp, payload=None):
        path = Path(tmp) / "settings.json"
        if payload is not None:
            path.write_text(json.dumps(payload), encoding="utf-8")
        return path

    def test_default_is_none(self):
        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(config, "SETTINGS_PATH", self.settings_path(tmp)):
                self.assertIsNone(config.load_settings()["widget_rect"])

    def test_loads_valid_rect(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.settings_path(tmp, {"widget_rect": VALID})
            with mock.patch.object(config, "SETTINGS_PATH", path):
                self.assertEqual(config.load_settings()["widget_rect"], VALID)

    def test_drops_invalid_rect(self):
        for bad in ([1, 2], ["x", 2, 3, 4], [99999, 160, 0, 0]):
            with tempfile.TemporaryDirectory() as tmp:
                path = self.settings_path(tmp, {"widget_rect": bad})
                with mock.patch.object(config, "SETTINGS_PATH", path):
                    self.assertIsNone(config.load_settings()["widget_rect"])

    def test_save_then_load_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.settings_path(tmp)
            with mock.patch.object(config, "SETTINGS_PATH", path):
                settings = config.load_settings()
                settings["widget_rect"] = [420, 180, 700, 350]
                config.save_settings(settings)
                self.assertEqual(
                    config.load_settings()["widget_rect"], [420, 180, 700, 350]
                )


if __name__ == "__main__":
    unittest.main()