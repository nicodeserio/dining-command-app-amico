# Hotel Delfino - Menu & Comande (PRD)

## Problema
La caposala dell'Hotel Delfino (Isola d'Elba) raccoglie a mano le comande dei pasti dagli ospiti ai tavoli. Si vuole digitalizzare il processo: ospiti scannerizzano un QR code, scelgono i piatti del menu del giorno (multilingua IT/EN/DE), inseriscono tavolo+camera. La comanda viene salvata e generata come PDF A6 stampabile dalla caposala.

## Utenti
1. **Ospite** (anonimo) — scansiona QR, sceglie i piatti, inoltra la comanda.
2. **Caposala/Admin** — visualizza comande, scarica/invia PDF A6 alla stampante, edita i menu settimanali, configura il sistema.

## Funzionalità MVP (consegnate)
- **Menu pubblico**: schermata ospite con menu del giorno (giorno settimana corrente), 5 categorie (antipasto, primi, secondi, contorni, dolce/frutta), allergeni per piatto, switcher lingua IT/EN/DE, legenda allergeni multilingua, nota cibo congelato.
- **Form ordine**: selezione multipla per categoria, campi tavolo+camera+note, validazione, invio.
- **Conferma**: pagina di successo con ID ordine, tavolo, camera.
- **Login admin**: JWT email/password con account seedato `admin@hotel.com` / `admin123`.
- **Lista comande**: filtro per data e numero tavolo, badge stato (nuova/inviata).
- **Dettaglio comanda**: anteprima docket A6 a schermo, scarica/stampa PDF A6 (reportlab), condivisione nativa, invio email a stampante via Resend.
- **Editor menu**: tabs per i 7 giorni, edit nome (IT/EN/DE) e allergeni per ogni piatto, aggiungi/rimuovi piatti.
- **QR code**: PNG generato dal backend che punta al guest URL configurabile, da stampare ed esporre.
- **Impostazioni**: nome hotel, email stampante, URL guest app (per QR).

## Stack
- Backend: FastAPI + MongoDB (motor), JWT (python-jose), bcrypt (passlib), reportlab (PDF A6), qrcode (QR PNG), Resend (email).
- Frontend: Expo SDK 54, expo-router, React Native, expo-image, expo-print, expo-sharing, expo-file-system.

## Configurazione richiesta
- `RESEND_API_KEY` (opzionale, solo per invio email) — l'utente potrà aggiungerla in seguito.
- Email stampante configurabile dal pannello Impostazioni.

## Endpoints chiave
- `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/menus/today`, `GET /api/menus/{day}`, `PUT /api/admin/menus/{day}`
- `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`, `GET /api/orders/{id}/pdf?token=…`, `POST /api/orders/{id}/email`
- `GET /api/admin/settings`, `PUT /api/admin/settings`
- `GET /api/qr.png?url=…`

## Seeding iniziale
- Admin (`admin@hotel.com` / `admin123`)
- 7 menu giornalieri (4 forniti dall'utente + 3 placeholder per mer/gio/ven)
- Settings di default (Hotel Delfino - Isola d'Elba)
