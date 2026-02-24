document.getElementById("loginBtn").addEventListener("click", async () => {
  try {
    await Shop.api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value,
      }),
    });
    Shop.showToast("Login successful");
    window.location.href = "/shop.html";
  } catch (err) {
    Shop.showToast(err.message, true);
  }
});

document.getElementById("registerBtn").addEventListener("click", async () => {
  try {
    await Shop.api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("regName").value.trim(),
        email: document.getElementById("regEmail").value.trim(),
        password: document.getElementById("regPassword").value,
      }),
    });
    Shop.showToast("Account created");
    window.location.href = "/shop.html";
  } catch (err) {
    Shop.showToast(err.message, true);
  }
});

(async () => {
  const user = await Shop.applyNavbarState();
  if (user) {
    window.location.href = "/shop.html";
  }
})();
