const productsEl = document.getElementById("products");
const productCountEl = document.getElementById("productCount");

function productCard(product) {
  return `
    <article class="card">
      <img src="${product.image_url || "https://via.placeholder.com/800x600?text=Product"}" alt="${product.name}" />
      <h3>${product.name}</h3>
      <p class="muted-text">${product.description || "No description"}</p>
      <div class="row between">
        <strong>$${Number(product.price).toFixed(2)}</strong>
        <span class="muted-text">Stock: ${product.stock}</span>
      </div>
      <button data-id="${product.id}" ${product.stock <= 0 ? "disabled" : ""}>
        ${product.stock <= 0 ? "Out of stock" : "Add to cart"}
      </button>
    </article>
  `;
}

async function loadProducts() {
  const search = document.getElementById("searchInput").value;
  const category = document.getElementById("categoryInput").value;
  const data = await Shop.api(
    `/api/products?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`
  );

  productCountEl.textContent = `${data.products.length} items`;
  if (!data.products.length) {
    productsEl.innerHTML = `<p class="muted-text">No products found.</p>`;
    return;
  }

  productsEl.innerHTML = data.products.map(productCard).join("");
  productsEl.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await Shop.api("/api/cart", {
          method: "POST",
          body: JSON.stringify({ productId: Number(btn.dataset.id), quantity: 1 }),
        });
        Shop.showToast("Added to cart");
      } catch (err) {
        Shop.showToast(err.message, true);
      }
    });
  });
}

document.getElementById("filterBtn").addEventListener("click", loadProducts);
document.getElementById("searchInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadProducts();
});
document.getElementById("categoryInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadProducts();
});

(async () => {
  await Shop.applyNavbarState();
  const urlCategory = new URLSearchParams(window.location.search).get("category");
  if (urlCategory) {
    document.getElementById("categoryInput").value = urlCategory;
  }
  await loadProducts();
})();
