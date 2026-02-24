const cartItemsEl = document.getElementById("cartItems");

function cartRow(item) {
  return `
    <article class="card" data-id="${item.product_id}">
      <div class="row between">
        <strong>${item.name}</strong>
        <span class="muted-text">$${Number(item.price).toFixed(2)}</span>
      </div>
      <div class="row between">
        <input class="qty-input" type="number" min="1" value="${item.quantity}" />
        <button class="secondary-btn" data-action="update">Update</button>
        <button class="danger-btn" data-action="remove">Remove</button>
      </div>
    </article>
  `;
}

async function loadCart() {
  try {
    const cart = await Shop.api("/api/cart");
    if (!cart.items.length) {
      cartItemsEl.innerHTML = "<p class='muted-text'>Your cart is empty.</p>";
      return;
    }

    cartItemsEl.innerHTML = cart.items.map(cartRow).join("");
    const total = document.createElement("p");
    total.className = "order-total";
    total.textContent = `Subtotal: $${Number(cart.subtotal).toFixed(2)}`;
    cartItemsEl.appendChild(total);

    cartItemsEl.querySelectorAll("[data-action='update']").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const card = btn.closest("[data-id]");
        const productId = Number(card.dataset.id);
        const qty = Number(card.querySelector("input").value);
        try {
          await Shop.api(`/api/cart/${productId}`, {
            method: "PATCH",
            body: JSON.stringify({ quantity: qty }),
          });
          Shop.showToast("Cart updated");
          await loadCart();
        } catch (err) {
          Shop.showToast(err.message, true);
        }
      });
    });

    cartItemsEl.querySelectorAll("[data-action='remove']").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const card = btn.closest("[data-id]");
        const productId = Number(card.dataset.id);
        try {
          await Shop.api(`/api/cart/${productId}`, { method: "DELETE" });
          Shop.showToast("Item removed");
          await loadCart();
        } catch (err) {
          Shop.showToast(err.message, true);
        }
      });
    });
  } catch (err) {
    Shop.showToast(err.message, true);
    window.location.href = "/auth.html";
  }
}

document.getElementById("checkoutBtn").addEventListener("click", async () => {
  const shippingAddress = document.getElementById("shippingAddress").value.trim();
  if (!shippingAddress) {
    Shop.showToast("Shipping address is required", true);
    return;
  }

  try {
    await Shop.api("/api/orders/checkout", {
      method: "POST",
      body: JSON.stringify({ shippingAddress }),
    });
    document.getElementById("shippingAddress").value = "";
    Shop.showToast("Order placed");
    await loadCart();
  } catch (err) {
    Shop.showToast(err.message, true);
  }
});

(async () => {
  const user = await Shop.applyNavbarState();
  if (!user) {
    window.location.href = "/auth.html";
    return;
  }
  await loadCart();
})();
