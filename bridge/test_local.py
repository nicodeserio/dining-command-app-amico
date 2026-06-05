"""
Test diretto stampante - Hotel Delfino (v2 - safe ESC/POS)
============================================================

Versione con comandi ESC/POS che NON contengono byte zero (\\x00).
Alcune stampanti hanno problemi con NUL bytes nei parametri.

Uso (Mac/Linux/Windows):
  python3 test_local.py
"""
import socket
import sys
import time
from datetime import datetime

PRINTER_IP = "192.168.1.9"
PRINTER_PORT = 9100
COPIES = 2

# ESC/POS constants
ESC = b"\x1b"
GS = b"\x1d"

# Init — resets the printer to default state
INIT = ESC + b"@"

# Alignment: '0'=left, '1'=center, '2'=right (parameter as ASCII char, NO NUL byte)
ALIGN_LEFT = ESC + b"a" + b"0"
ALIGN_CENTER = ESC + b"a" + b"1"

# Bold: '0'=off, '1'=on (parameter as ASCII char, NO NUL byte)
# (ESC E n where LSB of n decides bold; 0x30 has LSB=0, 0x31 has LSB=1)
BOLD_ON = ESC + b"E" + b"1"
BOLD_OFF = ESC + b"E" + b"0"

# Size — these all contain real bit-mask values
DOUBLE = GS + b"!" + b"\x11"  # double width + double height
TRIPLE = GS + b"!" + b"\x22"  # triple width + triple height
NORMAL = GS + b"!" + b"\x00"  # normal -- requires NUL byte

# Cut: feed paper (n dots) then full cut. NO NUL byte version:
# GS V A n => feed n dots then full cut (A = 0x41)
CUT = GS + b"V" + b"A" + b"\x40"  # feed 64 dots then full cut


def build_test_receipt() -> bytes:
    """Build a clean ESC/POS receipt avoiding NUL bytes where possible."""
    out = bytearray()

    # 1. Reset and center header
    out += INIT
    out += ALIGN_CENTER
    out += BOLD_ON + DOUBLE
    out += b"HOTEL DELFINO\n"
    out += INIT  # reset (resets size/bold/align to defaults)

    out += ALIGN_CENTER + BOLD_ON
    out += b"TEST STAMPA\n"
    out += INIT  # reset

    out += ALIGN_LEFT
    out += b"-" * 32 + b"\n"

    # Room
    out += BOLD_ON + b"CAMERA: " + BOLD_OFF
    out += TRIPLE + b"204" + INIT + ALIGN_LEFT
    out += b"\n"
    out += BOLD_ON + b"Tavolo: " + BOLD_OFF + b"7\n"

    now = datetime.now().strftime("%d/%m/%Y %H:%M:%S").encode()
    out += b"Ora: " + now + b"\n"

    out += b"-" * 32 + b"\n"

    # Sections
    out += BOLD_ON + b"PRIMI\n" + BOLD_OFF
    out += DOUBLE + b"Spaghetti pomodoro x 2\n" + INIT + ALIGN_LEFT
    out += DOUBLE + b"Tagliatelle ragu   x 1\n" + INIT + ALIGN_LEFT
    out += b"\n"

    out += BOLD_ON + b"SECONDI\n" + BOLD_OFF
    out += DOUBLE + b"Cernia bellavista  x 1\n" + INIT + ALIGN_LEFT
    out += b"\n"

    out += ALIGN_CENTER
    out += b"-- FINE TEST --\n"
    out += b"\nSe leggi questo,\nla stampa funziona!\n"

    # Feed paper and cut (with no NUL byte)
    out += CUT
    return bytes(out)


def main():
    print(f"\n{'='*60}")
    print(f"  TEST STAMPANTE Hotel Delfino v2 (safe)")
    print(f"  IP: {PRINTER_IP}:{PRINTER_PORT}  -  Copie: {COPIES}")
    print(f"{'='*60}\n")

    data = build_test_receipt()
    print(f"Lunghezza dati: {len(data)} bytes\n")

    for i in range(COPIES):
        print(f"  -> Invio copia {i+1}/{COPIES}...", end=" ", flush=True)
        try:
            with socket.create_connection((PRINTER_IP, PRINTER_PORT), timeout=8) as s:
                s.settimeout(8)
                s.sendall(data)
            print("OK")
        except Exception as e:
            print(f"\n  X errore: {type(e).__name__}: {e}\n")
            sys.exit(2)
        time.sleep(0.8)  # wait longer between copies so the cut completes

    print(f"\nFatto. Controlla la stampante!\n")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nAnnullato.")
