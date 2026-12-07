"""Comprehensive API & unit tests for MarketMate AI Flask backend."""

import os
import sys
import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import app as flask_app_module  # noqa: E402
import db_service  # noqa: E402


@pytest.fixture()
def client(tmp_path, monkeypatch):
    """Provide an isolated Flask test client backed by a temp JSON database."""
    temp_db_file = tmp_path / "test_vendors_db.json"
    monkeypatch.setattr(db_service, "VENDORS_DB_PATH", str(temp_db_file))
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    monkeypatch.delenv("FIREBASE_CREDENTIALS_PATH", raising=False)

    isolated_db = db_service.DatabaseService()
    monkeypatch.setattr(flask_app_module, "db", isolated_db)
    # Keep AI tests deterministic and fast without requiring external API calls
    monkeypatch.setattr(flask_app_module, "genai_client", None)

    flask_app_module.app.config["TESTING"] = True
    with flask_app_module.app.test_client() as test_client:
        yield test_client


def _register_user(client, name, email, shop_name, category="Cafe", neighborhood="Indiranagar"):
    res = client.post(
        "/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "password123",
            "shop_name": shop_name,
            "category": category,
            "neighborhood": neighborhood,
        },
    )
    return res


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["version"] == "2.0.0"
    assert data["storage"] == "local-json"
    assert data["collections"]["vendors"] == 2
    assert data["collections"]["products"] == 6


def test_public_demo_vendors_accessible_without_auth(client):
    for vid, expected_name in [
        ("chai-and-crumb", "Chai & Crumb"),
        ("oven-and-oat", "Oven & Oat"),
    ]:
        res = client.get(f"/api/vendors/{vid}")
        assert res.status_code == 200
        body = res.get_json()
        assert body["name"] == expected_name
        assert len(body["products"]) >= 3


def test_register_login_and_auth_me(client):
    reg = _register_user(client, "Priya", "priya@cafe.test", "Brew Corner")
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["token"]
    assert reg_data["user"]["email"] == "priya@cafe.test"
    assert "password_hash" not in reg_data["user"]
    assert reg_data["vendor"]["name"] == "Brew Corner"

    # Duplicate email rejected
    dup = _register_user(client, "Priya", "priya@cafe.test", "Another Cafe")
    assert dup.status_code == 409

    # Login succeeds
    login = client.post(
        "/api/auth/login",
        json={"email": "priya@cafe.test", "password": "password123"},
    )
    assert login.status_code == 200
    token = login.get_json()["token"]

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "priya@cafe.test", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # /api/auth/me returns user + shop
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.get_json()["user"]["name"] == "Priya"
    assert me.get_json()["vendor"]["id"] == reg_data["vendor"]["id"]


def test_cross_user_isolation(client):
    u1 = _register_user(client, "Alice", "alice@shop.test", "Alice Studio").get_json()
    u2 = _register_user(client, "Bob", "bob@shop.test", "Bob Bakes").get_json()

    bob_id = u2["vendor"]["id"]

    # Unauthenticated access to private vendor blocked (401)
    assert client.get(f"/api/vendors/{bob_id}").status_code == 401

    # Alice cannot read or edit Bob's shop (403)
    alice_headers = {"Authorization": f"Bearer {u1['token']}"}
    assert client.get(f"/api/vendors/{bob_id}", headers=alice_headers).status_code == 403
    assert (
        client.put(
            f"/api/vendors/{bob_id}",
            headers=alice_headers,
            json={"name": "Hacked"},
        ).status_code
        == 403
    )

    # Bob can access his own shop (200)
    bob_headers = {"Authorization": f"Bearer {u2['token']}"}
    assert client.get(f"/api/vendors/{bob_id}", headers=bob_headers).status_code == 200


def test_vendor_profile_and_product_crud(client):
    u = _register_user(client, "Rohan", "rohan@oat.test", "Rohan Bakes").get_json()
    vid = u["vendor"]["id"]
    headers = {"Authorization": f"Bearer {u['token']}"}

    # Update profile + add two products
    upd = client.put(
        f"/api/vendors/{vid}",
        headers=headers,
        json={
            "neighborhood": "Koramangala 4th Block",
            "products": [
                {"id": "p1", "name": "Fudge Brownie", "price": 180, "description": "Warm dark chocolate"},
                {"id": "p2", "name": "Oat Cookie", "price": 90, "description": "Crisp honey oat"},
            ],
        },
    )
    assert upd.status_code == 200
    data = upd.get_json()
    assert data["neighborhood"] == "Koramangala 4th Block"
    assert len(data["products"]) == 2

    # Edit p1 price and delete p2
    upd2 = client.put(
        f"/api/vendors/{vid}",
        headers=headers,
        json={
            "products": [
                {"id": "p1", "name": "Fudge Brownie", "price": 199, "description": "Warm dark chocolate"},
            ]
        },
    )
    assert upd2.status_code == 200
    products = upd2.get_json()["products"]
    assert len(products) == 1
    assert products[0]["price"] == 199


def test_ai_offer_promo_week_plan_and_analytics_flows(client):
    u = _register_user(client, "Meera", "meera@chai.test", "Meera Chai").get_json()
    vid = u["vendor"]["id"]
    headers = {"Authorization": f"Bearer {u['token']}"}

    # 1. Suggest Audience & Offer
    sug = client.post(
        "/api/suggest-offer",
        headers=headers,
        json={"vendor_id": vid, "product_name": "Masala Chai"},
    )
    assert sug.status_code == 200
    assert len(sug.get_json()["suggestions"]) == 3

    # 2. Generate Promo (including Hinglish & Hindi languages) & check Promo History logging
    gen = client.post(
        "/api/generate-promo",
        headers=headers,
        json={
            "vendor_id": vid,
            "offer": "2-5 PM Chai Combo ₹99",
            "tone": "Warm & Cozy",
            "language": "Hinglish",
            "channels": ["WhatsApp", "Instagram"],
        },
    )
    assert gen.status_code == 200
    gen_data = gen.get_json()
    assert gen_data["language"] == "Hinglish"
    assert len(gen_data["posts"]) == 2
    assert "aaiye" in gen_data["posts"][0]["caption"].lower()

    gen_hi = client.post(
        "/api/generate-promo",
        headers=headers,
        json={
            "vendor_id": vid,
            "offer": "चाय कॉम्बो ₹99",
            "tone": "Warm & Cozy",
            "language": "Hindi",
            "channels": ["WhatsApp"],
        },
    )
    assert gen_hi.status_code == 200
    assert gen_hi.get_json()["language"] == "Hindi"

    hist = client.get(f"/api/vendors/{vid}/promo-history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.get_json()["promo_history"]) == 2

    # 3. Generate Week Plan + toggle Posted + delete item
    wp = client.post(
        f"/api/vendors/{vid}/generate-week-plan",
        headers=headers,
        json={"days": ["Tue", "Thu", "Sat"]},
    )
    assert wp.status_code == 200
    plan_items = wp.get_json()["week_plan"]
    assert len(plan_items) == 3

    first_id = plan_items[0]["id"]
    toggled = client.put(
        f"/api/vendors/{vid}/week-plan/{first_id}",
        headers=headers,
        json={"posted": True},
    )
    assert toggled.status_code == 200
    assert any(p["id"] == first_id and p["posted"] is True for p in toggled.get_json()["week_plan"])

    deleted = client.delete(f"/api/vendors/{vid}/week-plan/{first_id}", headers=headers)
    assert deleted.status_code == 200
    assert len(deleted.get_json()["week_plan"]) == 2

    # 4. Analytics Summary & PNG Chart
    summary = client.get(f"/api/vendors/{vid}/analytics-summary", headers=headers)
    assert summary.status_code == 200
    sum_json = summary.get_json()
    assert sum_json["totals"]["views"] > 0
    assert len(sum_json["customer_segments"]) == 3

    chart = client.get(f"/api/vendors/{vid}/analytics-chart.png?token={u['token']}")
    assert chart.status_code == 200
    assert chart.mimetype == "image/png"
    assert chart.data.startswith(b"\x89PNG")

    # 5. AI Improvement Tips
    imp = client.post(
        "/api/improve-campaign",
        headers=headers,
        json={
            "vendor_id": vid,
            "campaign": {
                "title": "Welcome Promo",
                "channel": "WhatsApp",
                "metrics": {"views": 180, "clicks": 32, "redemptions": 11},
            },
        },
    )
    assert imp.status_code == 200
    assert len(imp.get_json()["tips"]) == 3
