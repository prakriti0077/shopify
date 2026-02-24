const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");

const baseDataDir =
  process.env.DB_DIR ||
  (process.env.VERCEL === "1" ? "/tmp/shop-data" : path.join(__dirname, "data"));
fs.mkdirSync(baseDataDir, { recursive: true });
const dbPath = path.join(baseDataDir, "shop.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      image_url TEXT,
      category TEXT,
      stock INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      total REAL NOT NULL,
      shipping_address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'placed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price_at_purchase REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  if (userCount === 0) {
    const adminHash = bcrypt.hashSync("admin123", 10);
    const customerHash = bcrypt.hashSync("customer123", 10);
    const insertUser = db.prepare(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)"
    );

    insertUser.run("Admin", "admin@shop.com", adminHash, "admin");
    insertUser.run("Customer", "customer@shop.com", customerHash, "customer");
  }

  const productCount = db.prepare("SELECT COUNT(*) as count FROM products").get().count;
  if (productCount === 0) {
    const insertProduct = db.prepare(
      "INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)"
    );

    const seedProducts = [
      [
        "Classic White T-Shirt",
        "Soft cotton everyday t-shirt.",
        19.99,
        "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800",
        "Clothing",
        100,
      ],
      [
        "Running Sneakers",
        "Lightweight sneakers for daily runs.",
        69.99,
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800",
        "Footwear",
        60,
      ],
      [
        "Wireless Headphones",
        "Noise-isolating over-ear headphones.",
        129.99,
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800",
        "Electronics",
        45,
      ],
      [
        "Leather Backpack",
        "Durable backpack for work and travel.",
        89.99,
        "https://images.unsplash.com/photo-1491637639811-60e2756cc1c7?w=800",
        "Accessories",
        30,
      ],
      [
        "Smart Watch",
        "Track fitness and notifications on the go.",
        199.99,
        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800",
        "Electronics",
        20,
      ],
      [
        "Denim Jacket",
        "Timeless denim jacket with a modern fit.",
        79.99,
        "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800",
        "Clothing",
        40,
      ],
    ];

    for (const product of seedProducts) {
      insertProduct.run(...product);
    }
  }
}

module.exports = { db, initDb };
