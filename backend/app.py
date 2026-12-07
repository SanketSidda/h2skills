"""Flask backend for MarketMate AI / LocalPromo."""

import json
import os
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from analytics_service import compute_analytics_summary, generate_analytics_chart_png
from db_service import DatabaseService

load_dotenv()

app = Flask(__name__)
CORS(app)

db = DatabaseService()

# ---------------------------------------------------------------------------
# Auth & Multi-User Isolation Setup
# ---------------------------------------------------------------------------
AUTH_SECRET = (
    os.getenv("AUTH_SECRET", "").strip()
    or os.getenv("GEMINI_API_KEY", "").strip()
    or "marketmate-dev-secret-key"
)
token_serializer = URLSafeTimedSerializer(AUTH_SECRET, salt="marketmate-auth")
TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days
PUBLIC_DEMO_IDS = {"chai-and-crumb", "oven-and-oat"}


def _issue_token(user_id):
    return token_serializer.dumps({"uid": user_id})


def _extract_bearer_token():
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return request.args.get("token", "").strip()


def _get_authenticated_user():
    token = _extract_bearer_token()
    if not token:
        return None
    try:
        payload = token_serializer.loads(token, max_age=TOKEN_MAX_AGE_SECONDS)
        uid = payload.get("uid")
        if not uid:
            return None
        return db.get_user_by_id(uid)
    except (BadSignature, SignatureExpired):
        return None


def _authorize_vendor(vendor_id):
    """Ensure demo shops stay public while member shops are isolated by vendor_id."""
    vendor = db.get_vendor_full(vendor_id)
    if not vendor:
        return None, (jsonify({"error": "Vendor not found"}), 404)

    if vendor_id in PUBLIC_DEMO_IDS or vendor.get("is_demo"):
        return vendor, None

    user = _get_authenticated_user()
    if not user:
        return None, (jsonify({"error": "Sign in required to access this shop"}), 401)
    if user.get("vendor_id") != vendor_id:
        return None, (jsonify({"error": "You can only access your own shop"}), 403)
    return vendor, None


# ---------------------------------------------------------------------------
# Gemini Setup: google-genai with gemini-3.5-flash-lite
# ---------------------------------------------------------------------------
GEMINI_MODEL = "gemini-3.5-flash-lite"
gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
genai_client = None

if gemini_api_key:
    try:
        from google import genai

        genai_client = genai.Client(api_key=gemini_api_key)
    except Exception as exc:
        print(f"[AI] Gemini client init failed ({exc}); using demo fallback.")
        genai_client = None


def call_gemini_json(prompt, fallback_payload):
    """Call Gemini for JSON output, or return fallback if key is unset."""
    if genai_client is None:
        return {**fallback_payload, "ai_mode": "fallback"}

    try:
        from google.genai import types

        response = genai_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
        parsed = json.loads(response.text)
        parsed["ai_mode"] = "gemini"
        return parsed
    except Exception as exc:
        return {**fallback_payload, "ai_mode": "fallback", "ai_error": str(exc)}


# ---------------------------------------------------------------------------
# Auth Routes
# ---------------------------------------------------------------------------
@app.route("/api/auth/register", methods=["POST"])
def auth_register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    shop_name = (data.get("shop_name") or "").strip()
    category = (data.get("category") or "Neighborhood Shop").strip()
    neighborhood = (data.get("neighborhood") or "Local Area").strip()

    if not name or not email or not password:
        return jsonify({"error": "Please enter your name, email, and password."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password should be at least 6 characters."}), 400
    if db.get_user_by_email(email):
        return jsonify({"error": "An account with this email already exists."}), 409

    pw_hash = generate_password_hash(password)
    user, vendor = db.create_user_with_vendor(
        name=name,
        email=email,
        password_hash=pw_hash,
        shop_name=shop_name,
        category=category,
        neighborhood=neighborhood,
    )
    token = _issue_token(user["id"])
    return jsonify({"token": token, "user": user, "vendor": vendor}), 201


@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Please enter both email and password."}), 400

    user_doc = db.get_user_by_email(email)
    if not user_doc or not check_password_hash(user_doc.get("password_hash", ""), password):
        return jsonify({"error": "Incorrect email or password."}), 401

    vendor = db.get_vendor_full(user_doc["vendor_id"])
    token = _issue_token(user_doc["id"])
    return jsonify(
        {
            "token": token,
            "user": db.sanitize_user(user_doc),
            "vendor": vendor,
        }
    )


@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user_doc = _get_authenticated_user()
    if not user_doc:
        return jsonify({"error": "Invalid or expired session."}), 401
    vendor = db.get_vendor_full(user_doc["vendor_id"])
    return jsonify({"user": db.sanitize_user(user_doc), "vendor": vendor})


# ---------------------------------------------------------------------------
# Health & Vendor Routes
# ---------------------------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    stats = db.get_health_stats()
    return jsonify(
        {
            "status": "ok",
            "version": "2.0.0",
            "storage": stats["storage"],
            "collections": stats["collections"],
            "ai_configured": genai_client is not None,
            "model": GEMINI_MODEL,
        }
    )


@app.route("/api/vendors", methods=["GET", "POST"])
def vendors_collection():
    user = _get_authenticated_user()
    if request.method == "GET":
        if user:
            vendor = db.get_vendor_full(user["vendor_id"])
            return jsonify([vendor] if vendor else [])
        return jsonify(db.list_vendors(demo_only=True))

    if user:
        return jsonify({"error": "Signed-in members manage their own shop."}), 403

    payload = request.get_json(silent=True) or {}
    payload["is_demo"] = True
    saved = db.create_vendor(payload)
    return jsonify(saved), 201


@app.route("/api/vendors/<vendor_id>", methods=["GET", "PUT"])
def vendor_detail(vendor_id):
    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err

    if request.method == "GET":
        return jsonify(vendor)

    payload = request.get_json(silent=True) or {}
    saved = db.update_vendor(vendor_id, payload)
    return jsonify(saved)


@app.route("/api/vendors/<vendor_id>/week-plan", methods=["POST"])
def add_to_week_plan(vendor_id):
    _, err = _authorize_vendor(vendor_id)
    if err:
        return err
    item = request.get_json(silent=True) or {}
    entry = db.add_week_plan_item(vendor_id, item)
    return jsonify(entry), 201


@app.route("/api/vendors/<vendor_id>/week-plan/<post_id>", methods=["PUT", "DELETE"])
def week_plan_item(vendor_id, post_id):
    _, err = _authorize_vendor(vendor_id)
    if err:
        return err

    if request.method == "DELETE":
        next_plan = db.delete_week_plan_item(vendor_id, post_id)
        return jsonify({"week_plan": next_plan})

    payload = request.get_json(silent=True) or {}
    next_plan = db.update_week_plan_item(vendor_id, post_id, payload)
    return jsonify({"week_plan": next_plan})


@app.route("/api/vendors/<vendor_id>/generate-week-plan", methods=["POST"])
def generate_week_plan(vendor_id):
    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err

    data = request.get_json(silent=True) or {}
    days = data.get("days") or ["Tue", "Thu", "Sat"]
    days = [str(d) for d in days][:3]
    products = vendor.get("products") or []
    product_summary = ", ".join(
        f"{p.get('name')} (₹{p.get('price')})" for p in products[:4]
    ) or "House specials"
    channels = vendor.get("preferred_channels") or ["WhatsApp", "Instagram"]

    prompt = (
        f"Create a simple 3-post weekly promo plan in plain, warm language (zero marketing jargon).\n"
        f"Shop: {vendor.get('name')} ({vendor.get('category')}) in {vendor.get('neighborhood')}.\n"
        f"Products: {product_summary}\n"
        f"Target slow days: {', '.join(days)}\n"
        f"Preferred channels: {', '.join(channels)}\n"
        f"Return JSON with key 'posts': a list of {len(days)} objects, one for each day in {days}, "
        f"each with 'day', 'channel', 'headline', 'caption' (2 short sentences), and 'best_time'."
    )

    fallback_posts = []
    for idx, day in enumerate(days):
        prod = products[idx % len(products)] if products else {"name": "House Special", "price": 149}
        ch = channels[idx % len(channels)]
        fallback_posts.append(
            {
                "day": day,
                "channel": ch,
                "headline": f"{day} Special: {prod.get('name')}",
                "caption": (
                    f"Slow {day} afternoons call for {prod.get('name')} at ₹{prod.get('price')}! "
                    f"Drop by {vendor.get('neighborhood', 'our shop')} and mention this post."
                ),
                "best_time": "3:00 PM" if idx < 2 else "11:30 AM",
            }
        )

    ai_result = call_gemini_json(prompt, {"posts": fallback_posts})
    generated = []
    for idx, p in enumerate(ai_result.get("posts", fallback_posts)):
        generated.append(
            {
                "day": p.get("day") or days[idx % len(days)],
                "channel": p.get("channel") or channels[idx % len(channels)],
                "headline": p.get("headline") or f"{days[idx % len(days)]} Special",
                "caption": p.get("caption") or "",
                "best_time": p.get("best_time") or "3:30 PM",
                "posted": False,
            }
        )

    merged_plan = db.add_generated_week_plan(vendor_id, generated)
    return jsonify(
        {
            "week_plan": merged_plan,
            "generated_count": len(generated),
            "ai_mode": ai_result.get("ai_mode", "fallback"),
        }
    )


@app.route("/api/vendors/<vendor_id>/promo-history", methods=["GET"])
def vendor_promo_history(vendor_id):
    _, err = _authorize_vendor(vendor_id)
    if err:
        return err
    return jsonify({"promo_history": db.get_promo_history(vendor_id)})


@app.route("/api/vendors/<vendor_id>/analytics-summary", methods=["GET"])
def vendor_analytics_summary(vendor_id):
    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err
    return jsonify(compute_analytics_summary(vendor))


@app.route("/api/vendors/<vendor_id>/analytics-chart.png", methods=["GET"])
def vendor_analytics_chart(vendor_id):
    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err
    png_bytes = generate_analytics_chart_png(vendor)
    return Response(
        png_bytes,
        mimetype="image/png",
        headers={"Cache-Control": "no-store"},
    )


# ---------------------------------------------------------------------------
# AI Helper Routes
# ---------------------------------------------------------------------------
@app.route("/api/suggest-offer", methods=["POST"])
def suggest_offer():
    data = request.get_json(silent=True) or {}
    vendor_id = data.get("vendor_id", "chai-and-crumb")
    product_name = data.get("product_name", "House Special")
    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err

    prompt = (
        f"You are a friendly local-shop marketing helper. Avoid marketing jargon.\n"
        f"Shop: {vendor.get('name', 'Local Shop')} ({vendor.get('category', 'Local Business')}) "
        f"in {vendor.get('neighborhood', 'the neighborhood')}.\n"
        f"Product: {product_name}\n"
        f"Return JSON with key 'suggestions': a list of 3 objects, each with "
        f"'customer_group' (plain language, e.g. 'College students nearby'), "
        f"'offer_title' (short deal), and 'why_it_works' (1 short sentence)."
    )

    fallback = {
        "suggestions": [
            {
                "customer_group": "College students & afternoon regulars",
                "offer_title": f"2–5 PM Happy Hour on {product_name}",
                "why_it_works": "Turns quiet afternoon hours into steady word-of-mouth footfall.",
            },
            {
                "customer_group": "Remote workers nearby",
                "offer_title": f"Free Wi-Fi + {product_name} Combo",
                "why_it_works": "Gives solo workers an easy reason to pick your shop over working from home.",
            },
            {
                "customer_group": "Weekend friends & families",
                "offer_title": f"Buy 2 Get 15% Off on {product_name}",
                "why_it_works": "Increases average order size when people drop in together.",
            },
        ]
    }
    return jsonify(call_gemini_json(prompt, fallback))


@app.route("/api/generate-promo", methods=["POST"])
def generate_promo():
    data = request.get_json(silent=True) or {}
    vendor_id = data.get("vendor_id", "chai-and-crumb")
    offer = data.get("offer", "Afternoon special combo")
    tone = data.get("tone", "Warm & Cozy")
    language = (data.get("language") or "English").strip()
    if language not in ("English", "Hinglish", "Hindi"):
        language = "English"
    channels = data.get("channels") or [data.get("channel", "WhatsApp")]
    if isinstance(channels, str):
        channels = [channels]
    shorter = bool(data.get("shorter", False))
    target_caption = (data.get("caption") or "").strip()

    vendor, err = _authorize_vendor(vendor_id)
    if err:
        return err

    length_instruction = (
        f"Make it extra short and punchy (under 22 words). Original caption to shorten: '{target_caption}'. "
        if shorter
        else "Keep each caption friendly, clear, and 2-3 short sentences max. "
    )

    language_instruction = {
        "English": "Write in natural, warm English.",
        "Hinglish": "Write in conversational Hinglish (natural mix of Hindi and English written in Latin script, e.g. 'Aaj shaam chai pe milte hain!').",
        "Hindi": "Write in warm, everyday Hindi using Devanagari script (e.g. 'आज शाम हमारे कैफ़े पर आइए!').",
    }[language]

    prompt = (
        f"Write {len(channels)} ready-to-share local promo post(s), one for each channel: {', '.join(channels)}.\n"
        f"Shop: {vendor.get('name', 'Local Shop')} in {vendor.get('neighborhood', 'your area')}.\n"
        f"Offer: {offer}\nTone: {tone}\nLanguage: {language}. {language_instruction}\n{length_instruction}\n"
        f"Return JSON with key 'posts': a list of {len(channels)} objects, each with "
        f"'channel' (matching the channel), 'headline', 'caption', 'hashtags' (list of 3 strings), and 'best_time'."
    )

    shop_name = vendor.get("name", "our shop")
    area = vendor.get("neighborhood", "the neighborhood")
    fallback_posts = []
    for idx, ch in enumerate(channels):
        if shorter and target_caption:
            short_text = " ".join(target_caption.split()[:16]).rstrip(".,") + " — drop by today!"
            fallback_posts.append(
                {
                    "channel": ch,
                    "headline": f"Quick treat at {shop_name}",
                    "caption": short_text,
                    "hashtags": ["#LocalLove", "#QuickTreat", "#DropBy"],
                    "best_time": "Today at 3:30 PM",
                }
            )
        elif language == "Hinglish":
            fallback_posts.append(
                {
                    "channel": ch,
                    "headline": f"Aaj {shop_name} par khaas offer!",
                    "caption": f"{offer} — aaj hi {area} aaiye aur garma-garam treat enjoy kijiye!",
                    "hashtags": ["#LocalLove", "#DesiVibes", "#AajKaOffer"],
                    "best_time": "Today at 4:00 PM",
                }
            )
        elif language == "Hindi":
            fallback_posts.append(
                {
                    "channel": ch,
                    "headline": f"{shop_name} में आज का खास ऑफर!",
                    "caption": f"{offer} — आज ही {area} आइए और ताज़ा स्वाद का आनंद लीजिए!",
                    "hashtags": ["#लोकलसपोर्ट", "#आजकाऑफर", "#ताज़ास्वाद"],
                    "best_time": "Today at 4:00 PM",
                }
            )
        else:
            fallback_posts.append(
                {
                    "channel": ch,
                    "headline": f"Fresh today at {shop_name}!" if idx == 0 else f"{shop_name} neighborhood deal",
                    "caption": (
                        f"{offer} — swing by {area} while it's fresh and warm!"
                        if idx == 0
                        else f"Treat yourself to {offer}. Show this {ch} post at the counter!"
                    ),
                    "hashtags": ["#LocalLove", "#NeighborhoodTreat", "#FreshDaily"],
                    "best_time": "Today at 3:00 PM" if ch == "WhatsApp" else "Today at 5:30 PM",
                }
            )

    result = call_gemini_json(prompt, {"posts": fallback_posts})
    result["language"] = language
    db.log_promo_history(
        vendor_id=vendor_id,
        offer=offer,
        tone=tone,
        channels=channels,
        posts=result.get("posts", []),
        ai_mode=result.get("ai_mode", "fallback"),
    )
    return jsonify(result)


@app.route("/api/improve-campaign", methods=["POST"])
def improve_campaign():
    data = request.get_json(silent=True) or {}
    vendor_id = data.get("vendor_id")
    if vendor_id:
        _, err = _authorize_vendor(vendor_id)
        if err:
            return err

    campaign = data.get("campaign", {})
    title = campaign.get("title", "Recent Promo")
    channel = campaign.get("channel", "WhatsApp")
    metrics = campaign.get("metrics", {"views": 300, "clicks": 40, "redemptions": 10})

    prompt = (
        f"You are a plain-spoken coach for a small neighborhood shop. No marketing jargon.\n"
        f"Promo: {title} on {channel}\n"
        f"Results: {metrics.get('views', 0)} views, {metrics.get('clicks', 0)} clicks, "
        f"{metrics.get('redemptions', 0)} redemptions.\n"
        f"Return JSON with key 'tips': a list of 3 short, actionable next-step strings."
    )

    fallback = {
        "tips": [
            f"Your {channel} post got strong interest—send a quick reminder 2 hours before your busy window.",
            "Add a clear end time (like 'Valid till 6 PM today') so regulars act right away.",
            "Try pairing your top item with a small add-on to lift weekend redemptions.",
        ]
    }
    return jsonify(call_gemini_json(prompt, fallback))


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
