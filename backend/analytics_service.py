"""Python analytics & chart generation using matplotlib (Agg backend)."""

import io
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def _build_customer_segments(vendor):
    category = (vendor.get("category") or "").lower()
    products = vendor.get("products") or []
    top_item = products[0]["name"] if products else "your house special"
    second_item = products[1]["name"] if len(products) > 1 else top_item

    if "bakery" in category or "bake" in category:
        return [
            {
                "name": "Weekend Families & Hosts",
                "share_pct": 46,
                "why_they_buy": "Pick up shareable boxes for Friday/Saturday get-togethers.",
                "best_offer_type": "2-box bundle discount",
                "suggested_offer": f"Weekend Family Pack: ₹50 off when ordering 2 of {top_item}",
            },
            {
                "name": "Neighborhood Foodies",
                "share_pct": 34,
                "why_they_buy": "Love small-batch bakes and limited weekend drops.",
                "best_offer_type": "Complimentary add-on",
                "suggested_offer": f"Fresh Saturday Drop: Free butter dip with every {second_item}",
            },
            {
                "name": "Office Gifting Groups",
                "share_pct": 20,
                "why_they_buy": "Order ahead on WhatsApp for team birthdays and Fridays.",
                "best_offer_type": "Pre-order perk",
                "suggested_offer": f"Friday Office Treat: Pre-order {top_item} by Thu 6 PM for free delivery",
            },
        ]

    return [
        {
            "name": "College Students Nearby",
            "share_pct": 44,
            "why_they_buy": "Look for affordable afternoon combos between classes.",
            "best_offer_type": "Pocket-friendly combo",
            "suggested_offer": f"Student Afternoon Deal: {top_item} combo under ₹150 (2–5 PM)",
        },
        {
            "name": "Afternoon Remote Workers",
            "share_pct": 36,
            "why_they_buy": "Need a cozy 2-hour workspace with good coffee and snacks.",
            "best_offer_type": "Work-from-café perk",
            "suggested_offer": f"Work & Sip: Free Wi-Fi + {second_item} refill perk (2–5 PM)",
        },
        {
            "name": "Evening Walk-In Regulars",
            "share_pct": 20,
            "why_they_buy": "Drop by on evening walks when the weather cools down.",
            "best_offer_type": "Bring-a-friend deal",
            "suggested_offer": f"Evening Walk-In: Buy 2 {top_item} and get 15% off today",
        },
    ]


def compute_analytics_summary(vendor):
    """Compute plain-English analytics and customer segment shares."""
    campaigns = vendor.get("campaigns") or []
    totals = {"views": 0, "clicks": 0, "redemptions": 0}
    by_channel = {}

    for camp in campaigns:
        ch = camp.get("channel") or "WhatsApp"
        metrics = camp.get("metrics") or {}
        v = int(metrics.get("views", 0))
        c = int(metrics.get("clicks", 0))
        r = int(metrics.get("redemptions", 0))
        totals["views"] += v
        totals["clicks"] += c
        totals["redemptions"] += r

        if ch not in by_channel:
            by_channel[ch] = {"channel": ch, "views": 0, "clicks": 0, "redemptions": 0}
        by_channel[ch]["views"] += v
        by_channel[ch]["clicks"] += c
        by_channel[ch]["redemptions"] += r

    channels_list = list(by_channel.values())
    if not channels_list:
        channels_list = [
            {"channel": "WhatsApp", "views": 0, "clicks": 0, "redemptions": 0},
            {"channel": "Instagram", "views": 0, "clicks": 0, "redemptions": 0},
        ]

    top_channel_entry = max(
        channels_list, key=lambda item: (item["redemptions"], item["clicks"])
    )
    top_channel = top_channel_entry["channel"]

    taps_per_100 = (
        round((totals["clicks"] / totals["views"]) * 100)
        if totals["views"] > 0
        else 0
    )
    deals_per_100_taps = (
        round((totals["redemptions"] / totals["clicks"]) * 100)
        if totals["clicks"] > 0
        else 0
    )

    if totals["views"] > 0:
        plain_english = (
            f"Out of 100 people who saw your posts, {taps_per_100} tapped to check the deal — "
            f"and {top_channel} brought in the most redemptions."
        )
    else:
        plain_english = "No campaign results yet. Launch your first promo to see what brings people in."

    return {
        "totals": totals,
        "by_channel": channels_list,
        "top_channel": top_channel,
        "taps_per_100_viewers": taps_per_100,
        "deals_per_100_taps": deals_per_100_taps,
        "plain_english_summary": plain_english,
        "customer_segments": _build_customer_segments(vendor),
    }


def generate_analytics_chart_png(vendor):
    """Render an emerald/stone-themed matplotlib PNG chart of Views, Clicks, Redemptions."""
    summary = compute_analytics_summary(vendor)
    channels = summary["by_channel"]

    labels = [c["channel"] for c in channels]
    views = [c["views"] for c in channels]
    clicks = [c["clicks"] for c in channels]
    redemptions = [c["redemptions"] for c in channels]

    fig, ax = plt.subplots(figsize=(6.2, 3.4), dpi=180)
    fig.patch.set_facecolor("#ffffff")
    ax.set_facecolor("#fafaf9")  # stone-50

    x = list(range(len(labels)))
    width = 0.25

    bars_v = ax.bar(
        [i - width for i in x],
        views,
        width=width,
        label="Views",
        color="#d6d3d1",  # stone-300
        edgecolor="#a8a29e",
        linewidth=0.6,
    )
    bars_c = ax.bar(
        x,
        clicks,
        width=width,
        label="Clicks",
        color="#34d399",  # emerald-400
    )
    bars_r = ax.bar(
        [i + width for i in x],
        redemptions,
        width=width,
        label="Deals Used",
        color="#059669",  # emerald-600
    )

    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=9, fontweight="bold", color="#292524")
    ax.tick_params(axis="y", labelsize=8, colors="#78716c")
    ax.set_title(
        f"{vendor.get('name', 'Shop')} · Results by Channel",
        fontsize=10.5,
        fontweight="bold",
        color="#1c1917",
        pad=10,
    )

    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color("#e7e5e4")
    ax.spines["bottom"].set_color("#e7e5e4")
    ax.grid(axis="y", linestyle="--", alpha=0.45, color="#d6d3d1")
    ax.set_axisbelow(True)

    max_val = max(views + clicks + redemptions + [10])
    ax.set_ylim(0, max_val * 1.18)

    for bar_group in (bars_v, bars_c, bars_r):
        for bar in bar_group:
            h = bar.get_height()
            ax.annotate(
                f"{int(h)}",
                xy=(bar.get_x() + bar.get_width() / 2, h),
                xytext=(0, 3),
                textcoords="offset points",
                ha="center",
                va="bottom",
                fontsize=7.5,
                fontweight="bold",
                color="#44403c",
            )

    ax.legend(
        frameon=False,
        fontsize=8,
        loc="upper right",
        ncol=3,
    )

    plt.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=180)
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()
