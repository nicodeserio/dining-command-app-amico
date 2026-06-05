# Hotel Delfino - Print Bridge

Piccolo programma che gira sul PC del ristorante e stampa automaticamente le comande sulla stampante di rete (Xprinter POS-80 / Epson TM-U220 / qualsiasi stampante ESC/POS in LAN).

## 1. Prerequisiti

- Windows 10 o 11
- Python 3.10+ ([scarica qui](https://www.python.org/downloads/) - in installazione metti la spunta su **"Add Python to PATH"**)
- Stampante collegata via cavo Ethernet, IP statico raggiungibile dal PC (es. `192.168.1.9`)

## 2. Installazione (5 minuti)

1. Copia tutta la cartella `bridge` sul desktop o in `C:\HotelDelfino\`
2. Apri il pannello Admin → **Stampante** dal telefono / browser
3. Copia il **Token bridge** (quello mascherato con i pallini → clicca occhio e poi copia)
4. Apri `bridge.ini` con Blocco Note
5. Sostituisci:
   - `api_base` → l'URL pubblico della tua app Emergent (es. `https://hotel-delfino.emergent.host/api`)
   - `token` → il token copiato
6. Salva il file
7. Doppio click su **`bridge.bat`**

Vedrai una finestra nera con:
```
[10:42:01] Hotel Delfino - Print Bridge
[10:42:01] API: https://hotel-delfino.emergent.host/api
[10:42:01] Polling ogni 3s
```

La finestra deve restare aperta (puoi minimizzarla).

## 3. Avvio automatico all'accensione

Doppio click (come Amministratore) su **`install-autostart-windows.bat`**.
Dopo questo, ogni volta che il PC si accende, il bridge parte da solo.

Per disabilitarlo: cancella il collegamento da `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\HotelDelfinoBridge.lnk`

## 4. Verifica funzionamento

1. Apri **Admin → Stampante** dal telefono
2. Tocca **"🖨 Stampa di test"**
3. Sulla stampante deve uscire uno scontrino con scritto `TEST STAMPA` e l'ora corrente

Se non esce nulla, controlla nella finestra del bridge il messaggio di errore.

## 5. Problemi comuni

| Sintomo | Soluzione |
|---|---|
| `Errore polling: HTTP 401` | Token sbagliato nel `bridge.ini` |
| `Errore polling: ConnectionError` | PC senza internet o URL `api_base` sbagliato |
| `errore stampa: timed out` | Stampante spenta / IP sbagliato / non sulla stessa rete |
| `errore stampa: refused` | Porta TCP errata (deve essere 9100 di solito) |
| Stampa caratteri strani | Cambia codifica della stampante (vedi manuale Xprinter, di solito "PC858/Multilingual") |

## 6. Modificare la stampante

Non serve toccare il bridge: vai su **Admin → Stampante** e cambia IP/Porta/Copie. Il bridge prende le nuove impostazioni al prossimo polling (entro 3 secondi).
