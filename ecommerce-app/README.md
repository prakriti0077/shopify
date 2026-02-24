# Full-Stack E-Commerce Website

## Tech Stack
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Auth: Session-based (`express-session` + `connect-sqlite3`)
- Frontend: HTML, CSS, Vanilla JavaScript

## Features
- User registration, login, logout
- Multi-page frontend:
  - `/index.html` (landing)
  - `/shop.html` (catalog)
  - `/auth.html` (login/register)
  - `/cart.html` (cart + checkout)
  - `/orders.html` (my orders)
  - `/admin.html` (admin product CRUD)
- Product listing + search/category filter
- Cart add/update/remove
- Checkout with stock validation
- Order history for users
- Admin product CRUD dashboard
- Seeded products and demo users

## Run Locally
1. Open terminal in this folder
2. Install dependencies
   - `npm install`
3. Start server
   - `npm start`
4. Open
   - `http://localhost:3000`

## Demo Accounts
- Admin: `admin@shop.com` / `admin123`
- Customer: `customer@shop.com` / `customer123`

## Project Structure
- `server.js` - API server and routes
- `db.js` - schema setup and seed data
- `data/` - SQLite database + session store
- `public/` - frontend files
