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

const messageEl = document.getElementById("message");
const saveBtn = document.getElementById("saveBtn");
let editingId = null;

function msg(text, isError = true) {
  messageEl.style.color = isError ? "#b91c1c" : "#166534";
  messageEl.textContent = text;
}

function formData() {
  return {
    name: document.getElementById("name").value,
    description: document.getElementById("description").value,
    price: Number(document.getElementById("price").value),
    category: document.getElementById("category").value,
    image_url: document.getElementById("image").value,
    stock: Number(document.getElementById("stock").value),
  };
}

function fillForm(p) {
  document.getElementById("name").value = p.name;
  document.getElementById("description").value = p.description || "";
  document.getElementById("price").value = p.price;
  document.getElementById("category").value = p.category || "";
  document.getElementById("image").value = p.image_url || "";
  document.getElementById("stock").value = p.stock;
}

function resetForm() {
  ["name", "description", "price", "category", "image", "stock"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  editingId = null;
  saveBtn.textContent = "Create Product";
}

async function loadProducts() {
  const data = await api("/api/products");
  const root = document.getElementById("adminProducts");
  root.innerHTML = "";

  data.products.forEach((p) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h3>${p.name}</h3>
      <p>$${Number(p.price).toFixed(2)} | Stock: ${p.stock}</p>
      <p>${p.category || "No category"}</p>
      <div class="row">
        <button class="edit">Edit</button>
        <button class="delete">Delete</button>
      </div>
    `;

    card.querySelector(".edit").addEventListener("click", () => {
      editingId = p.id;
      saveBtn.textContent = "Update Product";
      fillForm(p);
    });

    card.querySelector(".delete").addEventListener("click", async () => {
      try {
        await api(`/api/products/${p.id}`, { method: "DELETE" });
        await loadProducts();
        msg("Product deleted", false);
      } catch (err) {
        msg(err.message);
      }
    });

    root.appendChild(card);
  });
}

saveBtn.addEventListener("click", async () => {
  const body = formData();
  try {
    if (editingId) {
      await api(`/api/products/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      msg("Product updated", false);
    } else {
      await api("/api/products", {
        method: "POST",
        body: JSON.stringify(body),
      });
      msg("Product created", false);
    }

    resetForm();
    await loadProducts();
  } catch (err) {
    msg(err.message);
  }
});

(async () => {
  try {
    const me = await api("/api/auth/me");
    if (!me.user || me.user.role !== "admin") {
      window.location.href = "/";
      return;
    }
    await loadProducts();
  } catch {
    window.location.href = "/";
  }
})();
