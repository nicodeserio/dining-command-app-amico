"""Hotel Delfino - menu & order management backend."""
from datetime import datetime, timedelta, timezone
from io import BytesIO
from pathlib import Path
from typing import List, Optional, Literal
import base64
import logging
import os
import uuid

import qrcode
import resend
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, status
from fastapi.responses import FileResponse, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from reportlab.lib.pagesizes import A6
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdf_canvas
from starlette.middleware.cors import CORSMiddleware

from rooms import HOTEL_ROOMS, compute_rooms_status, normalize_room
from seed_data import ALLERGEN_LEGEND, FROZEN_NOTE, WEEK_MENUS
from seed_kids import KIDS_MENU

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger("hotel_delfino")
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

# Config
# Tutti i valori sensibili sono letti dalle variabili d'ambiente.
# In produzione (Emergent → Manage deployments → Secrets) imposta:
#   - MONGO_URL          (obbligatoria, già protetta nel .env)
#   - JWT_SECRET         (CAMBIA in produzione, default solo per dev locale)
#   - ADMIN_EMAIL_SEED   (email primo amministratore - default admin@hotel.com)
#   - ADMIN_PASSWORD_SEED (password iniziale - DEVE essere cambiata in produzione)
#   - RESEND_API_KEY     (opzionale, solo se attivi invio email)
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ.get("DB_NAME", "hotel_delfino")
JWT_SECRET = os.environ.get("JWT_SECRET", "delfino-dev-secret-change-in-production")
JWT_ALGO = "HS256"
JWT_EXPIRE_HOURS = 24

ADMIN_EMAIL_SEED = os.environ.get("ADMIN_EMAIL_SEED", "admin@hotel.com")
ADMIN_PASSWORD_SEED = os.environ.get("ADMIN_PASSWORD_SEED", "admin123")

HOTEL_NAME = os.environ.get("HOTEL_NAME", "Hotel Delfino - Isola d'Elba")

RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

# Database
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Security
pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer(auto_error=False)


def hash_password(p: str) -> str:
    return pwd_ctx.hash(p)


def verify_password(p: str, hashed: str) -> bool:
    try:
        return pwd_ctx.verify(p, hashed)
    except Exception:
        return False


def create_token(email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": email, "iat": now, "exp": now + timedelta(hours=JWT_EXPIRE_HOURS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_admin(creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> dict:
    if not creds:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    email = payload.get("sub")
    user = await db.users.find_one({"email": email}, {"_id": 0, "password_hash": 0})
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    return user


# Models
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin_email: str


class L10n(BaseModel):
    it: str
    en: str
    de: str


class MenuItem(BaseModel):
    id: str
    name: L10n
    allergens: List[str] = []


class MenuCategory(BaseModel):
    key: str
    title: L10n
    items: List[MenuItem]


class Menu(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    title: L10n
    categories: List[MenuCategory]


class MenuUpdate(BaseModel):
    title: L10n
    categories: List[MenuCategory]


class SelectedItem(BaseModel):
    item_id: str
    category_key: str
    name_it: str
    short_it: Optional[str] = None
    quantity: int = Field(default=1, ge=1, le=99)
    side: Optional[Literal["INS", "CONT"]] = None
    side_name_it: Optional[str] = None
    # Opzione cottura (es. per Angus): "rare" | "medium" | "well_done"
    cooking: Optional[Literal["rare", "medium", "well_done"]] = None


class OrderCreate(BaseModel):
    table_number: str = ""
    room_number: str
    notes: Optional[str] = None
    items: List[SelectedItem]
    language: Literal["it", "en", "de"] = "it"


class Order(BaseModel):
    id: str
    table_number: str
    room_number: str
    notes: Optional[str] = None
    items: List[SelectedItem]
    language: str
    day_of_week: int
    menu_title_it: str
    created_at: str
    status: str = "new"
    emailed_at: Optional[str] = None


class SettingsModel(BaseModel):
    hotel_name: str = HOTEL_NAME
    printer_email: str = ""
    guest_app_url: str = ""
    # Network printer (Xprinter POS-80 / Epson TM-U220 / any ESC-POS over LAN)
    printer_ip: str = ""
    printer_port: int = 9100
    printer_copies: int = 2
    printer_enabled: bool = False
    # Token used by the bridge running at the restaurant to authenticate
    bridge_token: str = ""


class SettingsUpdate(BaseModel):
    hotel_name: Optional[str] = None
    printer_email: Optional[str] = None
    guest_app_url: Optional[str] = None
    printer_ip: Optional[str] = None
    printer_port: Optional[int] = None
    printer_copies: Optional[int] = None
    printer_enabled: Optional[bool] = None
    bridge_token: Optional[str] = None


class EmailRequest(BaseModel):
    to: Optional[str] = None


# App
app = FastAPI(title="Hotel Delfino API")
api = APIRouter(prefix="/api")


import re

FILLER_WORDS = {
    "di", "del", "della", "dello", "dei", "degli", "delle",
    "al", "alla", "allo", "agli", "alle",
    "con", "in", "e", "ed", "su", "sul", "sulla",
    "the", "with", "and", "of", "to", "from",
}

# Per-item short overrides keyed by item id (when default heuristic doesn't match user's preferred name).
SHORT_OVERRIDES = {
    "lun-s1": "Merluzzo",     # Suprema di merluzzo → Merluzzo
    "mar-s2": "Agnello",      # Costine di agnello → Agnello
    "mar-s3": "Arista",       # Arista porchettata → Arista
    "gio-s1": "Branzino",
    "ven-s2": "Scaloppine",
    "ven-s3": "Insalatona",
    "sab-s1": "Moscardini",
    "sab-s2": "Vitello",
    "dom-s2": "Cinghiale",
    "dom-s3": "Prosciutto",
}


def derive_short(item: dict) -> str:
    """Return a short, ticket-friendly name for an item."""
    if item.get("short"):
        return item["short"]
    if item["id"] in SHORT_OVERRIDES:
        return SHORT_OVERRIDES[item["id"]]
    name = item.get("name", {}).get("it", "")
    cleaned = re.sub(r"[*\-,()]", " ", name)
    words = [w for w in cleaned.split() if w]
    keep = [w for w in words if w.lower() not in FILLER_WORDS]
    chosen = keep[0] if keep else (words[0] if words else name)
    return chosen


def menu_with_shorts(menu: dict) -> dict:
    """Attach a `short_it` to each item for ticket / docket rendering."""
    if not menu:
        return menu
    for cat in menu.get("categories", []):
        for it in cat.get("items", []):
            it["short_it"] = derive_short(it)
    return menu


def find_side_items(menu: dict) -> dict:
    """In the current day's menu, locate the insalata and contorno-del-giorno items."""
    out = {"ins": None, "cont": None}
    for cat in menu.get("categories", []):
        if cat.get("key") == "contorni":
            for it in cat.get("items", []):
                name = (it.get("name", {}).get("it") or "").lower()
                if "insalata" in name and out["ins"] is None:
                    out["ins"] = it
                else:
                    if out["cont"] is None:
                        out["cont"] = it
    return out


@app.on_event("startup")
async def on_startup() -> None:
    # Seed admin
    if not await db.users.find_one({"email": ADMIN_EMAIL_SEED}):
        await db.users.insert_one({
            "email": ADMIN_EMAIL_SEED,
            "password_hash": hash_password(ADMIN_PASSWORD_SEED),
            "role": "admin",
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin user %s", ADMIN_EMAIL_SEED)

    # Seed menus (one per day_of_week 0..6) if missing
    for dow, payload in WEEK_MENUS.items():
        if not await db.menus.find_one({"day_of_week": dow}):
            await db.menus.insert_one({
                "day_of_week": dow,
                "title": payload["title"],
                "categories": payload["categories"],
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
    logger.info("Seeded %d menus", len(WEEK_MENUS))

    # Seed settings
    if not await db.settings.find_one({"_id": "main"}):
        await db.settings.insert_one({
            "_id": "main",
            "hotel_name": HOTEL_NAME,
            "printer_email": "",
            "guest_app_url": os.environ.get("EXPO_PUBLIC_BACKEND_URL", ""),
            "printer_ip": "192.168.1.9",
            "printer_port": 9100,
            "printer_copies": 2,
            "printer_enabled": False,
            "bridge_token": uuid.uuid4().hex,  # secret used by the LAN bridge
        })
    else:
        # Make sure printer fields exist on settings created by previous versions
        await db.settings.update_one(
            {"_id": "main"},
            {"$setOnInsert": {"_id": "main"}, "$set": {}},
        )
        existing = await db.settings.find_one({"_id": "main"}) or {}
        defaults = {
            "printer_ip": "192.168.1.9",
            "printer_port": 9100,
            "printer_copies": 2,
            "printer_enabled": False,
        }
        missing = {k: v for k, v in defaults.items() if k not in existing}
        if "bridge_token" not in existing:
            missing["bridge_token"] = uuid.uuid4().hex
        if missing:
            await db.settings.update_one({"_id": "main"}, {"$set": missing})

    # Seed kids menu (single doc, used every day)
    if not await db.kids_menu.find_one({"_id": "main"}):
        await db.kids_menu.insert_one({
            "_id": "main",
            "title": KIDS_MENU["title"],
            "categories": KIDS_MENU["categories"],
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded kids menu")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    client.close()


# ---------- Auth ----------
@api.post("/auth/login", response_model=TokenResponse)
async def login(body: LoginRequest) -> TokenResponse:
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email o password errati")
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Accesso non autorizzato")
    return TokenResponse(access_token=create_token(user["email"]), admin_email=user["email"])


@api.get("/auth/me")
async def me(current=Depends(get_current_admin)) -> dict:
    return {"email": current["email"], "role": current["role"]}


# ---------- Meta ----------
@api.get("/meta/allergens")
async def get_allergens() -> dict:
    return {"allergens": ALLERGEN_LEGEND, "frozen_note": FROZEN_NOTE}


@api.get("/meta/info")
async def get_hotel_info() -> dict:
    s = await db.settings.find_one({"_id": "main"}, {"_id": 0}) or {}
    # Public endpoint → keep only safe fields
    return {
        "hotel_name": s.get("hotel_name", HOTEL_NAME),
        "guest_app_url": s.get("guest_app_url", ""),
    }


# ---------- Menus ----------
def _today_dow() -> int:
    # ISO weekday: Monday=0 ... Sunday=6
    return datetime.now().weekday()


@api.get("/menus/today")
async def get_today_menu() -> dict:
    dow = _today_dow()
    menu = await db.menus.find_one({"day_of_week": dow}, {"_id": 0})
    if not menu:
        raise HTTPException(status_code=404, detail="Menu non disponibile")
    kids = await db.kids_menu.find_one({"_id": "main"}, {"_id": 0})
    menu = menu_with_shorts(menu)
    menu["allergens"] = ALLERGEN_LEGEND
    menu["frozen_note"] = FROZEN_NOTE
    menu["kids_menu"] = menu_with_shorts(kids) if kids else None
    return menu


@api.get("/menus/{day}")
async def get_menu_by_day(day: int) -> dict:
    if day < 0 or day > 6:
        raise HTTPException(status_code=400, detail="day must be 0..6")
    menu = await db.menus.find_one({"day_of_week": day}, {"_id": 0})
    if not menu:
        raise HTTPException(status_code=404, detail="Menu non trovato")
    kids = await db.kids_menu.find_one({"_id": "main"}, {"_id": 0})
    menu = menu_with_shorts(menu)
    menu["allergens"] = ALLERGEN_LEGEND
    menu["frozen_note"] = FROZEN_NOTE
    menu["kids_menu"] = menu_with_shorts(kids) if kids else None
    return menu


@api.get("/kids_menu")
async def get_kids_menu() -> dict:
    kids = await db.kids_menu.find_one({"_id": "main"}, {"_id": 0})
    if not kids:
        raise HTTPException(status_code=404, detail="Kids menu non disponibile")
    return kids


class KidsMenuUpdate(BaseModel):
    title: L10n
    categories: List[MenuCategory]


@api.put("/admin/kids_menu")
async def update_kids_menu(body: KidsMenuUpdate, _=Depends(get_current_admin)) -> dict:
    payload = body.model_dump()
    payload["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.kids_menu.update_one({"_id": "main"}, {"$set": payload}, upsert=True)
    out = await db.kids_menu.find_one({"_id": "main"}, {"_id": 0})
    return out


@api.put("/admin/menus/{day}")
async def update_menu(day: int, body: MenuUpdate, _=Depends(get_current_admin)) -> dict:
    if day < 0 or day > 6:
        raise HTTPException(status_code=400, detail="day must be 0..6")
    payload = body.model_dump()
    payload["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.menus.update_one({"day_of_week": day}, {"$set": payload}, upsert=True)
    out = await db.menus.find_one({"day_of_week": day}, {"_id": 0})
    return out


# ---------- Orders ----------
@api.post("/orders")
async def create_order(body: OrderCreate) -> dict:
    if not (body.room_number or "").strip():
        raise HTTPException(status_code=400, detail="Numero camera obbligatorio")
    dow = _today_dow()
    menu = await db.menus.find_one({"day_of_week": dow}, {"_id": 0})
    menu_title_it = menu["title"]["it"] if menu else "Menu"
    order_id = str(uuid.uuid4())
    doc = {
        "_id": order_id,
        "id": order_id,
        "table_number": body.table_number,
        "room_number": body.room_number,
        "notes": body.notes,
        "items": [i.model_dump() for i in body.items],
        "language": body.language,
        "day_of_week": dow,
        "menu_title_it": menu_title_it,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "new",
        "emailed_at": None,
    }
    await db.orders.insert_one(doc)
    # Enqueue automatic print to LAN bridge (if enabled in settings)
    try:
        await _enqueue_print_job("order", order_id)
    except Exception as e:  # noqa: BLE001
        logger.warning("enqueue_print_job failed: %s", e)
    doc.pop("_id", None)
    return doc


@api.get("/orders")
async def list_orders(
    date: Optional[str] = Query(None, description="YYYY-MM-DD filter (server local)"),
    table: Optional[str] = Query(None),
    _=Depends(get_current_admin),
) -> dict:
    q: dict = {}
    if date:
        q["created_at"] = {"$regex": f"^{date}"}
    if table:
        q["table_number"] = table
    cursor = db.orders.find(q, {"_id": 0}).sort("created_at", -1).limit(500)
    items = await cursor.to_list(length=500)
    return {"orders": items, "count": len(items)}


@api.get("/orders/summary/{date}")
async def orders_summary(date: str, _=Depends(get_current_admin)) -> dict:
    """Aggregated totals for a given date (YYYY-MM-DD). Kids items are merged
    into adult sections so totals match the printed docket layout."""
    cursor = db.orders.find({"created_at": {"$regex": f"^{date}"}}, {"_id": 0})
    orders = await cursor.to_list(length=10000)

    kids_to_adult = {"kids_primi": "primi", "kids_secondi": "secondi", "kids_freddi": "secondi"}
    sec_labels = {"antipasto": "Antipasto", "primi": "Primi", "secondi": "Secondi", "dolce": "Dolce"}
    sec_order = ["antipasto", "primi", "secondi", "dolce"]

    sections: dict = {k: {} for k in sec_order}
    total_orders = len(orders)
    total_dishes = 0
    sides_total = {"INS": 0, "CONT": 0}

    for o in orders:
        for it in o.get("items", []):
            cat = it.get("category_key", "")
            cat = kids_to_adult.get(cat, cat)
            if cat not in sections:
                continue
            is_kid = (it.get("category_key") or "").startswith("kids_")
            name = (it.get("name_it") if is_kid else (it.get("short_it") or it.get("name_it"))) or it.get("name_it", "")
            qv = int(it.get("quantity", 1) or 1)
            row = sections[cat].setdefault(name, {"qty": 0, "ins": 0, "cont": 0})
            row["qty"] += qv
            if it.get("side") == "INS":
                row["ins"] += qv
                sides_total["INS"] += qv
            elif it.get("side") == "CONT":
                row["cont"] += qv
                sides_total["CONT"] += qv
            total_dishes += qv

    out_sections = []
    for key in sec_order:
        rows = []
        for name, vals in sections[key].items():
            rows.append({"name": name, "quantity": vals["qty"], "ins": vals["ins"], "cont": vals["cont"]})
        rows.sort(key=lambda r: (-r["quantity"], r["name"]))
        if rows:
            out_sections.append({"key": key, "label": sec_labels[key], "items": rows})

    return {
        "date": date,
        "total_orders": total_orders,
        "total_dishes": total_dishes,
        "sides_total": sides_total,
        "sections": out_sections,
    }


@api.get("/admin/rooms-status/{date}")
async def admin_rooms_status(date: str, _=Depends(get_current_admin)) -> dict:
    """Status camere per una data: chi ha ordinato, chi no, e camere sconosciute.

    Restituisce:
    - ordered: lista camere canoniche che hanno ordinato (in ordine master)
    - missing: camere della lista master che NON hanno ordinato
    - unknown: input ospite non riconosciuti (con warning lato UI)
    - total_rooms, ordered_count, missing_count, unknown_count
    - total_orders: numero totale di ordini ricevuti
    """
    cursor = db.orders.find({"created_at": {"$regex": f"^{date}"}}, {"_id": 0, "room_number": 1})
    orders = await cursor.to_list(length=10000)
    raw_rooms = [o.get("room_number", "") for o in orders]
    res = compute_rooms_status(raw_rooms)
    res["date"] = date
    res["total_orders"] = len(raw_rooms)
    return res


@api.get("/admin/rooms")
async def admin_rooms(_=Depends(get_current_admin)) -> dict:
    """Lista master delle camere dell'hotel."""
    return {"rooms": HOTEL_ROOMS, "count": len(HOTEL_ROOMS)}


@api.get("/download/source")
async def download_source() -> FileResponse:
    """Scarica lo zip del codice sorgente (per migrazione su nuovo job Emergent).
    Endpoint pubblico temporaneo, rimuovere dopo la migrazione.
    """
    path = Path(__file__).resolve().parent / "dining-command-app.zip"
    if not path.exists():
        raise HTTPException(status_code=404, detail="archivio non disponibile")
    return FileResponse(
        path=str(path),
        filename="dining-command-app.zip",
        media_type="application/zip",
    )


@api.get("/orders/{order_id}")
async def get_order(order_id: str, _=Depends(get_current_admin)) -> dict:
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    return order


def _generate_a6_pdf(order: dict, hotel_name: str) -> bytes:
    """Build A6 LANDSCAPE synthetic docket matching the printed blocchetto style."""
    buf = BytesIO()
    # A6 landscape: 148mm × 105mm
    page = (A6[1], A6[0])
    c = pdf_canvas.Canvas(buf, pagesize=page)
    width, height = page
    left = 10 * mm
    right = width - 8 * mm
    y = height - 12 * mm

    # Day and Room header — like the photo
    dow = int(order.get("day_of_week", 0))
    day_names_it = ["LUNEDÌ", "MARTEDÌ", "MERCOLEDÌ", "GIOVEDÌ", "VENERDÌ", "SABATO", "DOMENICA"]
    day_label = day_names_it[dow] if 0 <= dow < 7 else "OGGI"
    room = str(order.get("room_number", "") or "")
    table = str(order.get("table_number", "") or "")

    c.setFont("Helvetica-Bold", 16)
    header_left = f"{day_label} – TAVOLO"
    c.drawString(left, y, header_left)
    # Table number aligned to right of header (may be empty)
    c.setFont("Helvetica-Bold", 16)
    c.drawRightString(right, y, table or "—")
    y -= 8 * mm

    # Group items by category; merge kids_* into the corresponding adult buckets
    # for the printed docket: kids_primi -> primi, kids_secondi/kids_freddi -> secondi.
    items_by_cat: dict = {}
    KIDS_TO_ADULT = {
        "kids_primi": "primi",
        "kids_secondi": "secondi",
        "kids_freddi": "secondi",
    }
    for it in order.get("items", []):
        key = KIDS_TO_ADULT.get(it["category_key"], it["category_key"])
        items_by_cat.setdefault(key, []).append(it)

    section_labels = {
        "antipasto": "Antipasto",
        "primi": "Primi",
        "secondi": "Secondi",
        "dolce": "Dolce",
    }
    section_order = ["antipasto", "primi", "secondi", "dolce"]

    def item_line(label: str, qty: int, side: Optional[str]):
        suffix = ""
        if side == "INS":
            suffix = " + INS"
        elif side == "CONT":
            suffix = " + CONT"
        return f"{label} × {qty}{suffix}"

    def draw_section(key: str):
        nonlocal y
        items = items_by_cat.get(key) or []
        if not items:
            return
        c.setFont("Helvetica-Bold", 11)
        c.drawString(left, y, section_labels[key])
        y -= 4.5 * mm
        c.setFont("Helvetica", 10.5)
        for it in items:
            # For kids items use the full name; for adult items use the short name.
            is_kid = (it.get("category_key") or "").startswith("kids_")
            label = (it.get("name_it") if is_kid else it.get("short_it")) or it.get("name_it") or ""
            qty = int(it.get("quantity", 1) or 1)
            line = item_line(label, qty, it.get("side"))
            c.drawString(left + 2 * mm, y, line)
            y -= 4.2 * mm
        # spacer between sections
        y -= 2.2 * mm

    for s in section_order:
        draw_section(s)

    # Footer: CAMERA + hotel + short order id
    c.setFont("Helvetica-Oblique", 6.5)
    c.drawString(left, 6 * mm, f"CAMERA {room}   ·   {hotel_name}   ·   #{order['id'][:8].upper()}")

    c.showPage()
    c.save()
    return buf.getvalue()


@api.get("/orders/{order_id}/pdf")
async def order_pdf(order_id: str, token: Optional[str] = None) -> Response:
    # Support both Bearer header and ?token=... (so <a> links / RN print can fetch)
    if token:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
            email = payload.get("sub")
            user = await db.users.find_one({"email": email})
            if not user or user.get("role") != "admin":
                raise HTTPException(status_code=403, detail="Not allowed")
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid token")
    else:
        raise HTTPException(status_code=401, detail="Missing token")

    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    settings = await db.settings.find_one({"_id": "main"}) or {}
    pdf_bytes = _generate_a6_pdf(order, settings.get("hotel_name", HOTEL_NAME))
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="comanda_{order["table_number"]}_{order["id"][:8]}.pdf"'},
    )


@api.post("/orders/{order_id}/email")
async def email_order(order_id: str, body: EmailRequest, _=Depends(get_current_admin)) -> dict:
    if not RESEND_API_KEY:
        raise HTTPException(status_code=400, detail="Resend non configurato. Aggiungi RESEND_API_KEY nelle impostazioni server.")
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    settings = await db.settings.find_one({"_id": "main"}) or {}
    to_email = (body.to or settings.get("printer_email") or "").strip()
    if not to_email:
        raise HTTPException(status_code=400, detail="Email destinatario non configurata")

    pdf_bytes = _generate_a6_pdf(order, settings.get("hotel_name", HOTEL_NAME))
    encoded = base64.b64encode(pdf_bytes).decode("utf-8")
    short_id = order["id"][:8].upper()
    try:
        resend.Emails.send({
            "from": os.environ.get("EMAIL_FROM", "Hotel Delfino <onboarding@resend.dev>"),
            "to": [to_email],
            "subject": f"Comanda Tavolo {order['table_number']} - Camera {order['room_number']} (#{short_id})",
            "html": f"<p>Comanda in allegato.<br/>Tavolo: <strong>{order['table_number']}</strong> &middot; Camera: <strong>{order['room_number']}</strong></p>",
            "attachments": [{
                "filename": f"comanda_{order['table_number']}_{short_id}.pdf",
                "content": encoded,
                "content_type": "application/pdf",
            }],
        })
    except Exception as e:
        logger.exception("Resend send failed")
        raise HTTPException(status_code=502, detail=f"Invio email fallito: {e}")

    await db.orders.update_one(
        {"id": order_id},
        {"$set": {"emailed_at": datetime.now(timezone.utc).isoformat(), "status": "sent"}},
    )
    return {"ok": True, "to": to_email}


# ---------- Print queue & bridge ----------

async def _build_print_payload(kind: str, ref_id: str) -> Optional[dict]:
    """Return a structured payload that the LAN bridge will convert to ESC/POS."""
    settings = await db.settings.find_one({"_id": "main"}) or {}
    hotel_name = settings.get("hotel_name") or HOTEL_NAME
    if kind == "order":
        order = await db.orders.find_one({"id": ref_id}, {"_id": 0})
        if not order:
            return None
        dow = int(order.get("day_of_week", 0))
        # Build allergen lookup from the menu of that day (item_id -> allergens list)
        allergen_by_id: dict = {}
        menu_doc = await db.menus.find_one({"day_of_week": dow}, {"_id": 0})
        kids_doc = await db.kids_menu.find_one({"_id": "main"}, {"_id": 0})
        for doc in (menu_doc, kids_doc):
            if not doc:
                continue
            for cat in (doc.get("categories") or []):
                for it in (cat.get("items") or []):
                    if it.get("id"):
                        allergen_by_id[it["id"]] = it.get("allergens", []) or []
            # Also walk variants (mare/terra)
            for v in (doc.get("variants") or []):
                for cat in (v.get("categories") or []):
                    for it in (cat.get("items") or []):
                        if it.get("id"):
                            allergen_by_id[it["id"]] = it.get("allergens", []) or []
        cat_order = ["antipasto", "primi", "secondi", "kids_primi", "kids_secondi", "kids_freddi", "dolce"]
        cat_labels = {
            "antipasto": "ANTIPASTO",
            "primi": "PRIMI",
            "secondi": "SECONDI",
            "kids_primi": "BAMBINI PRIMI",
            "kids_secondi": "BAMBINI SECONDI",
            "kids_freddi": "BAMBINI FREDDI",
            "dolce": "DOLCE / FRUTTA",
        }
        groups: dict = {k: [] for k in cat_order}
        for it in order.get("items", []):
            cat = it.get("category_key", "")
            if cat not in groups:
                groups.setdefault(cat, [])
                cat_labels.setdefault(cat, cat.upper())
                cat_order.append(cat) if cat not in cat_order else None
            is_kid = cat.startswith("kids_")
            name = (it.get("name_it") if is_kid else (it.get("short_it") or it.get("name_it"))) or ""
            # Append cooking style to the dish name for the receipt (e.g. "Angus (al sangue)")
            cooking_map = {"rare": "al sangue", "medium": "media", "well_done": "ben cotto"}
            cooking_v = it.get("cooking")
            if cooking_v and cooking_v in cooking_map:
                name = f"{name} ({cooking_map[cooking_v]})"
            line = {
                "name": name,
                "qty": int(it.get("quantity", 1) or 1),
                "side": it.get("side"),
                "side_name": it.get("side_name_it"),
                "cooking": cooking_v,
            }
            groups.setdefault(cat, []).append(line)
        sections = []
        for cat in cat_order:
            rows = groups.get(cat) or []
            if not rows:
                continue
            sections.append({"label": cat_labels.get(cat, cat.upper()), "rows": rows})
        return {
            "kind": "order",
            "hotel_name": hotel_name,
            "title": "COMANDA",
            "room": str(order.get("room_number") or "").strip(),
            "table": str(order.get("table_number") or "").strip(),
            "menu_title": order.get("menu_title_it") or "",
            "day_of_week": dow,
            "created_at": order.get("created_at"),
            "sections": sections,
            "notes": order.get("notes") or "",
        }
    if kind == "summary":
        # ref_id is the date (YYYY-MM-DD)
        summary = await orders_summary(ref_id, _=None) if False else None  # noqa: F841
        # Avoid the auth dependency: recompute inline
        cursor = db.orders.find({"created_at": {"$regex": f"^{ref_id}"}}, {"_id": 0})
        orders = await cursor.to_list(length=10000)
        kids_to_adult = {"kids_primi": "primi", "kids_secondi": "secondi", "kids_freddi": "secondi"}
        sec_labels = {"antipasto": "ANTIPASTO", "primi": "PRIMI", "secondi": "SECONDI", "dolce": "DOLCE"}
        sec_order = ["antipasto", "primi", "secondi", "dolce"]
        sections_map: dict = {k: {} for k in sec_order}
        total_orders = len(orders)
        total_dishes = 0
        sides_total = {"INS": 0, "CONT": 0}
        for o in orders:
            for it in o.get("items", []):
                cat = it.get("category_key", "")
                cat = kids_to_adult.get(cat, cat)
                if cat not in sections_map:
                    continue
                is_kid = (it.get("category_key") or "").startswith("kids_")
                name = (it.get("name_it") if is_kid else (it.get("short_it") or it.get("name_it"))) or ""
                qv = int(it.get("quantity", 1) or 1)
                row = sections_map[cat].setdefault(name, {"qty": 0})
                row["qty"] += qv
                total_dishes += qv
                if it.get("side") == "INS":
                    sides_total["INS"] += qv
                elif it.get("side") == "CONT":
                    sides_total["CONT"] += qv
        sections_out = []
        for key in sec_order:
            rows = [{"name": n, "qty": v["qty"]} for n, v in sections_map[key].items()]
            rows.sort(key=lambda r: (-r["qty"], r["name"]))
            if rows:
                sections_out.append({"label": sec_labels[key], "rows": rows})
        # Aggiungi sezione CONTORNI con i conteggi totali di Insalata e Contorno
        if sides_total["INS"] > 0 or sides_total["CONT"] > 0:
            contorni_rows = []
            if sides_total["INS"] > 0:
                contorni_rows.append({"name": "Insalata", "qty": sides_total["INS"]})
            if sides_total["CONT"] > 0:
                contorni_rows.append({"name": "Contorno", "qty": sides_total["CONT"]})
            sections_out.append({"label": "CONTORNI", "rows": contorni_rows})
        return {
            "kind": "summary",
            "hotel_name": hotel_name,
            "title": "RIEPILOGO GIORNATA",
            "date": ref_id,
            "total_orders": total_orders,
            "total_dishes": total_dishes,
            "sections": sections_out,
        }
    if kind == "test":
        return {
            "kind": "test",
            "hotel_name": hotel_name,
            "title": "TEST STAMPA",
            "message": "Connessione bridge OK. Buon servizio!",
        }
    return None


async def _enqueue_print_job(kind: str, ref_id: str) -> Optional[str]:
    """Insert a print_job document. Returns job id or None if printer disabled."""
    settings = await db.settings.find_one({"_id": "main"}) or {}
    if not settings.get("printer_enabled"):
        return None
    payload = await _build_print_payload(kind, ref_id)
    if not payload:
        return None
    copies = int(settings.get("printer_copies") or 1)
    job_id = str(uuid.uuid4())
    await db.print_jobs.insert_one({
        "_id": job_id,
        "id": job_id,
        "kind": kind,
        "ref_id": ref_id,
        "status": "pending",
        "copies": copies,
        "payload": payload,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tries": 0,
        "last_error": None,
    })
    return job_id


def _check_bridge_token(token: Optional[str], settings: dict) -> None:
    expected = (settings or {}).get("bridge_token") or ""
    if not expected or not token or token != expected:
        raise HTTPException(status_code=401, detail="Bridge token non valido")


@api.get("/print/next")
async def bridge_next_job(token: str = Query(...)) -> dict:
    """Bridge polls this endpoint every few seconds to fetch the next pending job."""
    settings = await db.settings.find_one({"_id": "main"}) or {}
    _check_bridge_token(token, settings)
    job = await db.print_jobs.find_one_and_update(
        {"status": "pending"},
        {"$set": {"status": "in_progress", "picked_at": datetime.now(timezone.utc).isoformat()}, "$inc": {"tries": 1}},
        sort=[("created_at", 1)],
        projection={"_id": 0},
    )
    if not job:
        # Return empty payload + printer settings so the bridge can stay in sync
        return {
            "job": None,
            "printer_ip": settings.get("printer_ip") or "",
            "printer_port": int(settings.get("printer_port") or 9100),
        }
    return {
        "job": job,
        "printer_ip": settings.get("printer_ip") or "",
        "printer_port": int(settings.get("printer_port") or 9100),
    }


class BridgeAck(BaseModel):
    success: bool
    error: Optional[str] = None


@api.post("/print/{job_id}/ack")
async def bridge_ack_job(job_id: str, body: BridgeAck, token: str = Query(...)) -> dict:
    settings = await db.settings.find_one({"_id": "main"}) or {}
    _check_bridge_token(token, settings)
    if body.success:
        await db.print_jobs.update_one(
            {"id": job_id},
            {"$set": {"status": "printed", "printed_at": datetime.now(timezone.utc).isoformat(), "last_error": None}},
        )
    else:
        # If failed and tries < 5 → back to pending so it retries.
        job = await db.print_jobs.find_one({"id": job_id})
        tries = int((job or {}).get("tries", 0))
        new_status = "pending" if tries < 5 else "failed"
        await db.print_jobs.update_one(
            {"id": job_id},
            {"$set": {"status": new_status, "last_error": (body.error or "Stampa fallita")[:200]}},
        )
    return {"ok": True}


@api.post("/admin/print/test")
async def admin_print_test(_=Depends(get_current_admin)) -> dict:
    # Always enqueue even if disabled; the bridge fetches by token so this lets you verify the bridge link
    settings = await db.settings.find_one({"_id": "main"}) or {}
    payload = await _build_print_payload("test", "test")
    if not payload:
        raise HTTPException(status_code=500, detail="Impossibile creare payload di test")
    job_id = str(uuid.uuid4())
    await db.print_jobs.insert_one({
        "_id": job_id,
        "id": job_id,
        "kind": "test",
        "ref_id": "test",
        "status": "pending",
        "copies": int(settings.get("printer_copies") or 1),
        "payload": payload,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tries": 0,
        "last_error": None,
    })
    return {"job_id": job_id, "status": "queued"}


@api.post("/admin/orders/{order_id}/print")
async def admin_reprint_order(order_id: str, _=Depends(get_current_admin)) -> dict:
    settings = await db.settings.find_one({"_id": "main"}) or {}
    payload = await _build_print_payload("order", order_id)
    if not payload:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    job_id = str(uuid.uuid4())
    await db.print_jobs.insert_one({
        "_id": job_id,
        "id": job_id,
        "kind": "order",
        "ref_id": order_id,
        "status": "pending",
        "copies": int(settings.get("printer_copies") or 1),
        "payload": payload,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tries": 0,
        "last_error": None,
    })
    return {"job_id": job_id, "status": "queued"}


@api.post("/admin/print/summary/{date}")
async def admin_print_summary(date: str, _=Depends(get_current_admin)) -> dict:
    settings = await db.settings.find_one({"_id": "main"}) or {}
    payload = await _build_print_payload("summary", date)
    if not payload:
        raise HTTPException(status_code=404, detail="Nessun ordine per quella data")
    job_id = str(uuid.uuid4())
    await db.print_jobs.insert_one({
        "_id": job_id,
        "id": job_id,
        "kind": "summary",
        "ref_id": date,
        "status": "pending",
        "copies": int(settings.get("printer_copies") or 1),
        "payload": payload,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tries": 0,
        "last_error": None,
    })
    return {"job_id": job_id, "status": "queued"}


@api.get("/admin/print/status")
async def admin_print_status(_=Depends(get_current_admin)) -> dict:
    """Quick health view for the admin UI."""
    pending = await db.print_jobs.count_documents({"status": "pending"})
    in_progress = await db.print_jobs.count_documents({"status": "in_progress"})
    failed = await db.print_jobs.count_documents({"status": "failed"})
    last_printed = await db.print_jobs.find_one(
        {"status": "printed"},
        sort=[("printed_at", -1)],
        projection={"_id": 0, "id": 1, "kind": 1, "printed_at": 1},
    )
    last_failed = await db.print_jobs.find_one(
        {"status": "failed"},
        sort=[("created_at", -1)],
        projection={"_id": 0, "id": 1, "kind": 1, "last_error": 1, "created_at": 1},
    )
    # Recent jobs (last 10) for visibility
    recent_cursor = db.print_jobs.find({}, {"_id": 0, "id": 1, "kind": 1, "status": 1, "created_at": 1, "printed_at": 1, "last_error": 1, "tries": 1}).sort("created_at", -1).limit(10)
    recent = await recent_cursor.to_list(length=10)
    return {
        "pending": pending,
        "in_progress": in_progress,
        "failed": failed,
        "last_printed": last_printed,
        "last_failed": last_failed,
        "recent": recent,
    }


# ---------- Settings ----------
@api.get("/admin/settings")
async def get_settings(_=Depends(get_current_admin)) -> dict:
    s = await db.settings.find_one({"_id": "main"}, {"_id": 0})
    return s or {}


@api.put("/admin/settings")
async def update_settings(body: SettingsUpdate, _=Depends(get_current_admin)) -> dict:
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if update:
        await db.settings.update_one({"_id": "main"}, {"$set": update}, upsert=True)
    s = await db.settings.find_one({"_id": "main"}, {"_id": 0})
    return s or {}


# ---------- QR ----------
@api.get("/qr.png")
async def qr_png(url: Optional[str] = None) -> Response:
    settings = await db.settings.find_one({"_id": "main"}) or {}
    target = url or settings.get("guest_app_url") or os.environ.get("EXPO_PUBLIC_BACKEND_URL", "")
    img = qrcode.make(target or "https://example.com")
    buf = BytesIO()
    img.save(buf, format="PNG")
    return Response(content=buf.getvalue(), media_type="image/png")


# Include & CORS
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
