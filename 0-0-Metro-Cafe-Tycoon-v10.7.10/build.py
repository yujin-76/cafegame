#!/usr/bin/env python3
"""Rebuild js/game.js from ordered feature source files. Run: python build.py"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "js" / "src"
OUTPUT = ROOT / "js" / "game.js"
parts = sorted(SOURCE.glob("*.js"))
realism_source = SOURCE / "09_realism_and_sns.js"
if not realism_source.is_file():
    raise SystemExit("Missing required source file: js/src/09_realism_and_sns.js")
required_sources = ("10_delivery_app.js", "11_cafe_rooms.js")
missing_sources = [name for name in required_sources if not (SOURCE / name).is_file()]
if missing_sources:
    raise SystemExit(f"Missing required source files: {', '.join(missing_sources)}")
if not parts:
    raise SystemExit("No source files found in js/src")
content = "\n\n".join(p.read_text(encoding="utf-8") for p in parts)
OUTPUT.write_text(content, encoding="utf-8")
print(f"Built {OUTPUT.relative_to(ROOT)} from {len(parts)} feature files")
