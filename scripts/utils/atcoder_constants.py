from __future__ import annotations

import os
from datetime import timedelta, timezone
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = SCRIPT_DIR / ".env"
ATCODER_BASE_URL = "https://atcoder.jp"
KENKOO_URL = "https://kenkoooo.com/atcoder"
JST = timezone(timedelta(hours=9))
ATCODER_REQUEST_INTERVAL = 1.0
KENKOO_REQUEST_INTERVAL = 1.2
REQUEST_TIMEOUT = 60
MAX_RETRIES = 3
ATCODER_PAGE_SIZE = 50


def load_cookie() -> str | None:
    cookie = os.getenv("ATCODER_COOKIE")
    if cookie:
        return cookie

    if not ENV_PATH.is_file():
        return None

    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue

        name, separator, value = line.partition("=")
        if separator and name.strip() == "ATCODER_COOKIE":
            cookie = value.strip().strip('"').strip("'")
            return cookie or None

    return None
