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

let toastTimer = null;
function showToast(text, isError = false) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = text;
  toast.classList.remove("hidden", "success", "error");
  toast.classList.add(isError ? "error" : "success");

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2500);
}

async function getCurrentUser() {
  try {
    const data = await api("/api/auth/me");
    return data.user;
  } catch {
    return null;
  }
}

async function applyNavbarState() {
  const user = await getCurrentUser();
  const authLink = document.getElementById("authLink");
  const adminLink = document.getElementById("adminLink");
  const logoutBtn = document.getElementById("logoutBtn");

  if (user) {
    if (authLink) {
      authLink.textContent = user.name;
      authLink.href = "/orders.html";
    }
    if (logoutBtn) logoutBtn.classList.remove("hidden");
    if (adminLink && user.role === "admin") adminLink.classList.remove("hidden");
  } else {
    if (authLink) {
      authLink.textContent = "Login";
      authLink.href = "/auth.html";
    }
    if (logoutBtn) logoutBtn.classList.add("hidden");
    if (adminLink) adminLink.classList.add("hidden");
  }

  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      await api("/api/auth/logout", { method: "POST" });
      showToast("Logged out");
      window.location.href = "/auth.html";
    };
  }

  return user;
}

window.Shop = {
  api,
  showToast,
  getCurrentUser,
  applyNavbarState,
};
