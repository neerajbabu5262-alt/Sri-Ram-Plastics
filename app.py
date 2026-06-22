import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone

try:
    from flask import Flask, jsonify, redirect, render_template, request, session, url_for  # type: ignore[import]
except ImportError as exc:
    raise ImportError(
        "Flask is required to run this application. Install it with `pip install flask`."
    ) from exc

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "sriram-plastics-local-dev-key-change-in-production")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "sriram1976")

try:
    from flask_cors import CORS  # type: ignore[import]
except ImportError:
    CORS = None

if CORS:
    CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "data", "sriram.db")
IMAGES_DIR = os.path.join(BASE_DIR, "static", "images")

PRODUCT_META = {
    "caps": {
        "name": "Plastic Caps",
        "category": "Household & Industrial",
        "description": "High-quality plastic caps for bottles and containers. Durable, leak-resistant, and available in multiple colors for household and commercial use.",
    },
    "inba": {
        "name": "Inba Containers",
        "category": "Household",
        "description": "Versatile plastic containers designed for everyday storage needs. Strong, lightweight, and built to last.",
    },
    "neeraj": {
        "name": "Neeraj Series",
        "category": "Industrial Grade",
        "description": "Heavy-duty industrial plastic products engineered for large-scale commercial and manufacturing requirements.",
    },
}


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with closing(get_db()) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT,
                address TEXT NOT NULL,
                city TEXT NOT NULL,
                state TEXT NOT NULL,
                pincode TEXT NOT NULL,
                product_name TEXT NOT NULL,
                quantity INTEGER NOT NULL,
                notes TEXT,
                status TEXT DEFAULT 'pending',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
                comment TEXT NOT NULL,
                approved INTEGER DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS contacts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            DELETE FROM reviews WHERE customer_name IN (
                'Ramesh Kumar', 'Priya Traders', 'Madurai Industries', 'Lakshmi Stores'
            )
            """
        )
        conn.commit()


def admin_required(f):
    from functools import wraps

    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get("admin"):
            return redirect(url_for("admin_login"))
        return f(*args, **kwargs)

    return decorated


def load_products():
    products = []
    products_dir = os.path.join(IMAGES_DIR, "products")
    if not os.path.isdir(products_dir):
        return products

    for folder in sorted(os.listdir(products_dir)):
        folder_path = os.path.join(products_dir, folder)
        if not os.path.isdir(folder_path):
            continue

        meta = PRODUCT_META.get(
            folder,
            {
                "name": folder.replace("-", " ").replace("_", " ").title(),
                "category": "Plastic Products",
                "description": "Quality plastic product from Sri Ram Plastics.",
            },
        )

        images = []
        for filename in sorted(os.listdir(folder_path)):
            if filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
                images.append(f"/static/images/products/{folder}/{filename}")

        if images:
            products.append({"id": folder, "images": images, **meta})

    return products


def load_factory_images():
    factory_dir = os.path.join(IMAGES_DIR, "factory")
    if not os.path.isdir(factory_dir):
        return []
    images = []
    for filename in sorted(os.listdir(factory_dir)):
        if filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
            images.append(f"/static/images/factory/{filename}")
    return images


@app.route("/")
def index():
    return render_template(
        "index.html",
        products=load_products(),
        factory_images=load_factory_images(),
    )


@app.route("/api/products")
def api_products():
    return jsonify(load_products())


@app.route("/api/orders", methods=["POST"])
def create_order():
    data = request.get_json(silent=True) or {}

    required = ["customerName", "phone", "address", "city", "state", "pincode", "productName", "quantity"]
    missing = [f for f in required if not str(data.get(f, "")).strip()]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    try:
        quantity = int(data["quantity"])
        if quantity < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Quantity must be a positive number."}), 400

    pincode = str(data["pincode"]).strip()
    if not pincode.isdigit() or len(pincode) != 6:
        return jsonify({"error": "Please enter a valid 6-digit Indian pincode."}), 400

    phone = str(data["phone"]).strip().replace(" ", "")
    if len(phone) < 10:
        return jsonify({"error": "Please enter a valid phone number."}), 400

    now = datetime.now(timezone.utc).isoformat()
    with closing(get_db()) as conn:
        cursor = conn.execute(
            """
            INSERT INTO orders (
                customer_name, phone, email, address, city, state, pincode,
                product_name, quantity, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                data["customerName"].strip(),
                phone,
                (data.get("email") or "").strip(),
                data["address"].strip(),
                data["city"].strip(),
                data["state"].strip(),
                pincode,
                data["productName"].strip(),
                quantity,
                (data.get("notes") or "").strip(),
                now,
            ),
        )
        conn.commit()
        order_id = cursor.lastrowid

    return jsonify({"success": True, "orderId": order_id, "message": "Order placed successfully!"}), 201


@app.route("/api/reviews", methods=["GET"])
def get_reviews():
    with closing(get_db()) as conn:
        rows = conn.execute(
            "SELECT id, customer_name, rating, comment, created_at FROM reviews WHERE approved = 1 ORDER BY id DESC"
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.route("/api/reviews", methods=["POST"])
def create_review():
    data = request.get_json(silent=True) or {}
    name = (data.get("customerName") or "").strip()
    comment = (data.get("comment") or "").strip()

    try:
        rating = int(data.get("rating", 0))
        if rating < 1 or rating > 5:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Rating must be between 1 and 5."}), 400

    if not name or not comment:
        return jsonify({"error": "Name and review comment are required."}), 400

    now = datetime.now(timezone.utc).isoformat()
    with closing(get_db()) as conn:
        cursor = conn.execute(
            "INSERT INTO reviews (customer_name, rating, comment, created_at) VALUES (?, ?, ?, ?)",
            (name, rating, comment, now),
        )
        conn.commit()
        review_id = cursor.lastrowid

    return jsonify(
        {
            "success": True,
            "review": {
                "id": review_id,
                "customer_name": name,
                "rating": rating,
                "comment": comment,
                "created_at": now,
            },
        }
    ), 201


@app.route("/api/contact", methods=["POST"])
def contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    message = (data.get("message") or "").strip()

    if not name or not email or not message:
        return jsonify({"error": "Name, email, and message are required."}), 400

    now = datetime.now(timezone.utc).isoformat()
    with closing(get_db()) as conn:
        conn.execute(
            "INSERT INTO contacts (name, email, message, created_at) VALUES (?, ?, ?, ?)",
            (name, email, message, now),
        )
        conn.commit()

    return jsonify({"success": True, "message": "Message sent! We'll get back to you soon."})


@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    error = None
    if request.method == "POST":
        if request.form.get("password") == ADMIN_PASSWORD:
            session["admin"] = True
            return redirect(url_for("admin_dashboard"))
        error = "Incorrect password."
    return render_template("admin_login.html", error=error)


@app.route("/admin/logout")
def admin_logout():
    session.pop("admin", None)
    return redirect(url_for("admin_login"))


@app.route("/admin")
@admin_required
def admin_dashboard():
    with closing(get_db()) as conn:
        orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()]
        contacts = [dict(r) for r in conn.execute("SELECT * FROM contacts ORDER BY id DESC").fetchall()]
        reviews = [dict(r) for r in conn.execute("SELECT * FROM reviews ORDER BY id DESC").fetchall()]
    return render_template("admin.html", orders=orders, contacts=contacts, reviews=reviews)


init_db()

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
