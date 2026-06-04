"""One-shot script to replace placeholder menus (Wed/Thu/Fri) with the real ones."""
import asyncio
import os
from datetime import datetime, timezone
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()
client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ.get("DB_NAME", "hotel_delfino")]


def L(it, en, de):
    return {"it": it, "en": en, "de": de}


MERCOLEDI = {
    "day_of_week": 2,
    "title": L("Cena del mercoledì", "Wednesday dinner", "Mittwoch Abendessen"),
    "categories": [
        {"key": "antipasto", "title": L("Antipasto", "Starter", "Vorspeise"), "items": [
            {"id": "mer-a1", "name": L(
                "Sformatino di verdure fresche su fonduta di pecorino Toscano",
                "Fresh vegetable flan on Tuscan pecorino fondue",
                "Frisches Gemüse-Soufflé auf toskanischer Pecorino-Fondue",
            ), "allergens": ["L", "U"]},
        ]},
        {"key": "primi", "title": L("Primi", "First courses", "Erste Gänge"), "items": [
            {"id": "mer-p1", "name": L(
                "Paccheri pescespada* e melanzane",
                "Paccheri with swordfish* and eggplant",
                "Paccheri mit Schwertfisch* und Auberginen",
            ), "allergens": ["G", "P"]},
            {"id": "mer-p2", "name": L(
                "Rigatoni all'amatriciana",
                "Rigatoni amatriciana",
                "Rigatoni amatriciana",
            ), "allergens": ["G"]},
            {"id": "mer-p3", "name": L(
                "Zuppa di legumi con crostini",
                "Legume soup with croutons",
                "Hülsenfruchtsuppe mit Croutons",
            ), "allergens": ["G", "S"]},
        ]},
        {"key": "secondi", "title": L("Secondi", "Main courses", "Hauptgerichte"), "items": [
            {"id": "mer-s1", "name": L(
                "Branzino alla griglia",
                "Grilled sea bass",
                "Gegrillter Wolfsbarsch",
            ), "allergens": ["P"]},
            {"id": "mer-s2", "name": L(
                "Saltimbocca alla romana",
                "Saltimbocca Roman style",
                "Saltimbocca nach römischer Art",
            ), "allergens": ["L"]},
            {"id": "mer-s3", "name": L(
                "Caprese",
                "Caprese",
                "Caprese",
            ), "allergens": ["L"]},
        ]},
        {"key": "contorni", "title": L("Contorni", "Sides", "Beilagen"), "items": [
            {"id": "mer-c1", "name": L("Insalata mista", "Mixed salad", "Gemischter Salat"), "allergens": []},
            {"id": "mer-c2", "name": L("Verdure grigliate", "Grilled vegetables", "Gegrilltes Gemüse"), "allergens": []},
        ]},
        {"key": "dolce", "title": L("Dolce o Frutta Fresca", "Dessert or Fresh Fruit", "Dessert oder frisches Obst"), "items": [
            {"id": "mer-d1", "name": L(
                "Cuore caldo al cioccolato",
                "Warm chocolate lava cake",
                "Schoko-Lava-Kuchen",
            ), "allergens": ["G", "L", "U"]},
            {"id": "mer-d2", "name": L("Frutta fresca", "Fresh fruit", "Frisches Obst"), "allergens": []},
        ]},
    ],
}


# Thursday: "Cena tipica Elbana" — two variants Mare/Terra. Each variant has
# its own antipasto / primo / secondo grouped together. Items keep their
# variant in the name so the docket and short-name derivation stay readable.
GIOVEDI = {
    "day_of_week": 3,
    "title": L("Cena tipica Elbana", "Typical Elban dinner", "Typisches Elba-Abendessen"),
    "categories": [
        {"key": "antipasto", "title": L("Antipasto", "Starter", "Vorspeise"), "items": [
            {"id": "gio-am", "name": L(
                "MARE — Misto di mare",
                "SEA — Mixed seafood platter",
                "MEER — Gemischte Meeresfrüchte",
            ), "allergens": ["P", "C", "M"]},
            {"id": "gio-at", "name": L(
                "TERRA — Crostone con fegatini e prosciutto",
                "LAND — Crostone with chicken liver and ham",
                "LAND — Crostone mit Hühnerleber und Schinken",
            ), "allergens": ["G"]},
        ]},
        {"key": "primi", "title": L("Primi", "First courses", "Erste Gänge"), "items": [
            {"id": "gio-pm", "name": L(
                "MARE — Pennette al sugo di Ricciola",
                "SEA — Pennette with amberjack sauce",
                "MEER — Pennette mit Bernsteinmakrelen-Sauce",
            ), "allergens": ["G", "P"]},
            {"id": "gio-pt", "name": L(
                "TERRA — Pennette alla boscaiola",
                "LAND — Pennette boscaiola style",
                "LAND — Pennette nach Försterart",
            ), "allergens": ["G", "L"]},
        ]},
        {"key": "secondi", "title": L("Secondi", "Main courses", "Hauptgerichte"), "items": [
            {"id": "gio-sm", "name": L(
                "MARE — Cernia in bellavista con caponata di verdure",
                "SEA — Grouper bellavista with vegetable caponata",
                "MEER — Zackenbarsch in Bellavista mit Caponata",
            ), "allergens": ["P"]},
            {"id": "gio-st", "name": L(
                "TERRA — Sella di vitello porchettata con patate",
                "LAND — Porchetta-style veal saddle with potatoes",
                "LAND — Kalbsrücken nach Porchetta-Art mit Kartoffeln",
            ), "allergens": []},
        ]},
        {"key": "dolce", "title": L("Dolce o Frutta Fresca", "Dessert or Fresh Fruit", "Dessert oder frisches Obst"), "items": [
            {"id": "gio-d1", "name": L(
                "Torta della nonna rivisitata",
                "Revisited grandma's cake",
                "Großmutters Kuchen neu interpretiert",
            ), "allergens": ["G", "L", "U", "Fg"]},
            {"id": "gio-d2", "name": L("Frutta fresca", "Fresh fruit", "Frisches Obst"), "allergens": []},
        ]},
    ],
}


VENERDI = {
    "day_of_week": 4,
    "title": L("Cena del venerdì", "Friday dinner", "Freitag Abendessen"),
    "categories": [
        {"key": "antipasto", "title": L("Antipasto", "Starter", "Vorspeise"), "items": [
            {"id": "ven-a1", "name": L(
                "Merluzzo alla marinese",
                "Marinese-style cod",
                "Kabeljau nach marinesischer Art",
            ), "allergens": ["P"]},
        ]},
        {"key": "primi", "title": L("Primi", "First courses", "Erste Gänge"), "items": [
            {"id": "ven-p1", "name": L(
                "Risotto alla marinara",
                "Seafood risotto",
                "Risotto mit Meeresfrüchten",
            ), "allergens": ["C", "M", "L"]},
            {"id": "ven-p2", "name": L(
                "Rigatoni alla Norma",
                "Rigatoni alla Norma",
                "Rigatoni alla Norma",
            ), "allergens": ["G", "L"]},
            {"id": "ven-p3", "name": L(
                "Crema di porri e patate",
                "Leek and potato cream soup",
                "Lauch-Kartoffelcreme",
            ), "allergens": ["L"]},
        ]},
        {"key": "secondi", "title": L("Secondi", "Main courses", "Hauptgerichte"), "items": [
            {"id": "ven-s1", "name": L(
                "Gamberoni alla griglia",
                "Grilled king prawns",
                "Gegrillte Riesengarnelen",
            ), "allergens": ["C"]},
            {"id": "ven-s2", "name": L(
                "Roast beef all'inglese",
                "English-style roast beef",
                "Roast Beef nach englischer Art",
            ), "allergens": []},
            {"id": "ven-s3", "name": L(
                "Insalata tonno, fagioli e cipolla di Tropea",
                "Tuna, beans and Tropea onion salad",
                "Salat mit Thunfisch, Bohnen und Tropea-Zwiebel",
            ), "allergens": ["P"]},
        ]},
        {"key": "contorni", "title": L("Contorni", "Sides", "Beilagen"), "items": [
            {"id": "ven-c1", "name": L("Insalata mista", "Mixed salad", "Gemischter Salat"), "allergens": []},
            {"id": "ven-c2", "name": L(
                "Spinaci al naturale con sale ed olio",
                "Spinach with salt and oil",
                "Spinat natur mit Salz und Öl",
            ), "allergens": []},
        ]},
        {"key": "dolce", "title": L("Dolce o Frutta Fresca", "Dessert or Fresh Fruit", "Dessert oder frisches Obst"), "items": [
            {"id": "ven-d1", "name": L(
                "Torta di ricotta e pere",
                "Ricotta and pear cake",
                "Ricotta-Birnen-Kuchen",
            ), "allergens": ["G", "L", "U"]},
            {"id": "ven-d2", "name": L("Frutta fresca", "Fresh fruit", "Frisches Obst"), "allergens": []},
        ]},
    ],
}


async def main():
    for menu in [MERCOLEDI, GIOVEDI, VENERDI]:
        await db.menus.update_one(
            {"day_of_week": menu["day_of_week"]},
            {"$set": {**menu, "updated_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
        print(f"✓ Updated day {menu['day_of_week']}: {menu['title']['it']}")


asyncio.run(main())
