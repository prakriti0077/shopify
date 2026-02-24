const featuredProductsEl = document.getElementById("featuredProducts");
const homeCategoriesEl = document.getElementById("homeCategories");

function renderProductCard(product) {
  return `
    <article class="card">
      <img src="${product.image_url || "https://via.placeholder.com/800x600?text=Product"}" alt="${product.name}" />
      <h3>${product.name}</h3>
      <p class="muted-text">${product.description || "No description"}</p>
      <div class="row between">
        <strong>$${Number(product.price).toFixed(2)}</strong>
        <span class="muted-text">Stock: ${product.stock}</span>
      </div>
      <button data-add="${product.id}" ${product.stock <= 0 ? "disabled" : ""}>
        ${product.stock <= 0 ? "Out of stock" : "Add to cart"}
      </button>
    </article>
  `;
}

async function loadHomeData() {
  const data = await Shop.api("/api/products");
  const products = data.products || [];

  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  homeCategoriesEl.innerHTML = categories.length
    ? categories.map((name) => `<button class="chip" data-category="${name}">${name}</button>`).join("")
    : "<p class='muted-text'>No categories available.</p>";

  const featured = products.slice(0, 8);
  featuredProductsEl.innerHTML = featured.length
    ? featured.map(renderProductCard).join("")
    : "<p class='muted-text'>No products available right now.</p>";

  homeCategoriesEl.querySelectorAll("[data-category]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `/shop.html?category=${encodeURIComponent(btn.dataset.category)}`;
    });
  });

  featuredProductsEl.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await Shop.api("/api/cart", {
          method: "POST",
          body: JSON.stringify({ productId: Number(btn.dataset.add), quantity: 1 }),
        });
        Shop.showToast("Added to cart");
      } catch (err) {
        if (err.message === "Unauthorized") {
          window.location.href = "/auth.html";
          return;
        }
        Shop.showToast(err.message, true);
      }
    });
  });
}

(async () => {
  await Shop.applyNavbarState();
  await loadHomeData();
})();
