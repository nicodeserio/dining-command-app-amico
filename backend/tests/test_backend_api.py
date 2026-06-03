"""Backend tests for Hotel Delfino app."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://dining-command-app.preview.emergentagent.com").rstrip("/")
ADMIN_EMAIL = "admin@hotel.com"
ADMIN_PASSWORD = "admin123"


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "access_token" in data
    return data["access_token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# --- Auth ---
class TestAuth:
    def test_login_success(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["token_type"] == "bearer"
        assert d["admin_email"] == ADMIN_EMAIL
        assert d["access_token"]

    def test_login_wrong_password(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"}, timeout=15)
        assert r.status_code == 401

    def test_me_requires_token(self):
        r = requests.get(f"{BASE_URL}/api/auth/me", timeout=15)
        assert r.status_code in (401, 403)

    def test_me_returns_profile(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == ADMIN_EMAIL
        assert d["role"] == "admin"


# --- Menus ---
class TestMenus:
    def test_today_menu_has_categories_and_allergens(self):
        r = requests.get(f"{BASE_URL}/api/menus/today", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "categories" in d and len(d["categories"]) >= 1
        assert "allergens" in d and isinstance(d["allergens"], list) and len(d["allergens"]) > 0
        legend = d["allergens"][0]
        for k in ("code", "it", "en", "de"):
            assert k in legend
        assert "frozen_note" in d
        for k in ("it", "en", "de"):
            assert k in d["frozen_note"]
        assert "title" in d
        for k in ("it", "en", "de"):
            assert k in d["title"]

    @pytest.mark.parametrize("day", [0, 1, 2, 3, 4, 5, 6])
    def test_menu_by_day(self, day):
        r = requests.get(f"{BASE_URL}/api/menus/{day}", timeout=15)
        assert r.status_code == 200, f"day {day} failed: {r.status_code}"
        d = r.json()
        assert d["day_of_week"] == day
        assert len(d["categories"]) >= 1

    def test_menu_invalid_day(self):
        r = requests.get(f"{BASE_URL}/api/menus/7", timeout=15)
        assert r.status_code == 400


# --- Orders ---
class TestOrders:
    order_id = None

    def test_create_order(self):
        # Get today menu first to use real ids
        m = requests.get(f"{BASE_URL}/api/menus/today", timeout=15).json()
        first_cat = m["categories"][0]
        first_item = first_cat["items"][0]
        payload = {
            "table_number": "T99",
            "room_number": "R12",
            "notes": "TEST_no_lactose",
            "items": [{"item_id": first_item["id"], "category_key": first_cat["key"], "name_it": first_item["name"]["it"]}],
            "language": "it",
        }
        r = requests.post(f"{BASE_URL}/api/orders", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"]
        assert d["table_number"] == "T99"
        assert d["room_number"] == "R12"
        assert d["status"] == "new"
        TestOrders.order_id = d["id"]

    def test_list_orders_requires_auth(self):
        r = requests.get(f"{BASE_URL}/api/orders", timeout=15)
        assert r.status_code in (401, 403)

    def test_list_orders(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/orders", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "orders" in d and isinstance(d["orders"], list)
        assert d["count"] >= 1
        ids = [o["id"] for o in d["orders"]]
        assert TestOrders.order_id in ids

    def test_list_orders_filter_table(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/orders", params={"table": "T99"}, headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert all(o["table_number"] == "T99" for o in d["orders"])

    def test_get_order_detail(self, auth_headers):
        oid = TestOrders.order_id
        assert oid
        r = requests.get(f"{BASE_URL}/api/orders/{oid}", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == oid
        assert d["table_number"] == "T99"

    def test_get_order_unauth(self):
        oid = TestOrders.order_id
        r = requests.get(f"{BASE_URL}/api/orders/{oid}", timeout=15)
        assert r.status_code in (401, 403)

    def test_pdf_with_token(self, admin_token):
        oid = TestOrders.order_id
        r = requests.get(f"{BASE_URL}/api/orders/{oid}/pdf", params={"token": admin_token}, timeout=20)
        assert r.status_code == 200
        assert r.headers.get("content-type", "").startswith("application/pdf")
        assert r.content[:4] == b"%PDF"

    def test_pdf_without_token(self):
        oid = TestOrders.order_id
        r = requests.get(f"{BASE_URL}/api/orders/{oid}/pdf", timeout=15)
        assert r.status_code == 401

    def test_pdf_invalid_token(self):
        oid = TestOrders.order_id
        r = requests.get(f"{BASE_URL}/api/orders/{oid}/pdf", params={"token": "garbage.token.value"}, timeout=15)
        assert r.status_code == 401

    def test_email_without_resend(self, auth_headers):
        oid = TestOrders.order_id
        r = requests.post(f"{BASE_URL}/api/orders/{oid}/email", json={"to": "test@example.com"}, headers=auth_headers, timeout=15)
        assert r.status_code == 400
        assert "Resend" in r.json().get("detail", "") or "resend" in r.json().get("detail", "").lower()


# --- Admin settings & menu update ---
class TestAdmin:
    def test_get_settings_requires_auth(self):
        r = requests.get(f"{BASE_URL}/api/admin/settings", timeout=15)
        assert r.status_code in (401, 403)

    def test_get_and_update_settings(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/admin/settings", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        original = r.json()

        upd = {"hotel_name": original.get("hotel_name", "Hotel Delfino - Isola d'Elba"),
               "printer_email": "TEST_printer@example.com",
               "guest_app_url": original.get("guest_app_url", "")}
        r2 = requests.put(f"{BASE_URL}/api/admin/settings", json=upd, headers=auth_headers, timeout=15)
        assert r2.status_code == 200
        d = r2.json()
        assert d["printer_email"] == "TEST_printer@example.com"

        # Restore
        requests.put(f"{BASE_URL}/api/admin/settings", json={"printer_email": original.get("printer_email", "")}, headers=auth_headers, timeout=15)

    def test_put_menu_requires_auth(self):
        r = requests.put(f"{BASE_URL}/api/admin/menus/0", json={"title": {"it": "x", "en": "x", "de": "x"}, "categories": []}, timeout=15)
        assert r.status_code in (401, 403)

    def test_put_menu_update(self, auth_headers):
        # Fetch existing then re-upload
        cur = requests.get(f"{BASE_URL}/api/menus/0", timeout=15).json()
        payload = {"title": cur["title"], "categories": cur["categories"]}
        r = requests.put(f"{BASE_URL}/api/admin/menus/0", json=payload, headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["day_of_week"] == 0


# --- QR ---
class TestQR:
    def test_qr_png(self):
        r = requests.get(f"{BASE_URL}/api/qr.png", timeout=15)
        assert r.status_code == 200
        assert r.headers.get("content-type") == "image/png"
        # PNG magic bytes
        assert r.content[:8] == b"\x89PNG\r\n\x1a\n"


# --- Meta ---
class TestMeta:
    def test_meta_info(self):
        r = requests.get(f"{BASE_URL}/api/meta/info", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "hotel_name" in d

    def test_meta_allergens(self):
        r = requests.get(f"{BASE_URL}/api/meta/allergens", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["allergens"], list) and len(d["allergens"]) >= 10
