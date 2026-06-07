"""Hotel Delfino - lista camere master + utility di normalizzazione.

Gli ospiti possono inserire il numero camera in vari formati liberi:
- "101", "203" → camera al piano 1°/2°
- "D5", "D 5", "DEP5", "DEP 5", "DEPENDANCE 5", "DIPENDENZA 5" → "D5"
- "STEN 11", "STEN11", "STENELLA 11" → "STEN 11"
- "V1", "VILLA 1", "VILLE 1" → "V1"

`normalize_room()` riporta l'input al formato canonico presente in `HOTEL_ROOMS`.
Se non viene trovato un match, ritorna None (camera sconosciuta).
"""
from __future__ import annotations

import re
from typing import Optional

# --------------------------------------------------------------------------
# Lista master delle camere/unità dell'Hotel Delfino (in ordine consecutivo)
# Aggiornare qui se vengono aggiunte/rimosse camere.
# --------------------------------------------------------------------------
HOTEL_ROOMS: list[str] = [
    # Piano 1° (saltati 113, 117)
    "101", "102", "103", "104", "105", "106", "107", "108", "109", "110",
    "111", "112", "114", "115", "116", "118", "119", "120", "121", "122", "123",
    # Piano 2° (saltati 213, 217)
    "201", "202", "203", "204", "205", "206", "207", "208", "209", "210",
    "211", "212", "214", "215", "216", "218", "219", "220", "221", "222", "223", "224", "225",
    # Dépendance (saltati D17, D18)
    "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10",
    "D11", "D12", "D13", "D14", "D15", "D16", "D19", "D20",
    # Stenella
    "STEN 10", "STEN 11", "STEN 12", "STEN 20", "STEN 21", "STEN 22",
    # Ville
    "V1", "V2", "V3",
]

# Set per match veloce (in maiuscolo, senza spazi)
_ROOMS_FAST = {r.upper().replace(" ", ""): r for r in HOTEL_ROOMS}


def normalize_room(raw: Optional[str]) -> Optional[str]:
    """Riporta un input libero al formato canonico in HOTEL_ROOMS.

    Restituisce None se la camera non è riconosciuta.
    """
    if not raw:
        return None
    s = str(raw).strip().upper()
    if not s:
        return None

    # 1) Match diretto (case-insensitive, ignoriamo spazi)
    key = s.replace(" ", "")
    if key in _ROOMS_FAST:
        return _ROOMS_FAST[key]

    # 2) Estrai numero (l'ultimo gruppo di cifre nella stringa)
    nums = re.findall(r"\d+", s)
    if not nums:
        return None
    num = nums[-1]  # ultimo numero presente
    num_int = int(num)

    # 3) Identifica il prefisso/tipo
    letters = re.sub(r"\d+", "", s).strip()
    letters_compact = letters.replace(" ", "")

    # Dépendance
    if letters_compact.startswith(("DEPENDANCE", "DIPENDENZA", "DIPENDENZE", "DEP", "D")):
        candidate = f"D{num_int}"
        if candidate in HOTEL_ROOMS:
            return candidate
        return None

    # Stenella
    if letters_compact.startswith(("STENELLA", "STEN", "S")):
        candidate = f"STEN {num_int}"
        if candidate in HOTEL_ROOMS:
            return candidate
        return None

    # Villa/Ville
    if letters_compact.startswith(("VILLA", "VILLE", "V")):
        candidate = f"V{num_int}"
        if candidate in HOTEL_ROOMS:
            return candidate
        return None

    # 4) Solo numero senza lettere (es. "101", "225"): match diretto
    if not letters and num in HOTEL_ROOMS:
        return num

    return None


def compute_rooms_status(ordered_inputs: list[str]) -> dict:
    """Dato l'elenco dei valori `room_number` grezzi degli ordini,
    ritorna un dizionario con ordered/missing/unknown.

    - ordered: lista camere canoniche che hanno effettivamente ordinato
    - missing: lista camere della lista master che NON hanno ordinato
    - unknown: lista (originali) di input non riconosciuti
    """
    ordered_canon: set[str] = set()
    unknown_raw: list[str] = []

    for raw in ordered_inputs:
        canon = normalize_room(raw)
        if canon:
            ordered_canon.add(canon)
        else:
            # Mantieni l'originale (max 20 char) per warning
            if raw:
                unknown_raw.append(str(raw)[:20])

    # Preserva l'ordine della lista master
    ordered_list = [r for r in HOTEL_ROOMS if r in ordered_canon]
    missing_list = [r for r in HOTEL_ROOMS if r not in ordered_canon]

    # Deduplica unknown (preservando ordine)
    seen = set()
    unknown_dedup = []
    for u in unknown_raw:
        if u not in seen:
            seen.add(u)
            unknown_dedup.append(u)

    return {
        "ordered": ordered_list,
        "missing": missing_list,
        "unknown": unknown_dedup,
        "total_rooms": len(HOTEL_ROOMS),
        "ordered_count": len(ordered_list),
        "missing_count": len(missing_list),
        "unknown_count": len(unknown_dedup),
    }
