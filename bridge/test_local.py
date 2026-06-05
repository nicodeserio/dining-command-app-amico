"""
Test diretto stampante - Hotel Delfino
=======================================

Esegui questo script UNA SOLA VOLTA dal PC del ristorante per verificare
che la stampante connessa all'RCH Print! (192.168.1.9:9100) stampi
correttamente i comandi ESC/POS standard.

Uso (Windows):
  1. Apri il Prompt dei comandi (CMD) o PowerShell
  2. Vai nella cartella bridge: cd C:\\percorso\\al\\bridge
  3. Esegui: python test_local.py
  4. Guarda se la stampante stampa "TEST HOTEL DELFINO"

Se NON stampa nulla:
  - Stampante spenta? Cavo seriale collegato all'RCH Print!?
  - L'IP della stampante è davvero 192.168.1.9? (cambia sotto se diverso)

Se stampa CARATTERI STRANI:
  - La stampante NON capisce ESC/POS (probabilmente è fiscale).
  - Avvisa il developer per adattare il protocollo.
"""
import socket
import sys
import time
from datetime import datetime

# Configurazione (modifica qui se necessario)
PRINTER_IP = "192.168.1.9"
PRINTER_PORT = 9100
COPIES = 2  # quante copie stampare

# Comandi ESC/POS
ESC = b"\x1b"
GS = b"\x1d"
INIT = ESC + b"@"
ALIGN_CENTER = ESC + b"a\x01"
ALIGN_LEFT = ESC + b"a\x00"
BOLD_ON = ESC + b"E\x01"
BOLD_OFF = ESC + b"E\x00"
WIDE_ON = GS + b"!\x11"
WIDE_OFF = GS + b"!\x00"
TRIPLE_ON = GS + b"!\x22"
TRIPLE_OFF = GS + b"!\x00"
CUT = GS + b"V\x00"


def build_test_receipt() -> bytes:
    out = bytearray()
    out += INIT
    out += ALIGN_CENTER + BOLD_ON + WIDE_ON
    out += b"HOTEL DELFINO\n"
    out += WIDE_OFF + BOLD_OFF
    out += b"-- TEST STAMPA --\n"
    out += ALIGN_LEFT + b"-" * 32 + b"\n"
    out += BOLD_ON + b"CAMERA: " + BOLD_OFF + TRIPLE_ON + b"204" + TRIPLE_OFF + b"\n"
    out += BOLD_ON + b"Tavolo: " + BOLD_OFF + b"7\n"
    now = datetime.now().strftime("%d/%m/%Y %H:%M:%S").encode()
    out += b"Ora: " + now + b"\n"
    out += b"-" * 32 + b"\n"
    out += BOLD_ON + b"PRIMI\n" + BOLD_OFF
    out += WIDE_ON + b"Spaghetti pomodoro x 2\n" + WIDE_OFF
    out += WIDE_ON + b"Tagliatelle ragu   x 1\n" + WIDE_OFF
    out += b"\n"
    out += BOLD_ON + b"SECONDI\n" + BOLD_OFF
    out += WIDE_ON + b"Cernia in bellavi x 1\n" + WIDE_OFF
    out += b"\n"
    out += ALIGN_CENTER + b"-- FINE TEST --\n"
    out += b"\nSe leggi questo\nla stampa funziona!\n\n\n"
    out += CUT
    return bytes(out)


def main():
    print(f"\n{'='*60}")
    print(f"  TEST STAMPANTE Hotel Delfino")
    print(f"  IP: {PRINTER_IP}:{PRINTER_PORT}  -  Copie: {COPIES}")
    print(f"{'='*60}\n")

    data = build_test_receipt()
    print(f"Lunghezza dati: {len(data)} bytes\n")

    for i in range(COPIES):
        print(f"→ Invio copia {i+1}/{COPIES}...", end=" ", flush=True)
        try:
            with socket.create_connection((PRINTER_IP, PRINTER_PORT), timeout=8) as s:
                s.settimeout(8)
                s.sendall(data)
            print("OK")
        except socket.timeout:
            print("\n  ❌ TIMEOUT: la stampante non risponde entro 8 secondi.")
            print(f"     Verifica che {PRINTER_IP} sia raggiungibile dal PC.")
            print(f"     Apri CMD e digita:  ping {PRINTER_IP}")
            sys.exit(2)
        except ConnectionRefusedError:
            print("\n  ❌ CONNESSIONE RIFIUTATA: la porta 9100 non risponde.")
            print(f"     L'RCH Print! è acceso? Verifica con un browser:")
            print(f"     http://{PRINTER_IP}")
            sys.exit(2)
        except Exception as e:
            print(f"\n  ❌ ERRORE: {type(e).__name__}: {e}")
            sys.exit(2)

        if i < COPIES - 1:
            time.sleep(0.4)  # piccolo respiro tra le copie

    print(f"\n✅ Dati inviati. Controlla la stampante!\n")
    print("Se la stampante:")
    print("  • Stampa il testo leggibile          → tutto OK, integrazione pronta")
    print("  • Non stampa nulla                  → controlla cavo seriale RCH ↔ stampante")
    print("  • Stampa caratteri strani           → non è ESC/POS, scrivimi")
    print("  • Si accende un LED ma non stampa   → problema baudrate (di solito 9600 o 115200)")


if __name__ == "__main__":
    try:
        main()
        if sys.platform.startswith("win"):
            input("\nPremi INVIO per chiudere...")
    except KeyboardInterrupt:
        print("\nAnnullato dall'utente.")
