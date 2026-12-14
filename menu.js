(() => {
  const productsEl = document.getElementById("products");
  const categoriesEl = document.getElementById("categories");
  const searchEl = document.getElementById("search");
  if (!productsEl || !categoriesEl || !searchEl || !Array.isArray(window.CHOPPIZZ_MENU)) return;

  function escapeText(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fold(text) {
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");
  }

  function sanitizePhoto(src) {
    const clean = typeof src === "string" ? src.trim() : "";
    if (!clean) return "logo-chopizz.jpg";
    if (/^(https?:\/\/|data:image\/)/i.test(clean) || (!clean.includes(":") && !clean.startsWith("//"))) {
      return clean;
    }
    return "logo-chopizz.jpg";
  }

  const normalizedMenu = window.CHOPPIZZ_MENU.map((item, idx) => ({
    id: item.id ?? idx + 1,
    category: String(item.category || "Menu"),
    name: String(item.name || "Spécialité cho'piz"),
    price: item.price ? String(item.price) : "",
    desc: item.desc ? String(item.desc) : "",
    photo: sanitizePhoto(item.photo || item.image || "logo-chopizz.jpg")
  }));

  productsEl.classList.remove("grid");
  productsEl.classList.add("menu-stack");

  let activeCategory = "Tout";
  let query = "";

  const categories = ["Tout", ...new Set(normalizedMenu.map(item => item.category))];

  function renderCategories() {
    categoriesEl.innerHTML = "";
    categories.forEach(cat => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = cat;
      if (cat === activeCategory) btn.classList.add("active");
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderCategories();
        renderProducts();
      });
      categoriesEl.appendChild(btn);
    });
  }

  function renderProducts() {
    const filtered = normalizedMenu.filter(item => {
      const matchesCategory = activeCategory === "Tout" || item.category === activeCategory;
      const matchesQuery =
        !query ||
        fold(item.name).includes(query) ||
        fold(item.desc).includes(query) ||
        fold(item.category).includes(query) ||
        fold(item.price).includes(query);
      return matchesCategory && matchesQuery;
    });

    productsEl.innerHTML = "";
    if (!filtered.length) {
      productsEl.innerHTML = `<div class="card"><p class="muted">Aucun plat trouvé.</p></div>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item, index) => {
      const row = document.createElement("article");
      row.className = "menu-row-card";
      row.style.animationDelay = `${Math.min(index * 0.03, 0.25)}s`;

      const img = document.createElement("img");
      img.className = "menu-thumb";
      img.src = item.photo;
      img.alt = item.name;
      img.loading = "lazy";
      img.addEventListener("error", () => {
        if (img.getAttribute("src") !== "logo-chopizz.jpg") {
          img.src = "logo-chopizz.jpg";
        }
      }, { once: true });

      const info = document.createElement("div");
      info.className = "menu-row-info";
      info.innerHTML = `
        <span class="muted">${escapeText(item.category)}</span>
        <h3>${escapeText(item.name)}</h3>
        ${item.desc ? `<p>${escapeText(item.desc)}</p>` : ""}
      `;

      row.appendChild(img);
      row.appendChild(info);

      if (item.price) {
        const priceEl = document.createElement("div");
        priceEl.className = "menu-row-price";
        priceEl.textContent = item.price;
        row.appendChild(priceEl);
      }

      fragment.appendChild(row);
    });

    productsEl.appendChild(fragment);
  }

  searchEl.addEventListener("input", e => {
    query = fold(e.target.value.trim());
    renderProducts();
  });

  renderCategories();
  renderProducts();
})();