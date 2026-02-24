async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

const state = { user: null, products: [], cart: { items: [], subtotal: 0 } };

const productsEl = document.getElementById("products");
const cartEl = document.getElementById("cart");
const ordersEl = document.getElementById("orders");
const messageEl = document.getElementById("message");
const userStatusEl = document.getElementById("userStatus");
const adminLinkEl = document.getElementById("adminLink");
const logoutBtnEl = document.getElementById("logoutBtn");
const authFormsEl = document.getElementById("authForms");
const productCountEl = document.getElementById("productCount");
const cartCountEl = document.getElementById("cartCount");

let messageTimer = null;

function showMessage(text, isError = true) {
  messageEl.style.background = isError ? "#991b1b" : "#065f46";
  messageEl.textContent = text;
  messageEl.classList.add("show");

  if (messageTimer) clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    messageEl.classList.remove("show");
  }, 2400);
}

function updateStats() {
  productCountEl.textContent = String(state.products.length);
  const count = state.cart.items.reduce((sum, item) => sum + item.quantity, 0);
  cartCountEl.textContent = String(count);
}

function productImage(url) {
  return url || "https://via.placeholder.com/800x600?text=Product";
}

function renderProducts() {
  productsEl.innerHTML = "";

  if (!state.products.length) {
    productsEl.innerHTML = "<p class='muted'>No products found for this filter.</p>";
    updateStats();
    return;
  }

  for (const p of state.products) {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <img src="${productImage(p.image_url)}" alt="${p.name}" />
      <h3>${p.name}</h3>
      <p class="muted">${p.description || "No description available."}</p>
      <div class="price-row">
        <span class="price">$${Number(p.price).toFixed(2)}</span>
        <span class="muted">Stock: ${p.stock}</span>
      </div>
      <button data-id="${p.id}" ${p.stock < 1 ? "disabled" : ""}>${p.stock < 1 ? "Out of stock" : "Add to cart"}</button>
    `;

    const addBtn = card.querySelector("button");
    if (p.stock > 0) {
      addBtn.addEventListener("click", async () => {
        try {
          await api("/api/cart", {
            method: "POST",
            body: JSON.stringify({ productId: p.id, quantity: 1 }),
          });
          await loadCart();
          showMessage("Added to cart", false);
        } catch (err) {
          showMessage(err.message);
        }
      });
    }

    productsEl.appendChild(card);
  }

  updateStats();
}

function renderCart() {
  const { items, subtotal } = state.cart;

  if (!state.user) {
    cartEl.innerHTML = "<p class='muted'>Login to use cart.</p>";
    updateStats();
    return;
  }

  if (!items.length) {
    cartEl.innerHTML = "<p class='muted'>Your cart is empty.</p>";
    updateStats();
    return;
  }

  cartEl.innerHTML = "";

  for (const item of items) {
    const row = document.createElement("div");
    row.className = "card";
    row.innerHTML = `
      <div class="row space">
        <p><strong>${item.name}</strong></p>
        <span class="muted">$${Number(item.price).toFixed(2)} each</span>
      </div>
      <div class="row space">
        <input class="qty-input" type="number" min="1" value="${item.quantity}" />
        <button class="secondary-btn">Update</button>
        <button class="danger-btn">Remove</button>
      </div>
    `;

    const input = row.querySelector("input");
    const [updateBtn, removeBtn] = row.querySelectorAll("button");

    updateBtn.addEventListener("click", async () => {
      try {
        await api(`/api/cart/${item.product_id}`, {
          method: "PATCH",
          body: JSON.stringify({ quantity: Number(input.value) }),
        });
        await loadCart();
      } catch (err) {
        showMessage(err.message);
      }
    });

    removeBtn.addEventListener("click", async () => {
      try {
        await api(`/api/cart/${item.product_id}`, { method: "DELETE" });
        await loadCart();
      } catch (err) {
        showMessage(err.message);
      }
    });

    cartEl.appendChild(row);
  }

  const total = document.createElement("p");
  total.className = "cart-total";
  total.innerHTML = `<strong>Subtotal: $${Number(subtotal).toFixed(2)}</strong>`;
  cartEl.appendChild(total);

  updateStats();
}

async function loadProducts() {
  const search = document.getElementById("searchInput").value;
  const category = document.getElementById("categoryInput").value;
  const data = await api(
    `/api/products?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`
  );
  state.products = data.products;
  renderProducts();
}

async function loadMe() {
  const data = await api("/api/auth/me");
  state.user = data.user;

  if (state.user) {
    userStatusEl.textContent = `${state.user.name} (${state.user.role})`;
    logoutBtnEl.classList.remove("hidden");
    authFormsEl.classList.add("hidden");
    if (state.user.role === "admin") {
      adminLinkEl.classList.remove("hidden");
    }
  } else {
    userStatusEl.textContent = "Not logged in";
    logoutBtnEl.classList.add("hidden");
    adminLinkEl.classList.add("hidden");
    authFormsEl.classList.remove("hidden");
  }
}

async function loadCart() {
  if (!state.user) {
    state.cart = { items: [], subtotal: 0 };
    renderCart();
    return;
  }

  try {
    state.cart = await api("/api/cart");
  } catch {
    state.cart = { items: [], subtotal: 0 };
  }
  renderCart();
}

async function loadOrders() {
  if (!state.user) {
    ordersEl.innerHTML = "<p class='muted'>Login to see orders.</p>";
    return;
  }

  const data = await api("/api/orders/my");
  if (!data.orders.length) {
    ordersEl.innerHTML = "<p class='muted'>No orders yet.</p>";
    return;
  }

  ordersEl.innerHTML = "";
  data.orders.forEach((order) => {
    const block = document.createElement("div");
    block.className = "card";
    const items = order.items.map((i) => `${i.name} x ${i.quantity}`).join(", ");
    block.innerHTML = `
      <div class="row space">
        <p><strong>Order #${order.id}</strong></p>
        <span class="status-chip">${order.status}</span>
      </div>
      <p class="muted">$${Number(order.total).toFixed(2)} | ${items}</p>
      <p class="muted">${order.shipping_address}</p>
    `;
    ordersEl.appendChild(block);
  });
}

document.getElementById("filterBtn").addEventListener("click", () => loadProducts());

document.getElementById("searchInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadProducts();
});

document.getElementById("categoryInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadProducts();
});

document.getElementById("loginBtn").addEventListener("click", async () => {
  try {
    await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value,
      }),
    });
    await bootstrap();
    showMessage("Logged in", false);
  } catch (err) {
    showMessage(err.message);
  }
});

document.getElementById("registerBtn").addEventListener("click", async () => {
  try {
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("regName").value,
        email: document.getElementById("regEmail").value,
        password: document.getElementById("regPassword").value,
      }),
    });
    await bootstrap();
    showMessage("Account created", false);
  } catch (err) {
    showMessage(err.message);
  }
});

logoutBtnEl.addEventListener("click", async () => {
  await api("/api/auth/logout", { method: "POST" });
  await bootstrap();
  showMessage("Logged out", false);
});

document.getElementById("checkoutBtn").addEventListener("click", async () => {
  try {
    await api("/api/orders/checkout", {
      method: "POST",
      body: JSON.stringify({
        shippingAddress: document.getElementById("shippingAddress").value,
      }),
    });
    document.getElementById("shippingAddress").value = "";
    await loadProducts();
    await loadCart();
    await loadOrders();
    showMessage("Order placed successfully", false);
  } catch (err) {
    showMessage(err.message);
  }
});

async function bootstrap() {
  await loadMe();
  await loadProducts();
  await loadCart();
  await loadOrders();
  updateStats();
}

bootstrap();
