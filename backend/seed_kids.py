"""Kids menu - always available regardless of day of week."""
from typing import Dict

KIDS_MENU: Dict = {
    "title": {"it": "Menu Bambini", "en": "Kids menu", "de": "Kindermenü"},
    "categories": [
        {
            "key": "kids_primi",
            "title": {"it": "Primi Piatti", "en": "First courses", "de": "Erste Gänge"},
            "items": [
                {"id": "kid-p1", "name": {"it": "Pasta al pomodoro", "en": "Pasta with tomato sauce", "de": "Nudeln mit Tomatensauce"}, "allergens": ["G"]},
                {"id": "kid-p2", "name": {"it": "Pasta al ragù", "en": "Pasta with meat sauce", "de": "Nudeln mit Fleischsauce"}, "allergens": ["G", "S"]},
                {"id": "kid-p3", "name": {"it": "Pasta al pesto", "en": "Pasta with pesto", "de": "Nudeln mit Pesto"}, "allergens": ["G", "L", "Fg"]},
                {"id": "kid-p4", "name": {"it": "Pasta in bianco", "en": "Plain pasta", "de": "Nudeln natur"}, "allergens": ["G"]},
                {"id": "kid-p5", "name": {"it": "Pasta burro e parmigiano", "en": "Pasta with butter and parmesan", "de": "Nudeln mit Butter und Parmesan"}, "allergens": ["G", "L"]},
                {"id": "kid-p6", "name": {"it": "Pastina in brodo", "en": "Tiny pasta in broth", "de": "Nudelchen in Brühe"}, "allergens": ["G", "S"]},
                {"id": "kid-p7", "name": {"it": "Brodo vegetale", "en": "Vegetable broth", "de": "Gemüsebrühe"}, "allergens": ["S"]},
                {"id": "kid-p8", "name": {"it": "Passato di verdure", "en": "Vegetable purée soup", "de": "Gemüsepüreesuppe"}, "allergens": ["S"]},
            ],
        },
        {
            "key": "kids_secondi",
            "title": {"it": "Secondi Piatti", "en": "Main courses", "de": "Hauptgerichte"},
            "items": [
                {"id": "kid-s1", "name": {"it": "Petto di pollo alla piastra", "en": "Grilled chicken breast", "de": "Hähnchenbrust vom Grill"}, "allergens": []},
                {"id": "kid-s2", "name": {"it": "Fettina di carne", "en": "Veal slice", "de": "Kalbsschnitzel"}, "allergens": []},
                {"id": "kid-s3", "name": {"it": "Filetto di pesce", "en": "Fish fillet", "de": "Fischfilet"}, "allergens": ["P"]},
                {"id": "kid-s4", "name": {"it": "Hamburger", "en": "Hamburger", "de": "Hamburger"}, "allergens": ["G"]},
            ],
        },
        {
            "key": "kids_freddi",
            "title": {"it": "Piatti Freddi", "en": "Cold dishes", "de": "Kalte Gerichte"},
            "items": [
                {"id": "kid-f1", "name": {"it": "Piatto di prosciutto cotto e formaggio", "en": "Cooked ham and cheese plate", "de": "Kochschinken- und Käseplatte"}, "allergens": ["L"]},
                {"id": "kid-f2", "name": {"it": "Piatto di prosciutto crudo e formaggio", "en": "Cured ham and cheese plate", "de": "Rohschinken- und Käseplatte"}, "allergens": ["L"]},
            ],
        },
    ],
}
