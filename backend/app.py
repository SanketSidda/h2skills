"""Flask backend for LocalPromo AI."""

import json
import os
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

from analytics_service import compute_analytics_summary, generate_analytics_chart_png
from db_service import DatabaseService

load_dotenv()

app = Flask(__name__)
CORS(app)

db = DatabaseService()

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
# API Routes
# ---------------------------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    stats = db.get_health_stats()
    return jsonify(
        {
            "status": "ok",
            "storage": stats["storage"],
            "collections": stats["collections"],
            "ai_configured": genai_client is not None,
            "model": GEMINI_MODEL,
        }
    )


@app.route("/api/vendors", methods=["GET", "POST"])
def vendors_collection():
    if request.method == "GET":
        return jsonify(db.list_vendors())

    payload = request.get_json(silent=True) or {}
    saved = db.create_vendor(payload)
    return jsonify(saved), 201


@app.route("/api/vendors/<vendor_id>", methods=["GET", "PUT"])
def vendor_detail(vendor_id):
    if request.method == "GET":
        vendor = db.get_vendor_full(vendor_id)
        if not vendor:
            return jsonify({"error": "Vendor not found"}), 404
        return jsonify(vendor)

    payload = request.get_json(silent=True) or {}
    saved = db.update_vendor(vendor_id, payload)
    if not saved:
        return jsonify({"error": "Vendor not found"}), 404
    return jsonify(saved)


@app.route("/api/vendors/<vendor_id>/week-plan", methods=["POST"])
def add_to_week_plan(vendor_id):
    if not db.get_vendor_full(vendor_id):
        return jsonify({"error": "Vendor not found"}), 404
    item = request.get_json(silent=True) or {}
    entry = db.add_week_plan_item(vendor_id, item)
    return jsonify(entry), 201


@app.route("/api/vendors/<vendor_id>/week-plan/<post_id>", methods=["PUT", "DELETE"])
def week_plan_item(vendor_id, post_id):
    if not db.get_vendor_full(vendor_id):
        return jsonify({"error": "Vendor not found"}), 404

    if request.method == "DELETE":
        next_plan = db.delete_week_plan_item(vendor_id, post_id)
        return jsonify({"week_plan": next_plan})

    payload = request.get_json(silent=True) or {}
    next_plan = db.update_week_plan_item(vendor_id, post_id, payload)
    return jsonify({"week_plan": next_plan})


@app.route("/api/vendors/<vendor_id>/generate-week-plan", methods=["POST"])
def generate_week_plan(vendor_id):
    vendor = db.get_vendor_full(vendor_id)
    if not vendor:
        return jsonify({"error": "Vendor not found"}), 404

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
    if not db.get_vendor_full(vendor_id):
        return jsonify({"error": "Vendor not found"}), 404
    return jsonify({"promo_history": db.get_promo_history(vendor_id)})


@app.route("/api/vendors/<vendor_id>/analytics-summary", methods=["GET"])
def vendor_analytics_summary(vendor_id):
    vendor = db.get_vendor_full(vendor_id)
    if not vendor:
        return jsonify({"error": "Vendor not found"}), 404
    return jsonify(compute_analytics_summary(vendor))


@app.route("/api/vendors/<vendor_id>/analytics-chart.png", methods=["GET"])
def vendor_analytics_chart(vendor_id):
    vendor = db.get_vendor_full(vendor_id)
    if not vendor:
        return jsonify({"error": "Vendor not found"}), 404
    png_bytes = generate_analytics_chart_png(vendor)
    return Response(
        png_bytes,
        mimetype="image/png",
        headers={"Cache-Control": "no-store"},
    )


@app.route("/api/suggest-offer", methods=["POST"])
def suggest_offer():
    data = request.get_json(silent=True) or {}
    vendor_id = data.get("vendor_id", "chai-and-crumb")
    product_name = data.get("product_name", "House Special")
    vendor = db.get_vendor_full(vendor_id) or {}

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
    channels = data.get("channels") or [data.get("channel", "WhatsApp")]
    if isinstance(channels, str):
        channels = [channels]
    shorter = bool(data.get("shorter", False))
    target_caption = (data.get("caption") or "").strip()
    vendor = db.get_vendor_full(vendor_id) or {}

    length_instruction = (
        f"Make it extra short and punchy (under 22 words). Original caption to shorten: '{target_caption}'. "
        if shorter
        else "Keep each caption friendly, clear, and 2-3 short sentences max. "
    )

    prompt = (
        f"Write {len(channels)} ready-to-share local promo post(s), one for each channel: {', '.join(channels)}.\n"
        f"Shop: {vendor.get('name', 'Local Shop')} in {vendor.get('neighborhood', 'your area')}.\n"
        f"Offer: {offer}\nTone: {tone}\n{length_instruction}\n"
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
    if db.get_vendor_full(vendor_id):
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
