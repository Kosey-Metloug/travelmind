from pathlib import Path

SEED = 42
ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
INTERIM = ROOT / "data" / "interim"
PROCESSED = ROOT / "data" / "processed"
ARTIFACTS = ROOT / "app" / "artifacts"

# Order of the 24 categories in google_review_ratings.csv — verify against the UCI variable table
CATEGORIES = [
    "churches", "resorts", "beaches", "parks", "theatres", "museums", "malls", "zoo",
    "restaurants", "pubs_bars", "local_services", "burger_pizza_shops", "hotels_lodgings",
    "juice_bars", "art_galleries", "dance_clubs", "swimming_pools", "gyms", "bakeries",
    "beauty_spas", "cafes", "view_points", "monuments", "gardens",
]

LIKE_THRESHOLD = 3.5   # "likes this category" for association rules (also test percentile-based)
