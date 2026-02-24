const path = require("path");
const fs = require("fs");
const express = require("express");
const session = require("express-session");
const FileStore = require("session-file-store")(session);
const bcrypt = require("bcryptjs");
const { db, initDb } = require("./db");

initDb();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
const sessionPath =
  process.env.SESSION_DIR ||
  (process.env.VERCEL === "1" ? "/tmp/shop-sessions" : path.join(__dirname, "data", "sessions"));
fs.mkdirSync(sessionPath, { recursive: true });
app.use(
  session({
    store: new FileStore({
      path: sessionPath,
      retries: 0,
      ttl: 86400,
    }),
    secret: process.env.SESSION_SECRET || "replace-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 },
  })
);

app.use(express.static(path.join(__dirname, "public")));

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

function cartForUser(userId) {
  const items = db
    .prepare(
      `
      SELECT c.product_id, c.quantity, p.name, p.price, p.image_url, p.stock
      FROM cart_items c
      JOIN products p ON p.id = c.product_id
      WHERE c.user_id = ?
    `
    )
    .all(userId);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { items, subtotal };
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email, and password are required" });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')")
    .run(name, email, hash);

  const user = db
    .prepare("SELECT id, name, email, role FROM users WHERE id = ?")
    .get(info.lastInsertRowid);
  req.session.user = user;

  res.status(201).json({ user });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  req.session.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  res.json({ user: req.session.user });
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out" });
  });
});

app.get("/api/auth/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

app.get("/api/products", (req, res) => {
  const { search = "", category = "" } = req.query;

  const products = db
    .prepare(
      `
      SELECT * FROM products
      WHERE name LIKE ? AND category LIKE ?
      ORDER BY id DESC
    `
    )
    .all(`%${search}%`, `%${category}%`);

  res.json({ products });
});

app.get("/api/products/:id", (req, res) => {
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }
  res.json({ product });
});

app.post("/api/products", requireAdmin, (req, res) => {
  const { name, description = "", price, image_url = "", category = "", stock = 0 } = req.body;

  if (!name || Number(price) <= 0) {
    return res.status(400).json({ error: "name and valid price are required" });
  }

  const info = db
    .prepare(
      "INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(name, description, Number(price), image_url, category, Number(stock));

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({ product });
});

app.put("/api/products/:id", requireAdmin, (req, res) => {
  const current = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!current) {
    return res.status(404).json({ error: "Product not found" });
  }

  const next = {
    name: req.body.name ?? current.name,
    description: req.body.description ?? current.description,
    price: req.body.price ?? current.price,
    image_url: req.body.image_url ?? current.image_url,
    category: req.body.category ?? current.category,
    stock: req.body.stock ?? current.stock,
  };

  db.prepare(
    "UPDATE products SET name = ?, description = ?, price = ?, image_url = ?, category = ?, stock = ? WHERE id = ?"
  ).run(
    next.name,
    next.description,
    Number(next.price),
    next.image_url,
    next.category,
    Number(next.stock),
    req.params.id
  );

  const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  res.json({ product: updated });
});

app.delete("/api/products/:id", requireAdmin, (req, res) => {
  const info = db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
  if (!info.changes) {
    return res.status(404).json({ error: "Product not found" });
  }
  res.json({ message: "Product deleted" });
});

app.get("/api/cart", requireAuth, (req, res) => {
  res.json(cartForUser(req.session.user.id));
});

app.post("/api/cart", requireAuth, (req, res) => {
  const { productId, quantity = 1 } = req.body;

  const product = db.prepare("SELECT id, stock FROM products WHERE id = ?").get(productId);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  const qty = Number(quantity);
  if (qty <= 0) {
    return res.status(400).json({ error: "Quantity must be greater than 0" });
  }

  const existing = db
    .prepare("SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?")
    .get(req.session.user.id, productId);

  const finalQty = (existing?.quantity || 0) + qty;
  if (finalQty > product.stock) {
    return res.status(400).json({ error: "Not enough stock available" });
  }

  if (existing) {
    db.prepare("UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?").run(
      finalQty,
      req.session.user.id,
      productId
    );
  } else {
    db.prepare("INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)").run(
      req.session.user.id,
      productId,
      qty
    );
  }

  res.status(201).json(cartForUser(req.session.user.id));
});

app.patch("/api/cart/:productId", requireAuth, (req, res) => {
  const qty = Number(req.body.quantity);
  if (qty <= 0) {
    db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(
      req.session.user.id,
      req.params.productId
    );
    return res.json(cartForUser(req.session.user.id));
  }

  const product = db.prepare("SELECT stock FROM products WHERE id = ?").get(req.params.productId);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  if (qty > product.stock) {
    return res.status(400).json({ error: "Not enough stock available" });
  }

  db.prepare("UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?").run(
    qty,
    req.session.user.id,
    req.params.productId
  );

  res.json(cartForUser(req.session.user.id));
});

app.delete("/api/cart/:productId", requireAuth, (req, res) => {
  db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(
    req.session.user.id,
    req.params.productId
  );

  res.json(cartForUser(req.session.user.id));
});

app.post("/api/orders/checkout", requireAuth, (req, res) => {
  const { shippingAddress } = req.body;
  if (!shippingAddress) {
    return res.status(400).json({ error: "shippingAddress is required" });
  }

  const cart = cartForUser(req.session.user.id);
  if (!cart.items.length) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  const txn = db.transaction(() => {
    for (const item of cart.items) {
      if (item.quantity > item.stock) {
        throw new Error(`Insufficient stock for ${item.name}`);
      }
    }

    const orderInfo = db
      .prepare("INSERT INTO orders (user_id, total, shipping_address, status) VALUES (?, ?, ?, 'placed')")
      .run(req.session.user.id, cart.subtotal, shippingAddress);

    const insertOrderItem = db.prepare(
      "INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)"
    );
    const updateStock = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");

    for (const item of cart.items) {
      insertOrderItem.run(orderInfo.lastInsertRowid, item.product_id, item.quantity, item.price);
      updateStock.run(item.quantity, item.product_id);
    }

    db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.session.user.id);

    return orderInfo.lastInsertRowid;
  });

  try {
    const orderId = txn();
    const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    res.status(201).json({ message: "Order placed", order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/orders/my", requireAuth, (req, res) => {
  const orders = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC")
    .all(req.session.user.id);

  const itemsStmt = db.prepare(
    `
    SELECT oi.*, p.name
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
  `
  );

  const detailed = orders.map((order) => ({
    ...order,
    items: itemsStmt.all(order.id),
  }));

  res.json({ orders: detailed });
});

app.get("/api/admin/orders", requireAdmin, (req, res) => {
  const orders = db
    .prepare(
      `
      SELECT o.*, u.name as customer_name, u.email as customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
    `
    )
    .all();

  res.json({ orders });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
