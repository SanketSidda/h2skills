"""Seed data for the two Stage 1 demo vendor personas."""

from copy import deepcopy


SEED_VENDORS = {
    "chai-and-crumb": {
        "id": "chai-and-crumb",
        "name": "Chai & Crumb",
        "owner": "Priya",
        "category": "Neighborhood Café",
        "neighborhood": "Indiranagar 12th Main",
        "hours": "8:00 AM – 9:30 PM",
        "primary_goal": "Fill slow weekday afternoons (2:00–5:00 PM)",
        "preferred_channels": ["WhatsApp", "Instagram", "Google Maps"],
        "products": [
            {
                "id": "p-chai-bun",
                "name": "Masala Chai + Bun Maska",
                "price": 149,
                "description": "Hot cardamom masala chai paired with toasted buttered bun maska.",
            },
            {
                "id": "p-filter-coffee",
                "name": "South Indian Filter Coffee",
                "price": 99,
                "description": "Freshly brewed decoction with frothy milk in a brass davara.",
            },
            {
                "id": "p-croissant",
                "name": "Butter Croissant",
                "price": 135,
                "description": "Flaky, baked-in-house French butter croissant served warm.",
            },
        ],
        "campaigns": [
            {
                "id": "camp-rainy-chai",
                "title": "Rainy-Day Chai + Bun Maska",
                "channel": "WhatsApp",
                "offer": "₹149 Combo from 2–5 PM",
                "status": "Active",
                "metrics": {
                    "views": 420,
                    "clicks": 68,
                    "redemptions": 24,
                },
            },
            {
                "id": "camp-morning-coffee",
                "title": "Morning Filter Coffee Rush",
                "channel": "Instagram",
                "offer": "Free cookie with any coffee before 10 AM",
                "status": "Completed",
                "metrics": {
                    "views": 610,
                    "clicks": 41,
                    "redemptions": 12,
                },
            },
        ],
    },
    "oven-and-oat": {
        "id": "oven-and-oat",
        "name": "Oven & Oat",
        "owner": "Rohan",
        "category": "Home Bakery",
        "neighborhood": "Koramangala 4th Block",
        "hours": "Thu–Sun Pre-Orders (Pickup 4:00–8:00 PM)",
        "primary_goal": "Sell out 20 weekend brownie boxes before Friday 8:00 PM",
        "preferred_channels": ["WhatsApp", "Instagram"],
        "products": [
            {
                "id": "p-brownie-box",
                "name": "Dark Chocolate Fudge Brownie Box (6 pcs)",
                "price": 480,
                "description": "Rich 70% dark chocolate crinkle-top brownies baked in small batches.",
            },
            {
                "id": "p-sourdough",
                "name": "Country Sourdough Loaf",
                "price": 260,
                "description": "36-hour cold-fermented crusty loaf with a tender, airy crumb.",
            },
            {
                "id": "p-hamper",
                "name": "Weekend Treat Hamper",
                "price": 750,
                "description": "Assorted brownies, sea-salt cookies, and mini loaf for gifting.",
            },
        ],
        "campaigns": [
            {
                "id": "camp-weekend-brownies",
                "title": "Friday Pre-Order: 20 Brownie Boxes",
                "channel": "WhatsApp",
                "offer": "₹50 off when ordering 2 boxes before Friday 6 PM",
                "status": "Active",
                "metrics": {
                    "views": 310,
                    "clicks": 84,
                    "redemptions": 19,
                },
            },
            {
                "id": "camp-sourdough-drop",
                "title": "Saturday Sourdough Drop",
                "channel": "Instagram",
                "offer": "Complimentary garlic herb butter with every loaf",
                "status": "Completed",
                "metrics": {
                    "views": 490,
                    "clicks": 37,
                    "redemptions": 11,
                },
            },
        ],
    },
}


def get_initial_vendors():
    """Return a deep copy of seeded vendor data for in-memory or Firestore initialization."""
    return deepcopy(SEED_VENDORS)
