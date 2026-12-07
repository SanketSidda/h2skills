"""Database service supporting Supabase (PostgreSQL), Firebase Firestore, and local JSON fallback.

Collections / Tables:
- users: registered vendor accounts (id, name, email, password_hash, vendor_id, created_at)
- vendors: shop profile (id, name, owner, category, neighborhood, hours, primary_goal, preferred_channels, is_demo, created_at)
- products: linked by vendor_id (id, vendor_id, name, price, description)
- week_plan: scheduled & saved promo posts linked by vendor_id (id, vendor_id, day, channel, headline, caption, best_time, posted)
- analytics: channel & campaign metrics linked by vendor_id
- promo_history: log of every promo generated via /api/generate-promo
"""

from datetime import datetime, timezone
import json
import os
import re
import tempfile
import uuid

from seed_data import get_initial_vendors

VENDORS_DB_PATH = (
    os.path.join(tempfile.gettempdir(), "vendors_db.json")
    if os.getenv("VERCEL")
    else os.path.join(os.path.dirname(__file__), "vendors_db.json")
)
COLLECTIONS = ("users", "vendors", "products", "week_plan", "analytics", "promo_history")


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _build_seeded_collections():
    """Normalize seed_data.py into the structured collections."""
    seeded = get_initial_vendors()
    db = {name: {} for name in COLLECTIONS}

    for vid, v in seeded.items():
        db["vendors"][vid] = {
            "id": vid,
            "name": v["name"],
            "owner": v.get("owner", "Owner"),
            "category": v.get("category", "Local Shop"),
            "neighborhood": v.get("neighborhood", ""),
            "hours": v.get("hours", ""),
            "primary_goal": v.get("primary_goal", ""),
            "preferred_channels": v.get("preferred_channels", ["WhatsApp", "Instagram"]),
            "is_demo": True,
            "created_at": _now_iso(),
        }
        for p in v.get("products", []):
            pid = p["id"]
            db["products"][pid] = {
                "id": pid,
                "vendor_id": vid,
                "name": p["name"],
                "price": p["price"],
                "description": p.get("description", ""),
            }
        for c in v.get("campaigns", []):
            cid = c["id"]
            db["analytics"][cid] = {
                "id": cid,
                "vendor_id": vid,
                "title": c["title"],
                "channel": c["channel"],
                "offer": c.get("offer", ""),
                "status": c.get("status", "Active"),
                "metrics": c.get("metrics", {"views": 0, "clicks": 0, "redemptions": 0}),
            }
    return db


class DatabaseService:
    def __init__(self):
        self.supabase = None
        self.firestore_db = None
        self.storage_mode = "local-json"
        self.local_db = _build_seeded_collections()
        self._init_storage()

    def _init_storage(self):
        supa_url = os.getenv("SUPABASE_URL", "").strip()
        supa_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        if supa_url and supa_key:
            try:
                from supabase import create_client

                self.supabase = create_client(supa_url, supa_key)
                self.storage_mode = "supabase"
                self._auto_seed_supabase()
                print("[DB] Connected to Supabase PostgreSQL.")
                return
            except Exception as exc:
                print(f"[DB] Supabase init failed ({exc}); checking next fallback.")
                self.supabase = None
                self.storage_mode = "local-json"

        creds_path = os.getenv("FIREBASE_CREDENTIALS_PATH", "").strip()
        if creds_path and os.path.exists(creds_path):
            try:
                import firebase_admin
                from firebase_admin import credentials, firestore

                if not firebase_admin._apps:
                    cred = credentials.Certificate(creds_path)
                    firebase_admin.initialize_app(cred)
                self.firestore_db = firestore.client()
                self.storage_mode = "firestore"
                self._auto_seed_firestore()
                return
            except Exception as exc:
                print(f"[DB] Firestore init failed ({exc}); using local JSON fallback.")
                self.firestore_db = None
                self.storage_mode = "local-json"
        else:
            print("[DB] Using local JSON fallback (vendors_db.json).")

        self._load_or_seed_local_json()

    def _auto_seed_supabase(self):
        """Seed demo vendors, products, and analytics in Supabase if vendors is empty."""
        res = self.supabase.table("vendors").select("id").limit(1).execute()
        if res.data:
            return
        seeded = _build_seeded_collections()
        if seeded["vendors"]:
            self.supabase.table("vendors").upsert(list(seeded["vendors"].values())).execute()
        if seeded["products"]:
            self.supabase.table("products").upsert(list(seeded["products"].values())).execute()

        # Group analytics rows by vendor_id for (vendor_id PK, data jsonb)
        analytics_by_vendor = {}
        for camp in seeded["analytics"].values():
            analytics_by_vendor.setdefault(camp["vendor_id"], []).append(camp)
        if analytics_by_vendor:
            rows = [{"vendor_id": vid, "data": camps} for vid, camps in analytics_by_vendor.items()]
            self.supabase.table("analytics").upsert(rows).execute()
        print("[DB] Auto-seeded Supabase with chai-and-crumb and oven-and-oat.")

    def _auto_seed_firestore(self):
        """Seed all Firestore collections if vendors collection is empty."""
        existing = list(self.firestore_db.collection("vendors").limit(1).stream())
        if existing:
            return
        seeded = _build_seeded_collections()
        for col_name, docs in seeded.items():
            col_ref = self.firestore_db.collection(col_name)
            for doc_id, doc_data in docs.items():
                col_ref.document(doc_id).set(doc_data)
        print("[DB] Auto-seeded Firestore with chai-and-crumb and oven-and-oat.")

    def _load_or_seed_local_json(self):
        if os.path.exists(VENDORS_DB_PATH):
            try:
                with open(VENDORS_DB_PATH, "r", encoding="utf-8") as fh:
                    loaded = json.load(fh)
                if isinstance(loaded, dict) and "vendors" in loaded:
                    for col in COLLECTIONS:
                        loaded.setdefault(col, {})
                    for demo_id in ("chai-and-crumb", "oven-and-oat"):
                        if demo_id in loaded["vendors"]:
                            loaded["vendors"][demo_id]["is_demo"] = True
                    self.local_db = loaded
                    self._persist_local_json()
                    return
            except Exception as exc:
                print(f"[DB] Failed reading vendors_db.json ({exc}); re-seeding.")
        self._persist_local_json()

    def _persist_local_json(self):
        try:
            with open(VENDORS_DB_PATH, "w", encoding="utf-8") as fh:
                json.dump(self.local_db, fh, indent=2, ensure_ascii=False)
        except Exception as exc:
            print(f"[DB] Failed writing vendors_db.json ({exc}).")

    # ------------------------------------------------------------------
    # Low-level collection helpers
    # ------------------------------------------------------------------
    def _get_doc(self, col_name, doc_id):
        if self.supabase is not None:
            pk = "vendor_id" if col_name == "analytics" else "id"
            res = self.supabase.table(col_name).select("*").eq(pk, doc_id).limit(1).execute()
            return res.data[0] if res.data else None
        if self.firestore_db is not None:
            snap = self.firestore_db.collection(col_name).document(doc_id).get()
            return snap.to_dict() if snap.exists else None
        return self.local_db[col_name].get(doc_id)

    def _set_doc(self, col_name, doc_id, data):
        if self.supabase is not None:
            self.supabase.table(col_name).upsert(data).execute()
            return data
        if self.firestore_db is not None:
            self.firestore_db.collection(col_name).document(doc_id).set(data)
        else:
            self.local_db[col_name][doc_id] = data
            self._persist_local_json()
        return data

    def _delete_doc(self, col_name, doc_id):
        if self.supabase is not None:
            pk = "vendor_id" if col_name == "analytics" else "id"
            self.supabase.table(col_name).delete().eq(pk, doc_id).execute()
            return
        if self.firestore_db is not None:
            self.firestore_db.collection(col_name).document(doc_id).delete()
        else:
            self.local_db[col_name].pop(doc_id, None)
            self._persist_local_json()

    def _query_by_vendor(self, col_name, vendor_id):
        if self.supabase is not None:
            if col_name == "analytics":
                res = (
                    self.supabase.table("analytics")
                    .select("data")
                    .eq("vendor_id", vendor_id)
                    .limit(1)
                    .execute()
                )
                return res.data[0].get("data", []) if res.data else []
            res = self.supabase.table(col_name).select("*").eq("vendor_id", vendor_id).execute()
            return res.data or []
        if self.firestore_db is not None:
            docs = (
                self.firestore_db.collection(col_name)
                .where("vendor_id", "==", vendor_id)
                .stream()
            )
            return [d.to_dict() for d in docs]
        return [
            doc for doc in self.local_db[col_name].values()
            if doc.get("vendor_id") == vendor_id
        ]

    def _count_collection(self, col_name):
        if self.supabase is not None:
            pk = "vendor_id" if col_name == "analytics" else "id"
            res = self.supabase.table(col_name).select(pk, count="exact").execute()
            if res.count is not None:
                return res.count
            return len(res.data or [])
        if self.firestore_db is not None:
            return sum(1 for _ in self.firestore_db.collection(col_name).stream())
        return len(self.local_db[col_name])

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------
    def get_health_stats(self):
        return {
            "storage": self.storage_mode,
            "collections": {name: self._count_collection(name) for name in COLLECTIONS},
        }

    def list_vendors(self, demo_only=False):
        if self.supabase is not None:
            profiles = self.supabase.table("vendors").select("*").execute().data or []
        elif self.firestore_db is not None:
            profiles = [d.to_dict() for d in self.firestore_db.collection("vendors").stream()]
        else:
            profiles = list(self.local_db["vendors"].values())

        if demo_only:
            profiles = [
                p for p in profiles
                if p.get("is_demo") or p.get("id") in ("chai-and-crumb", "oven-and-oat")
            ]
        return [self.get_vendor_full(p["id"]) for p in profiles]

    # ------------------------------------------------------------------
    # Users & Multi-Tenant Onboarding
    # ------------------------------------------------------------------
    @staticmethod
    def sanitize_user(user_doc):
        if not user_doc:
            return None
        return {k: v for k, v in user_doc.items() if k != "password_hash"}

    def get_user_by_email(self, email):
        clean_email = (email or "").strip().lower()
        if not clean_email:
            return None
        if self.supabase is not None:
            res = self.supabase.table("users").select("*").eq("email", clean_email).limit(1).execute()
            return res.data[0] if res.data else None
        if self.firestore_db is not None:
            docs = (
                self.firestore_db.collection("users")
                .where("email", "==", clean_email)
                .limit(1)
                .stream()
            )
            for doc in docs:
                return doc.to_dict()
            return None
        for u in self.local_db["users"].values():
            if u.get("email", "").lower() == clean_email:
                return u
        return None

    def get_user_by_id(self, user_id):
        return self._get_doc("users", user_id)

    def create_user_with_vendor(
        self, name, email, password_hash, shop_name, category, neighborhood
    ):
        clean_email = email.strip().lower()
        user_id = f"usr-{uuid.uuid4().hex[:8]}"
        vendor = self.create_vendor(
            {
                "name": shop_name or f"{name.strip()}'s Shop",
                "owner": name.strip(),
                "category": category or "Neighborhood Shop",
                "neighborhood": neighborhood or "Local Area",
                "hours": "9:00 AM – 8:30 PM",
                "is_demo": False,
            }
        )
        vid = vendor["id"]

        starter_campaigns = [
            {
                "id": f"camp-{uuid.uuid4().hex[:6]}",
                "vendor_id": vid,
                "title": "Welcome Neighborhood Promo",
                "channel": "WhatsApp",
                "offer": "15% off first visit this week",
                "status": "Active",
                "metrics": {"views": 180, "clicks": 32, "redemptions": 11},
            },
            {
                "id": f"camp-{uuid.uuid4().hex[:6]}",
                "vendor_id": vid,
                "title": "Weekend Local Spotlight",
                "channel": "Instagram",
                "offer": "Free add-on on weekend orders",
                "status": "Active",
                "metrics": {"views": 240, "clicks": 21, "redemptions": 6},
            },
        ]
        if self.supabase is not None:
            self.supabase.table("analytics").upsert(
                {"vendor_id": vid, "data": starter_campaigns}
            ).execute()
        else:
            for camp in starter_campaigns:
                self._set_doc("analytics", camp["id"], camp)

        user_doc = {
            "id": user_id,
            "name": name.strip(),
            "email": clean_email,
            "password_hash": password_hash,
            "vendor_id": vid,
            "created_at": _now_iso(),
        }
        self._set_doc("users", user_id, user_doc)
        return self.sanitize_user(user_doc), self.get_vendor_full(vid)

    def get_vendor_full(self, vendor_id):
        profile = self._get_doc("vendors", vendor_id)
        if not profile:
            return None
        return {
            **profile,
            "products": self._query_by_vendor("products", vendor_id),
            "campaigns": self._query_by_vendor("analytics", vendor_id),
            "week_plan": self._query_by_vendor("week_plan", vendor_id),
            "promo_history": self.get_promo_history(vendor_id),
        }

    def create_vendor(self, payload):
        name = (payload.get("name") or "My Local Shop").strip()
        base_slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "shop"
        vendor_id = f"{base_slug}-{uuid.uuid4().hex[:4]}"

        profile = {
            "id": vendor_id,
            "name": name,
            "owner": (payload.get("owner") or "Owner").strip(),
            "category": (payload.get("category") or "Local Shop").strip(),
            "neighborhood": (payload.get("neighborhood") or "Neighborhood").strip(),
            "hours": (payload.get("hours") or "9:00 AM – 8:00 PM").strip(),
            "primary_goal": (payload.get("primary_goal") or "Bring in more neighborhood regulars").strip(),
            "preferred_channels": payload.get("preferred_channels") or ["WhatsApp", "Instagram"],
            "is_demo": bool(payload.get("is_demo", False)),
            "created_at": _now_iso(),
        }
        self._set_doc("vendors", vendor_id, profile)

        for p in payload.get("products") or []:
            pid = p.get("id") or f"item-{uuid.uuid4().hex[:6]}"
            self._set_doc(
                "products",
                pid,
                {
                    "id": pid,
                    "vendor_id": vendor_id,
                    "name": p.get("name", "Item"),
                    "price": p.get("price", 0),
                    "description": p.get("description", ""),
                },
            )
        return self.get_vendor_full(vendor_id)

    def update_vendor(self, vendor_id, payload):
        existing = self._get_doc("vendors", vendor_id)
        if not existing:
            return None

        profile_fields = (
            "name",
            "owner",
            "category",
            "neighborhood",
            "hours",
            "primary_goal",
            "preferred_channels",
        )
        updated_profile = {**existing}
        for key in profile_fields:
            if key in payload:
                updated_profile[key] = payload[key]
        self._set_doc("vendors", vendor_id, updated_profile)

        if "products" in payload and isinstance(payload["products"], list):
            old_products = self._query_by_vendor("products", vendor_id)
            incoming_ids = set()
            for p in payload["products"]:
                pid = p.get("id") or f"item-{uuid.uuid4().hex[:6]}"
                incoming_ids.add(pid)
                self._set_doc(
                    "products",
                    pid,
                    {
                        "id": pid,
                        "vendor_id": vendor_id,
                        "name": p.get("name", ""),
                        "price": p.get("price", 0),
                        "description": p.get("description", ""),
                    },
                )
            for old_p in old_products:
                if old_p["id"] not in incoming_ids:
                    self._delete_doc("products", old_p["id"])

        return self.get_vendor_full(vendor_id)

    # ------------------------------------------------------------------
    # Week Plan CRUD
    # ------------------------------------------------------------------
    def add_week_plan_item(self, vendor_id, item):
        pid = item.get("id") or f"plan-{uuid.uuid4().hex[:6]}"
        entry = {
            "id": pid,
            "vendor_id": vendor_id,
            "day": item.get("day") or "Thu",
            "channel": item.get("channel") or "WhatsApp",
            "headline": item.get("headline") or "",
            "caption": item.get("caption") or "",
            "best_time": item.get("best_time") or "3:30 PM",
            "posted": bool(item.get("posted", False)),
        }
        return self._set_doc("week_plan", pid, entry)

    def update_week_plan_item(self, vendor_id, post_id, payload):
        existing = self._get_doc("week_plan", post_id)
        if existing and existing.get("vendor_id") == vendor_id:
            updated = {**existing, **payload, "id": post_id, "vendor_id": vendor_id}
            self._set_doc("week_plan", post_id, updated)
        return self._query_by_vendor("week_plan", vendor_id)

    def delete_week_plan_item(self, vendor_id, post_id):
        existing = self._get_doc("week_plan", post_id)
        if existing and existing.get("vendor_id") == vendor_id:
            self._delete_doc("week_plan", post_id)
        return self._query_by_vendor("week_plan", vendor_id)

    def add_generated_week_plan(self, vendor_id, posts):
        for p in posts:
            self.add_week_plan_item(vendor_id, p)
        return self._query_by_vendor("week_plan", vendor_id)

    # ------------------------------------------------------------------
    # Promo History
    # ------------------------------------------------------------------
    def log_promo_history(self, vendor_id, offer, tone, channels, posts, ai_mode):
        hid = f"hist-{uuid.uuid4().hex[:8]}"
        first_post = posts[0] if posts else {}
        entry = {
            "id": hid,
            "vendor_id": vendor_id,
            "channel": first_post.get("channel") or (channels[0] if channels else "WhatsApp"),
            "caption": first_post.get("caption") or "",
            "best_time": first_post.get("best_time") or "3:30 PM",
            "cta": offer,
            "offer": offer,
            "tone": tone,
            "channels": channels,
            "posts": posts,
            "ai_mode": ai_mode,
            "created_at": _now_iso(),
        }
        return self._set_doc("promo_history", hid, entry)

    def get_promo_history(self, vendor_id):
        items = self._query_by_vendor("promo_history", vendor_id)
        return sorted(items, key=lambda x: x.get("created_at", ""), reverse=True)
