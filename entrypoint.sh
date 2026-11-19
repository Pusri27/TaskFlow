#!/usr/bin/env bash
set -euo pipefail

CONFIG_PATH="${CONFIG_PATH:-/app/config/config.json}"

python3 - "$CONFIG_PATH" << 'PYEOF'
import json, os, sys
from urllib.parse import urlparse, parse_qs

config_path = sys.argv[1]
with open(config_path, "r", encoding="utf-8") as f:
    cfg = json.load(f)

# 1. Dynamic PORT (Vercel Container Functions default to 80; overridden by PORT env var)
port = int(os.environ.get("PORT", cfg["listeners"][0].get("port", 80)))
cfg["listeners"][0]["address"] = "0.0.0.0"
cfg["listeners"][0]["port"] = port

# 2. Dynamic PostgreSQL credentials from DATABASE_URL or DB_* env vars
db_cfg = cfg["db_clients"][0]
db_url = os.environ.get("DATABASE_URL", "").strip()
if db_url:
    parsed = urlparse(db_url)
    if parsed.hostname:
        db_cfg["host"] = parsed.hostname
    if parsed.port:
        db_cfg["port"] = parsed.port
    if parsed.path and parsed.path.lstrip("/"):
        db_cfg["dbname"] = parsed.path.lstrip("/")
    if parsed.username:
        db_cfg["user"] = parsed.username
    if parsed.password is not None:
        db_cfg["passwd"] = parsed.password
    qs = parse_qs(parsed.query)
    if "sslmode" in qs and qs["sslmode"]:
        db_cfg["sslmode"] = qs["sslmode"][0]

# Explicit DB_* variables take precedence if provided
if os.environ.get("DB_HOST"):
    db_cfg["host"] = os.environ["DB_HOST"]
if os.environ.get("DB_PORT"):
    db_cfg["port"] = int(os.environ["DB_PORT"])
if os.environ.get("DB_NAME"):
    db_cfg["dbname"] = os.environ["DB_NAME"]
if os.environ.get("DB_USER"):
    db_cfg["user"] = os.environ["DB_USER"]
if os.environ.get("DB_PASS"):
    db_cfg["passwd"] = os.environ["DB_PASS"]
if os.environ.get("DB_SSLMODE"):
    db_cfg["sslmode"] = os.environ["DB_SSLMODE"]

with open(config_path, "w", encoding="utf-8") as f:
    json.dump(cfg, f, indent=2)

print(f"[entrypoint] Configured TaskFlow on 0.0.0.0:{port} (DB host: {db_cfg.get('host', 'unset')})")
PYEOF

if [ "${SKIP_EXEC:-0}" = "1" ]; then
    exit 0
fi

exec /app/taskflow
