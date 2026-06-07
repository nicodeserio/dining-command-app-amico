"""
Hotel Delfino - Print Bridge
=============================

Si avvia sul PC del ristorante (Windows / Mac / Linux).
Ogni 3 secondi controlla il cloud per nuove comande e le stampa sulla
stampante ESC/POS in rete locale (es. Xprinter POS-80 a 192.168.1.9).

Uso (Windows):
  - Avvia con un doppio click su `bridge.bat`
  - Oppure: python bridge.py

Configurazione: edita il file `bridge.ini` (creato la prima volta).
"""
from __future__ import annotations

import configparser
import os
import socket
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path

import urllib.request
import urllib.parse
import json

CONFIG_PATH = Path(__file__).resolve().parent / "bridge.ini"

DEFAULT_CONFIG = """[bridge]
# URL pubblico dell'app Emergent (dopo il deploy lo trovi nella schermata di Emergent)
api_base = https://CAMBIA-CON-URL-EMERGENT/api

# Token bridge (copialo dal pannello Admin → Stampante → Token bridge)
token = INSERISCI_TOKEN_QUI

# Intervallo di polling in secondi (consigliato 3)
poll_interval = 3
"""


def now_ts() -> str:
    return datetime.now().strftime("%H:%M:%S")


def log(msg: str) -> None:
    print(f"[{now_ts()}] {msg}", flush=True)


# ----------------------- ESC/POS rendering ----------------------- #

ESC = b"\x1b"
GS = b"\x1d"

INIT = ESC + b"@"  # initialize
# Use ASCII '0'/'1' as parameters instead of \x00/\x01 to avoid NUL-byte issues
# on some printers / interfaces (RCH Print! among others).
ALIGN_LEFT = ESC + b"a" + b"0"
ALIGN_CENTER = ESC + b"a" + b"1"
ALIGN_RIGHT = ESC + b"a" + b"2"
BOLD_ON = ESC + b"E" + b"1"
BOLD_OFF = ESC + b"E" + b"0"
DOUBLE_ON = GS + b"!" + b"\x11"  # double width + double height
DOUBLE_OFF = INIT  # reset to defaults instead of GS!\x00 (avoid NUL)
TRIPLE_ON = GS + b"!" + b"\x22"  # 3x width + 3x height for room number
TRIPLE_OFF = INIT  # reset to defaults (avoid NUL parameter)
WIDE_ON = GS + b"!" + b"\x10"
WIDE_OFF = INIT
# Cut: GS V A n => feed n dots then full cut (no NUL byte)
CUT = GS + b"V" + b"A" + b"\x40"  # feed 64 dots, then full cut
PARTIAL_CUT = GS + b"V" + b"B" + b"\x40"
FEED = lambda n: ESC + b"d" + bytes([max(1, min(255, n))])  # feed n lines (>=1 to avoid NUL)
LINE = b"\n"


def _txt(s: str) -> bytes:
    """Encode text for ESC/POS (CP437/Latin1 fallback)."""
    if s is None:
        return b""
    # Try cp858 (good for €/accented Italian), then fallback
    for enc in ("cp858", "cp1252", "latin-1"):
        try:
            return s.encode(enc, errors="replace")
        except Exception:
            continue
    return s.encode("ascii", errors="replace")


def render_order(p: dict) -> bytes:
    """Render an 'order' payload to ESC/POS bytes for an 80mm receipt printer."""
    out = bytearray()
    out += INIT

    # Header
    out += ALIGN_CENTER + BOLD_ON + WIDE_ON
    out += _txt(p.get("hotel_name", "")) + LINE
    out += WIDE_OFF + BOLD_OFF
    out += _txt("COMANDA") + LINE
    out += ALIGN_LEFT + _txt("-" * 32) + LINE

    # Room number BIG
    out += ALIGN_LEFT + BOLD_ON
    out += _txt("CAMERA: ") + BOLD_OFF + TRIPLE_ON
    out += _txt(p.get("room") or "—") + TRIPLE_OFF + LINE

    # Table + date
    table = p.get("table") or "—"
    out += BOLD_ON + _txt(f"Tavolo: ") + BOLD_OFF + _txt(table) + LINE
    created = p.get("created_at") or ""
    if created:
        try:
            dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
            # show local hour:minute
            out += _txt(f"Ora: {dt.strftime('%H:%M')}") + LINE
        except Exception:
            out += _txt(f"Ora: {created[:16]}") + LINE
    menu_title = p.get("menu_title") or ""
    if menu_title:
        out += _txt(menu_title[:40]) + LINE
    out += _txt("-" * 32) + LINE

    # Sections
    # On an 80mm printer with DOUBLE_ON (2x width) we fit ~24 columns.
    # Right-align the qty so it sits flush at the right edge of the paper.
    TOTAL = 24
    for sec in p.get("sections", []):
        out += BOLD_ON + _txt(sec.get("label", "")) + BOLD_OFF + LINE
        for row in sec.get("rows", []):
            full_name = row.get("name") or ""
            qty = int(row.get("qty", 1) or 1)
            side = row.get("side")
            if side == "INS":
                qty_str = f"+INS x{qty}"
            elif side == "CONT":
                qty_str = f"+CON x{qty}"
            else:
                qty_str = f"x{qty}"
            # Leave at least 1 space between name and qty
            name_max = max(1, TOTAL - len(qty_str) - 1)
            name = full_name[:name_max]
            pad = max(1, TOTAL - len(name) - len(qty_str))
            line = name + (" " * pad) + qty_str
            out += DOUBLE_ON + _txt(line) + DOUBLE_OFF + LINE
        out += LINE

    # Notes
    notes = (p.get("notes") or "").strip()
    if notes:
        out += BOLD_ON + _txt("NOTE") + BOLD_OFF + LINE
        out += _txt(notes[:120]) + LINE + LINE

    out += _txt("-" * 32) + LINE
    out += ALIGN_CENTER + _txt("Buon servizio!") + LINE

    # Feed + cut
    out += FEED(4)
    out += CUT
    return bytes(out)


def render_summary(p: dict) -> bytes:
    out = bytearray()
    out += INIT
    out += ALIGN_CENTER + BOLD_ON + WIDE_ON
    out += _txt(p.get("hotel_name", "")) + LINE
    out += WIDE_OFF + BOLD_OFF
    out += _txt("RIEPILOGO GIORNATA") + LINE
    date = p.get("date") or ""
    if date:
        try:
            dt = datetime.fromisoformat(date)
            out += _txt(dt.strftime("%d/%m/%Y")) + LINE
        except Exception:
            out += _txt(date) + LINE
    out += ALIGN_LEFT + _txt("-" * 32) + LINE
    out += BOLD_ON + _txt(f"Ordini totali: {p.get('total_orders', 0)}") + BOLD_OFF + LINE
    out += BOLD_ON + _txt(f"Pietanze totali: {p.get('total_dishes', 0)}") + BOLD_OFF + LINE
    out += _txt("-" * 32) + LINE

    for sec in p.get("sections", []):
        out += BOLD_ON + _txt(sec.get("label", "")) + BOLD_OFF + LINE
        for row in sec.get("rows", []):
            full_name = row.get("name") or ""
            qty = int(row.get("qty", 1) or 1)
            qty_str = f"x{qty}"
            TOTAL_S = 24
            name_max = max(1, TOTAL_S - len(qty_str) - 1)
            name = full_name[:name_max]
            pad = max(1, TOTAL_S - len(name) - len(qty_str))
            out += DOUBLE_ON + _txt(name + (" " * pad) + qty_str) + DOUBLE_OFF + LINE
        out += LINE

    out += FEED(4) + CUT
    return bytes(out)


def render_test(p: dict) -> bytes:
    out = bytearray()
    out += INIT
    out += ALIGN_CENTER + BOLD_ON + WIDE_ON
    out += _txt(p.get("hotel_name", "Hotel")) + LINE
    out += WIDE_OFF + BOLD_OFF
    out += _txt("TEST STAMPA") + LINE
    out += _txt("-" * 32) + LINE
    out += ALIGN_LEFT
    out += _txt(p.get("message", "")) + LINE + LINE
    out += _txt(f"Data: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}") + LINE
    out += FEED(4) + CUT
    return bytes(out)


def render_payload(payload: dict) -> bytes:
    kind = payload.get("kind")
    if kind == "order":
        return render_order(payload)
    if kind == "summary":
        return render_summary(payload)
    if kind == "test":
        return render_test(payload)
    # Fallback: blank receipt
    return INIT + ALIGN_CENTER + _txt("(payload sconosciuto)") + LINE + FEED(4) + CUT


# ----------------------- Network printer ----------------------- #

def send_to_printer(ip: str, port: int, data: bytes, copies: int = 1, timeout: int = 8) -> None:
    """Send raw ESC/POS bytes to a network printer (port 9100). Repeats for `copies`."""
    if not ip:
        raise RuntimeError("IP stampante non configurato")
    for c in range(max(1, copies)):
        with socket.create_connection((ip, port), timeout=timeout) as s:
            s.settimeout(timeout)
            s.sendall(data)
        # Small pause between copies so the printer can finish the previous job
        time.sleep(0.3)


# ----------------------- HTTP polling ----------------------- #

def http_get_json(url: str, timeout: int = 10) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "delfino-bridge/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def http_post_json(url: str, payload: dict, timeout: int = 10) -> dict:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json", "User-Agent": "delfino-bridge/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


# ----------------------- Config ----------------------- #

def load_config() -> configparser.ConfigParser:
    if not CONFIG_PATH.exists():
        CONFIG_PATH.write_text(DEFAULT_CONFIG, encoding="utf-8")
        log(f"Creato file di configurazione di esempio: {CONFIG_PATH}")
        log("Modifica i valori 'api_base' e 'token' poi riavvia.")
        sys.exit(0)
    cfg = configparser.ConfigParser()
    cfg.read(CONFIG_PATH, encoding="utf-8")
    return cfg


# ----------------------- Main loop ----------------------- #

def main() -> None:
    cfg = load_config()
    api_base = cfg["bridge"]["api_base"].strip().rstrip("/")
    token = cfg["bridge"]["token"].strip()
    poll = max(1, int(cfg["bridge"].get("poll_interval", "3")))

    if "CAMBIA-CON-URL-EMERGENT" in api_base or "INSERISCI_TOKEN" in token:
        log("ERRORE: configura api_base e token in bridge.ini, poi riavvia.")
        sys.exit(1)

    log("=" * 60)
    log("Hotel Delfino - Print Bridge")
    log(f"API: {api_base}")
    log(f"Polling ogni {poll}s")
    log("=" * 60)

    consecutive_errors = 0
    while True:
        try:
            url = f"{api_base}/print/next?token={urllib.parse.quote(token)}"
            resp = http_get_json(url, timeout=15)
            consecutive_errors = 0

            printer_ip = resp.get("printer_ip") or ""
            printer_port = int(resp.get("printer_port") or 9100)
            job = resp.get("job")
            if not job:
                # Quiet idle log every ~30s
                time.sleep(poll)
                continue

            job_id = job.get("id")
            payload = job.get("payload") or {}
            copies = int(job.get("copies") or 1)
            kind = payload.get("kind", "?")
            log(f"→ ricevuto job {job_id[:8]}… ({kind}, x{copies})")

            try:
                data = render_payload(payload)
                send_to_printer(printer_ip, printer_port, data, copies=copies)
                http_post_json(
                    f"{api_base}/print/{job_id}/ack?token={urllib.parse.quote(token)}",
                    {"success": True},
                )
                log(f"✓ stampato {job_id[:8]} ({kind}) su {printer_ip}:{printer_port}")
            except Exception as e:
                err = f"{type(e).__name__}: {e}"
                log(f"✗ errore stampa: {err}")
                try:
                    http_post_json(
                        f"{api_base}/print/{job_id[:8] and job_id}/ack?token={urllib.parse.quote(token)}",
                        {"success": False, "error": err},
                    )
                except Exception:
                    pass

        except Exception as e:
            consecutive_errors += 1
            log(f"Errore polling: {e}")
            # Back off but not too much
            sleep_for = min(30, poll * (2 ** min(5, consecutive_errors)))
            time.sleep(sleep_for)
            continue

        time.sleep(poll)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        log("Bridge arrestato dall'utente.")
    except Exception as e:
        log("Errore fatale:")
        traceback.print_exc()
        # On Windows double-click: keep the window open so the user can read
        if os.name == "nt":
            input("\nPremi INVIO per chiudere…")
