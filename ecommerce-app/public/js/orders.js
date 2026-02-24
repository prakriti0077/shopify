const ordersEl = document.getElementById("ordersList");

function orderCard(order) {
  const items = order.items.map((item) => `${item.name} x ${item.quantity}`).join(", ");
  return `
    <article class="card">
      <div class="row between">
        <strong>Order #${order.id}</strong>
        <span class="status-chip">${order.status}</span>
      </div>
      <p class="muted-text">${items}</p>
      <p class="muted-text">${order.shipping_address}</p>
      <p class="order-total">$${Number(order.total).toFixed(2)}</p>
    </article>
  `;
}

async function loadOrders() {
  try {
    const data = await Shop.api("/api/orders/my");
    if (!data.orders.length) {
      ordersEl.innerHTML = "<p class='muted-text'>No orders yet.</p>";
      return;
    }
    ordersEl.innerHTML = data.orders.map(orderCard).join("");
  } catch (err) {
    Shop.showToast(err.message, true);
    window.location.href = "/auth.html";
  }
}

(async () => {
  const user = await Shop.applyNavbarState();
  if (!user) {
    window.location.href = "/auth.html";
    return;
  }
  await loadOrders();
})();
