"""Seed data for menus and admin user. Menus indexed by ISO weekday: 0=Mon ... 6=Sun."""
from typing import Dict, List

# Helper: allergen codes used across items.
# G=glutine, L=latte, U=uova, P=pesce, C=crostacei, M=molluschi, S=sedano, So=soia, Sf=solfiti, Sm=senape, Se=sesamo, A=arachidi, Fg=frutta a guscio, Lu=lupino

WEEK_MENUS: Dict[int, Dict] = {
    0: {  # Lunedì
        "title": {"it": "Cena del lunedì", "en": "Monday dinner", "de": "Montag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "lun-a1", "name": {"it": "Antipasto misto toscano", "en": "Tuscan mixed appetizer", "de": "Toskanische gemischte Vorspeise"}, "allergens": ["G", "L", "Sf"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "lun-p1", "name": {"it": "Calamarata agli scampi*", "en": "Calamarata with scampi*", "de": "Calamarata mit Scampi*"}, "allergens": ["G", "C", "U"]},
                {"id": "lun-p2", "name": {"it": "Parmigiana di melanzane", "en": "Eggplant parmigiana", "de": "Auberginen-Parmigiana"}, "allergens": ["L", "U"]},
                {"id": "lun-p3", "name": {"it": "Zuppa di cipolla", "en": "Onion soup", "de": "Zwiebelsuppe"}, "allergens": ["G", "L"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "lun-s1", "name": {"it": "Suprema di merluzzo scottato in padella", "en": "Pan-seared cod supreme", "de": "Gebratenes Kabeljaufilet"}, "allergens": ["P"]},
                {"id": "lun-s2", "name": {"it": "Angus alla griglia con erbe aromatiche", "en": "Grilled Angus with herbs", "de": "Gegrilltes Angus mit Kräutern"}, "allergens": [], "cooking": {
                    "required": True,
                    "options": [
                        {"value": "rare", "label": {"it": "Al sangue", "en": "Rare", "de": "Blutig"}},
                        {"value": "medium", "label": {"it": "Media", "en": "Medium", "de": "Medium"}},
                        {"value": "well_done", "label": {"it": "Ben cotto", "en": "Well done", "de": "Durchgebraten"}},
                    ]
                }},
                {"id": "lun-s3", "name": {"it": "Chips di pollo con salsa aioli", "en": "Chicken chips with aioli sauce", "de": "Hähnchen-Chips mit Aioli"}, "allergens": ["G", "U"]},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "lun-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "lun-c2", "name": {"it": "Purè di patate", "en": "Mashed potatoes", "de": "Kartoffelpüree"}, "allergens": ["L"]},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "lun-d1", "name": {"it": "Budino di ricotta", "en": "Ricotta pudding", "de": "Ricotta-Pudding"}, "allergens": ["L", "U"]},
                {"id": "lun-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    1: {  # Martedì
        "title": {"it": "Cena del martedì", "en": "Tuesday dinner", "de": "Dienstag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "mar-a1", "name": {"it": "Zucchine ripiene", "en": "Stuffed zucchini", "de": "Gefüllte Zucchini"}, "allergens": ["L", "U"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "mar-p1", "name": {"it": "Spaghetti alle vongole", "en": "Spaghetti with clams", "de": "Spaghetti mit Venusmuscheln"}, "allergens": ["G", "M"]},
                {"id": "mar-p2", "name": {"it": "Rosette di pasta fresca ricotta e spinaci", "en": "Fresh pasta rosettes with ricotta and spinach", "de": "Frische Nudelrosetten mit Ricotta und Spinat"}, "allergens": ["G", "L", "U"]},
                {"id": "mar-p3", "name": {"it": "Vellutata di piselli con gamberi*", "en": "Pea velouté with prawns*", "de": "Erbsensuppe mit Garnelen*"}, "allergens": ["C", "L"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "mar-s1", "name": {"it": "Ricciola* alla griglia", "en": "Grilled amberjack*", "de": "Gegrillte Bernsteinmakrele*"}, "allergens": ["P"]},
                {"id": "mar-s2", "name": {"it": "Costine di agnello impanate con erbe aromatiche", "en": "Breaded lamb ribs with herbs", "de": "Panierte Lammrippchen mit Kräutern"}, "allergens": ["G", "U"]},
                {"id": "mar-s3", "name": {"it": "Arista porchettata alla crudaiola", "en": "Porchetta-style roast pork", "de": "Schweinebraten nach Porchetta-Art"}, "allergens": []},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "mar-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "mar-c2", "name": {"it": "Peperoni ripassati con olive e pane gratinato", "en": "Sautéed peppers with olives and gratin bread", "de": "Geschmorte Paprika mit Oliven und Brotgratin"}, "allergens": ["G"]},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "mar-d1", "name": {"it": "Delizia al limone", "en": "Lemon delight", "de": "Zitronen-Köstlichkeit"}, "allergens": ["G", "L", "U"]},
                {"id": "mar-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    2: {  # Mercoledì - placeholder
        "title": {"it": "Cena del mercoledì", "en": "Wednesday dinner", "de": "Mittwoch Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "mer-a1", "name": {"it": "Bruschette miste", "en": "Mixed bruschetta", "de": "Gemischte Bruschetta"}, "allergens": ["G"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "mer-p1", "name": {"it": "Linguine allo scoglio*", "en": "Seafood linguine*", "de": "Linguine mit Meeresfrüchten*"}, "allergens": ["G", "C", "M"]},
                {"id": "mer-p2", "name": {"it": "Risotto ai funghi porcini", "en": "Porcini mushroom risotto", "de": "Risotto mit Steinpilzen"}, "allergens": ["L"]},
                {"id": "mer-p3", "name": {"it": "Pasta e fagioli", "en": "Pasta and bean soup", "de": "Pasta und Bohnensuppe"}, "allergens": ["G", "S"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "mer-s1", "name": {"it": "Orata al forno con patate", "en": "Baked sea bream with potatoes", "de": "Ofen-Dorade mit Kartoffeln"}, "allergens": ["P"]},
                {"id": "mer-s2", "name": {"it": "Tagliata di manzo con rucola e grana", "en": "Beef tagliata with rocket and parmesan", "de": "Rinder-Tagliata mit Rucola und Parmesan"}, "allergens": ["L"]},
                {"id": "mer-s3", "name": {"it": "Frittata con verdure", "en": "Vegetable frittata", "de": "Gemüsefrittata"}, "allergens": ["U", "L"]},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "mer-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "mer-c2", "name": {"it": "Verdure grigliate", "en": "Grilled vegetables", "de": "Gegrilltes Gemüse"}, "allergens": []},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "mer-d1", "name": {"it": "Panna cotta ai frutti di bosco", "en": "Panna cotta with berries", "de": "Panna Cotta mit Beeren"}, "allergens": ["L"]},
                {"id": "mer-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    3: {  # Giovedì - placeholder
        "title": {"it": "Cena del giovedì", "en": "Thursday dinner", "de": "Donnerstag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "gio-a1", "name": {"it": "Carpaccio di polpo*", "en": "Octopus carpaccio*", "de": "Oktopus-Carpaccio*"}, "allergens": ["M"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "gio-p1", "name": {"it": "Trofie al pesto genovese", "en": "Trofie with Genovese pesto", "de": "Trofie mit Genueser Pesto"}, "allergens": ["G", "L", "Fg"]},
                {"id": "gio-p2", "name": {"it": "Tagliolini all'astice*", "en": "Tagliolini with lobster*", "de": "Tagliolini mit Hummer*"}, "allergens": ["G", "C", "U"]},
                {"id": "gio-p3", "name": {"it": "Minestrone di verdure", "en": "Vegetable minestrone", "de": "Gemüseminestrone"}, "allergens": ["S"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "gio-s1", "name": {"it": "Filetto di branzino in crosta", "en": "Sea bass fillet in crust", "de": "Wolfsbarschfilet in Kruste"}, "allergens": ["P", "G"]},
                {"id": "gio-s2", "name": {"it": "Pollo alla cacciatora", "en": "Hunter-style chicken", "de": "Jägerart Hähnchen"}, "allergens": ["S"]},
                {"id": "gio-s3", "name": {"it": "Caprese con mozzarella di bufala", "en": "Buffalo mozzarella Caprese", "de": "Caprese mit Büffelmozzarella"}, "allergens": ["L"]},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "gio-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "gio-c2", "name": {"it": "Patate al rosmarino", "en": "Rosemary potatoes", "de": "Rosmarin-Kartoffeln"}, "allergens": []},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "gio-d1", "name": {"it": "Cantucci e vin santo", "en": "Cantucci and vin santo", "de": "Cantucci und Vin Santo"}, "allergens": ["G", "U", "Fg", "Sf"]},
                {"id": "gio-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    4: {  # Venerdì - placeholder
        "title": {"it": "Cena del venerdì", "en": "Friday dinner", "de": "Freitag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "ven-a1", "name": {"it": "Tartare di tonno*", "en": "Tuna tartare*", "de": "Thunfisch-Tatar*"}, "allergens": ["P", "Se"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "ven-p1", "name": {"it": "Paccheri alla pescatora*", "en": "Paccheri fisherman's style*", "de": "Paccheri nach Fischerart*"}, "allergens": ["G", "C", "M"]},
                {"id": "ven-p2", "name": {"it": "Gnocchi al pomodoro e basilico", "en": "Gnocchi with tomato and basil", "de": "Gnocchi mit Tomate und Basilikum"}, "allergens": ["G", "U"]},
                {"id": "ven-p3", "name": {"it": "Crema di zucca con crostini", "en": "Pumpkin cream with croutons", "de": "Kürbiscremesuppe mit Croutons"}, "allergens": ["G", "L"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "ven-s1", "name": {"it": "Frittura mista dell'Elba*", "en": "Elba mixed fried fish*", "de": "Elba gemischte Fischplatte*"}, "allergens": ["P", "C", "M", "G"]},
                {"id": "ven-s2", "name": {"it": "Scaloppine al limone", "en": "Veal scallopine with lemon", "de": "Kalbsschnitzel mit Zitrone"}, "allergens": ["G", "L"]},
                {"id": "ven-s3", "name": {"it": "Insalatona con pollo grigliato", "en": "Big salad with grilled chicken", "de": "Großer Salat mit Grillhähnchen"}, "allergens": []},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "ven-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "ven-c2", "name": {"it": "Fagiolini all'olio", "en": "Green beans with oil", "de": "Grüne Bohnen mit Öl"}, "allergens": []},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "ven-d1", "name": {"it": "Tortino al cioccolato", "en": "Chocolate lava cake", "de": "Schoko-Lava-Kuchen"}, "allergens": ["G", "L", "U", "So"]},
                {"id": "ven-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    5: {  # Sabato
        "title": {"it": "Cena del sabato", "en": "Saturday dinner", "de": "Samstag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "sab-a1", "name": {"it": "Involtino di pesce spada* e melanzane", "en": "Swordfish* and eggplant roulade", "de": "Schwertfisch*- und Auberginen-Roulade"}, "allergens": ["P"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "sab-p1", "name": {"it": "Gnocchetti di patate ai frutti di mare freschi", "en": "Potato gnocchetti with fresh seafood", "de": "Kartoffel-Gnocchetti mit frischen Meeresfrüchten"}, "allergens": ["G", "C", "M"]},
                {"id": "sab-p2", "name": {"it": "Lasagne classiche alla bolognese", "en": "Classic lasagna Bolognese", "de": "Klassische Lasagne Bolognese"}, "allergens": ["G", "L", "U"]},
                {"id": "sab-p3", "name": {"it": "Insalata di farro", "en": "Spelt salad", "de": "Dinkelsalat"}, "allergens": ["G"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "sab-s1", "name": {"it": "Zuppetta di moscardini* all'Elbana", "en": "Elba-style musky octopus stew*", "de": "Elba-Tintenfischeintopf*"}, "allergens": ["M"]},
                {"id": "sab-s2", "name": {"it": "Nodino di vitello alla griglia", "en": "Grilled veal chop", "de": "Gegrilltes Kalbskotelett"}, "allergens": []},
                {"id": "sab-s3", "name": {"it": "Selezione di formaggi", "en": "Cheese selection", "de": "Käseauswahl"}, "allergens": ["L"]},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "sab-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "sab-c2", "name": {"it": "Pomodori gratinati", "en": "Gratin tomatoes", "de": "Tomaten-Gratin"}, "allergens": ["G"]},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "sab-d1", "name": {"it": "Cheesecake alla fragola", "en": "Strawberry cheesecake", "de": "Erdbeer-Käsekuchen"}, "allergens": ["G", "L", "U"]},
                {"id": "sab-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
    6: {  # Domenica
        "title": {"it": "Cena della domenica", "en": "Sunday dinner", "de": "Sonntag Abendessen"},
        "categories": [
            {"key": "antipasto", "title": {"it": "Antipasto", "en": "Starter", "de": "Vorspeise"}, "items": [
                {"id": "dom-a1", "name": {"it": "Pomodori ripieni con gamberi", "en": "Tomatoes stuffed with prawns", "de": "Mit Garnelen gefüllte Tomaten"}, "allergens": ["C"]},
            ]},
            {"key": "primi", "title": {"it": "Primi", "en": "First courses", "de": "Erste Gänge"}, "items": [
                {"id": "dom-p1", "name": {"it": "Raviolo di mare al branzino", "en": "Sea bass seafood ravioli", "de": "Wolfsbarsch-Meeresfrüchte-Ravioli"}, "allergens": ["G", "P", "U", "L"]},
                {"id": "dom-p2", "name": {"it": "Penne all'arrabbiata", "en": "Penne all'arrabbiata", "de": "Penne all'arrabbiata"}, "allergens": ["G"]},
                {"id": "dom-p3", "name": {"it": "Zuppa Toscana con crostone di pane", "en": "Tuscan soup with bread crouton", "de": "Toskanische Suppe mit Brotcrouton"}, "allergens": ["G", "S"]},
            ]},
            {"key": "secondi", "title": {"it": "Secondi", "en": "Main courses", "de": "Hauptgerichte"}, "items": [
                {"id": "dom-s1", "name": {"it": "Fish and chips del nostro mare", "en": "Local fish and chips", "de": "Fish and Chips von der Küste"}, "allergens": ["P", "G"]},
                {"id": "dom-s2", "name": {"it": "Cinghiale all'Elbana", "en": "Elba-style wild boar", "de": "Wildschwein nach Elba-Art"}, "allergens": ["S", "Sf"]},
                {"id": "dom-s3", "name": {"it": "Prosciutto di Parma e melone", "en": "Parma ham and melon", "de": "Parmaschinken mit Melone"}, "allergens": []},
            ]},
            {"key": "contorni", "title": {"it": "Contorni", "en": "Sides", "de": "Beilagen"}, "items": [
                {"id": "dom-c1", "name": {"it": "Insalata mista", "en": "Mixed salad", "de": "Gemischter Salat"}, "allergens": []},
                {"id": "dom-c2", "name": {"it": "Patate fritte*", "en": "French fries*", "de": "Pommes frites*"}, "allergens": []},
            ]},
            {"key": "dolce", "title": {"it": "Dolce o Frutta Fresca", "en": "Dessert or Fresh Fruit", "de": "Dessert oder frisches Obst"}, "items": [
                {"id": "dom-d1", "name": {"it": "Tiramisù", "en": "Tiramisu", "de": "Tiramisu"}, "allergens": ["G", "L", "U"]},
                {"id": "dom-d2", "name": {"it": "Frutta fresca", "en": "Fresh fruit", "de": "Frisches Obst"}, "allergens": []},
            ]},
        ],
    },
}

ALLERGEN_LEGEND: List[Dict] = [
    {"code": "A", "it": "Arachidi", "en": "Peanuts", "de": "Erdnüsse"},
    {"code": "C", "it": "Crostacei", "en": "Crustaceans", "de": "Krebstiere"},
    {"code": "Fg", "it": "Frutta a guscio", "en": "Nuts", "de": "Nüsse"},
    {"code": "G", "it": "Glutine", "en": "Gluten", "de": "Gluten"},
    {"code": "L", "it": "Latte", "en": "Milk", "de": "Milch"},
    {"code": "Lu", "it": "Lupino", "en": "Lupin", "de": "Lupine"},
    {"code": "M", "it": "Molluschi", "en": "Molluscs", "de": "Weichtiere"},
    {"code": "Sm", "it": "Senape", "en": "Mustard", "de": "Senf"},
    {"code": "P", "it": "Pesce", "en": "Fish", "de": "Fisch"},
    {"code": "S", "it": "Sedano", "en": "Celery", "de": "Sellerie"},
    {"code": "Se", "it": "Semi di sesamo", "en": "Sesame seeds", "de": "Sesamsamen"},
    {"code": "Sf", "it": "Anidride solforosa e solfiti", "en": "Sulphites", "de": "Schwefeldioxid und Sulfate"},
    {"code": "So", "it": "Soia", "en": "Soy", "de": "Soja"},
    {"code": "U", "it": "Uova", "en": "Eggs", "de": "Eier"},
]

FROZEN_NOTE = {
    "it": "In assenza di prodotto fresco, alcuni alimenti potrebbero essere stati sottoposti a congelamento o surgelati all'origine per garantirne qualità e sicurezza.",
    "en": "In the absence of fresh products, some ingredients may have been frozen or deep-frozen at source to ensure quality and safety.",
    "de": "Falls keine frischen Produkte verfügbar sind, können einige Zutaten zur Sicherung von Qualität und Sicherheit eingefroren oder tiefgekühlt worden sein.",
}
