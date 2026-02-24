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

function showMessage(text, isError = true) {
  messageEl.style.color = isError ? "#b91c1c" : "#166534";
  messageEl.textContent = text;
}

function renderProducts() {
  productsEl.innerHTML = "";

  for (const p of state.products) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${p.image_url || "https://via.placeholder.com/600x400"}" alt="${p.name}" />
      <h3>${p.name}</h3>
      <p>${p.description || "No description"}</p>
      <p><strong>$${Number(p.price).toFixed(2)}</strong> | Stock: ${p.stock}</p>
      <button data-id="${p.id}">Add to cart</button>
    `;

    card.querySelector("button").addEventListener("click", async () => {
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

    productsEl.appendChild(card);
  }
}

function renderCart() {
  const { items, subtotal } = state.cart;

  if (!state.user) {
    cartEl.innerHTML = "<p>Login to use cart.</p>";
    return;
  }

  if (!items.length) {
    cartEl.innerHTML = "<p>Your cart is empty.</p>";
    return;
  }

  cartEl.innerHTML = "";

  for (const item of items) {
    const row = document.createElement("div");
    row.className = "card";
    row.innerHTML = `
      <p><strong>${item.name}</strong></p>
      <p>$${Number(item.price).toFixed(2)} x ${item.quantity}</p>
      <div class="row">
        <input type="number" min="1" value="${item.quantity}" style="width:90px" />
        <button>Update</button>
        <button class="danger">Remove</button>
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
  total.innerHTML = `<strong>Subtotal: $${Number(subtotal).toFixed(2)}</strong>`;
  cartEl.appendChild(total);
}

async function loadProducts() {
  const search = document.getElementById("searchInput").value;
  const category = document.getElementById("categoryInput").value;
  const data = await api(`/api/products?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`);
  state.products = data.products;
  renderProducts();
}

async function loadMe() {
  const data = await api("/api/auth/me");
  state.user = data.user;

  if (state.user) {
    userStatusEl.textContent = `Logged in: ${state.user.name} (${state.user.role})`;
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
    ordersEl.innerHTML = "<p>Login to see orders.</p>";
    return;
  }

  const data = await api("/api/orders/my");
  if (!data.orders.length) {
    ordersEl.innerHTML = "<p>No orders yet.</p>";
    return;
  }

  ordersEl.innerHTML = "";
  data.orders.forEach((order) => {
    const block = document.createElement("div");
    block.className = "card";
    const items = order.items.map((i) => `${i.name} x ${i.quantity}`).join(", ");
    block.innerHTML = `
      <p><strong>Order #${order.id}</strong> - $${Number(order.total).toFixed(2)}</p>
      <p>Status: ${order.status}</p>
      <p>${items}</p>
      <p>${order.shipping_address}</p>
    `;
    ordersEl.appendChild(block);
  });
}

document.getElementById("filterBtn").addEventListener("click", () => loadProducts());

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
}

bootstrap();
