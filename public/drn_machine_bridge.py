from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime, timezone
from typing import Optional

import requests
import serial
from serial.tools import list_ports

# ---------------------------------------------------------------------------
# Configuration (Set via environment variables or edit directly for local lab)
# ---------------------------------------------------------------------------
SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
LAB_ID = os.getenv("DRN_LAB_ID", "LAB-DEMO-001")
ANALYZER_NAME = os.getenv("DRN_ANALYZER_NAME", "Lab Serial Analyzer")
BAUD_RATE = int(os.getenv("DRN_BAUD_RATE", "9600"))
PREFERRED_PORT = os.getenv("DRN_COM_PORT", "").strip()


def parse_analyzer_payload(raw: str) -> dict[str, str]:
    """Parse ASTM, HL7 OBX, or Key-Value analyzer lines into {CODE: VALUE}."""
    parsed: dict[str, str] = {}
    lines = re.split(r"\r?\n|\x03|\x04", raw)

    for line in lines:
        clean = re.sub(r"[\x00-\x1F\x7F]", "", line).strip()
        if not clean:
            continue

        # 1. ASTM Result Record: R|1|^^^WBC^1|7.4|10^3/uL|...
        if clean.startswith("R|"):
            parts = clean.split("|")
            raw_code = (
                re.sub(r"\^+", " ", parts[2] if len(parts) > 2 else "")
                .strip()
                .split(" ")[0]
            )
            val_match = re.search(
                r"-?\d+(?:\.\d+)?", parts[3] if len(parts) > 3 else ""
            )
            if raw_code and val_match:
                parsed[raw_code.upper()] = val_match.group(0)
                continue

        # 2. HL7 Observation Record: OBX|1|NM|HGB^Hemoglobin||13.8|g/dL|...
        if clean.startswith("OBX|"):
            parts = clean.split("|")
            raw_code = (parts[3] if len(parts) > 3 else "").split("^")[0].strip()
            val_match = re.search(
                r"-?\d+(?:\.\d+)?", parts[5] if len(parts) > 5 else ""
            )
            if raw_code and val_match:
                parsed[raw_code.upper()] = val_match.group(0)
                continue

        # 3. Key-Value / Semi-Auto Output: GLU: 104, SGOT = 32.5
        kv_match = re.match(
            r"^([A-Za-z0-9_%+\-/]{2,15})\s*[:=\t]\s*(-?\d+(?:\.\d+)?)", clean
        )
        if kv_match:
            parsed[kv_match.group(1).upper()] = kv_match.group(2)

    return parsed


def push_to_supabase(readings: dict[str, str], raw_payload: str) -> None:
    """Insert parsed analyzer readings into Supabase public.analyzer_readings."""
    if not SUPABASE_URL or not SUPABASE_ANON_KEY:
        print("[OFFLINE] Parsed readings:", json.dumps(readings))
        return

    url = f"{SUPABASE_URL}/rest/v1/analyzer_readings"
    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }
    payload = {
        "lab_id": LAB_ID,
        "analyzer_name": ANALYZER_NAME,
        "readings": readings,
        "raw_payload": raw_payload[-2000:],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        resp = requests.post(url, headers=headers, json=payload, timeout=8)
        if resp.status_code in (200, 201, 204):
            print(
                f"[SYNCED] Pushed {len(readings)} test values for {LAB_ID}: {readings}"
            )
        else:
            print(
                f"[ERROR] Supabase insert failed ({resp.status_code}): {resp.text}"
            )
    except Exception as exc:
        print(f"[ERROR] Network error pushing readings: {exc}")


def choose_serial_port() -> Optional[str]:
    """Pick preferred COM port or let the user pick from available serial ports."""
    ports = list(list_ports.comports())
    if not ports:
        print("No COM/Serial ports detected. Plug in USB-to-Serial adapter and retry.")
        return None

    if PREFERRED_PORT:
        for p in ports:
            if p.device and p.device.upper() == PREFERRED_PORT.upper():
                return str(p.device)

    print("\nAvailable Serial Ports:")
    for idx, p in enumerate(ports, start=1):
        print(f"  {idx}. {p.device} — {p.description}")

    if len(ports) == 1 and ports[0].device:
        print(f"Auto-selecting {ports[0].device}")
        return str(ports[0].device)

    choice = input("Enter port number to connect: ").strip()
    if choice.isdigit():
        pos = int(choice) - 1
        if 0 <= pos < len(ports) and ports[pos].device:
            return str(ports[pos].device)
    return None


def main() -> None:
    print("=== DRN Digital Lab — Machine COM Bridge ===")
    print(f"Lab ID: {LAB_ID} | Analyzer: {ANALYZER_NAME} | Baud: {BAUD_RATE}")
    if not SUPABASE_URL or not SUPABASE_ANON_KEY:
        print(
            "Note: SUPABASE_URL / SUPABASE_ANON_KEY not set — running in local console mode."
        )

    port_name = choose_serial_port()
    if not port_name:
        return

    buffer = ""
    while True:
        try:
            with serial.Serial(port_name, baudrate=BAUD_RATE, timeout=1) as ser:
                print(
                    f"Connected to {port_name} at {BAUD_RATE} baud. Listening for analyzer output..."
                )
                while True:
                    waiting = ser.in_waiting
                    to_read = waiting if isinstance(waiting, int) and waiting > 0 else 1
                    chunk = ser.read(to_read)
                    if not chunk:
                        continue
                    text = chunk.decode("utf-8", errors="ignore")
                    buffer += text

                    if (
                        "\n" in buffer
                        or "\r" in buffer
                        or "\x04" in buffer
                        or "\x03" in buffer
                    ):
                        parsed = parse_analyzer_payload(buffer)
                        if parsed:
                            push_to_supabase(parsed, buffer)
                            buffer = ""
                        elif len(buffer) > 4096:
                            buffer = buffer[-1024:]
        except serial.SerialException as exc:
            print(f"[SERIAL] {exc}. Reconnecting in 3 seconds...")
            time.sleep(3)
        except KeyboardInterrupt:
            print("\nBridge stopped by user.")
            break


if __name__ == "__main__":
    main()