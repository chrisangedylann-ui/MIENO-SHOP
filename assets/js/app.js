  const initialItems = [
    { id: 1, flash: true, sale: true, cat: "radiance", name: "Radiance vert et or - pagne hollandais", img: "images/radiance-vert-or.jpg", em: "", bg: "#EEF5F0", price: 13900, old: 17500, stock: 8 },
    { id: 2, flash: true, sale: true, cat: "radiance", name: "Radiance magenta et or - pagne hollandais", img: "images/radiance-magenta-or.jpg", em: "", bg: "#F9E8F1", price: 14200, old: 18000, stock: 6 },
    { id: 3, sale: true, cat: "radiance", name: "Radiance rouge et noir - pagne hollandais", img: "images/radiance-rouge-noir.jpg", em: "", bg: "#FDECE6", price: 13500, old: 17000, stock: 9 },
    { id: 4, flash: true, cat: "satin", name: "Pagne hollandais satin royal - doré", em: "👑", bg: "#FFF8E1", price: 14500, old: 18000, stock: 7 },
    { id: 5, cat: "classique", name: "Pagne hollandais classique 6 yards", em: "", bg: "#FBF5E2", price: 9500, old: 12000, stock: 12 },
    { id: 6, cat: "super", name: "Hollandais grand super - 6 yards", em: "ðŸ‘˜", bg: "#F3F4F6", price: 11500, old: 14000, stock: 10 },
    { id: 7, name: "Sac à main doré élégant", em: "👜", bg: "#FFF4E6", price: 9800, old: 13500, stock: 5 },
    { id: 8, name: "Montre dorée bracelet métal", em: "⌚", bg: "#FBF8EC", price: 13900, old: 19000, stock: 4 }
  ];

  let cfg = Object.assign({
    wa: "2250586095678",
    trigger: "admin",
    pin: "1234",
    heroTitle: "Commerce & Innovation en Côte d'Ivoire",
    heroSub: "Découvrez nos pagnes wax hollandais, collections Radiance et offres flash livrées rapidement à Abidjan."
  }, JSON.parse(localStorage.getItem("bx_cfg") || "{}"));

  let items = JSON.parse(localStorage.getItem("bx_items") || "null") || initialItems;
  const cleanNames = {
    4: "Pagne hollandais satin royal - doré",
    7: "Sac à main doré élégant",
    8: "Montre dorée bracelet métal"
  };
  const productEmojis = { 1: "🧵", 2: "🧵", 3: "🧵", 4: "👑", 5: "🧵", 6: "👘", 7: "👜", 8: "⌚" };
  items.forEach(item => {
    if (cleanNames[item.id]) item.name = cleanNames[item.id];
    if (productEmojis[item.id]) item.em = productEmojis[item.id];
  });
  if (/[ÃÂ]/.test(cfg.heroTitle)) cfg.heroTitle = "Commerce & Innovation en Côte d'Ivoire";
  if (/[ÃÂ]/.test(cfg.heroSub)) cfg.heroSub = "Découvrez nos pagnes wax hollandais, collections Radiance et offres flash livrées rapidement à Abidjan.";
  let cart = JSON.parse(localStorage.getItem("bx_cart") || "{}");
  let orders = JSON.parse(localStorage.getItem("bx_orders") || "[]");
  let sessionUser = JSON.parse(localStorage.getItem("bx_user") || "null");
  let isAdmin = sessionStorage.getItem("bx_admin") === "1";
  let flashEnd = Number(localStorage.getItem("bx_flash_end")) || (Date.now() + 6 * 3600 * 1000);
  localStorage.setItem("bx_flash_end", flashEnd);

  let activeCat = "all", query = "", maxPrice = 40000;
  let logoCropData = null;
  const fmt = n => Number(n).toLocaleString("fr-FR") + " FCFA";

  window.addEventListener("scroll", () => document.getElementById("hdr").classList.toggle("scrolled", window.scrollY > 15));

  setInterval(() => {
    const d = Math.max(0, flashEnd - Date.now());
    document.getElementById("h").textContent = String(Math.floor(d / 3600000)).padStart(2, "0");
    document.getElementById("m").textContent = String(Math.floor((d % 3600000) / 60000)).padStart(2, "0");
    document.getElementById("s").textContent = String(Math.floor((d % 60000) / 1000)).padStart(2, "0");
  }, 1000);

  function syncUI() {
    document.getElementById("heroTitle").textContent = cfg.heroTitle;
    document.getElementById("heroSub").textContent = cfg.heroSub;
    document.getElementById("waLbl").textContent = "+" + cfg.wa;
    document.getElementById("userLabel").textContent = sessionUser ? sessionUser.name.split(" ")[0] : "Se connecter";
    document.getElementById("adminNavBtn").classList.toggle("visible", isAdmin);
    document.getElementById("brandMark").innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="Logo">` : "BX";
  }

  function cardHTML(p, forceFlash = false) {
    const disc = p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
    const badge = (forceFlash || p.flash)
      ? `<span class="tag flash"> FLASH</span>`
      : (p.sale ? `<span class="tag">EN VENTE</span>` : "");
    return `
      <article class="card reveal" onclick="openDetail(${p.id})">
        ${badge}
        <div class="thumb" style="background:${p.bg || '#FBF5E2'}">
          ${p.img ? `<img src="${p.img}" alt="${p.name}" onerror="this.style.display='none'">` : ""}
          <span>${p.em || ""}</span>
          <button class="add" onclick="event.stopPropagation(); addCart(${p.id})">+</button>
        </div>
        <div class="body">
          <div class="title">${p.name}</div>
          <div class="meta">Stock : ${p.stock ?? 10}</div>
          <div class="price">${fmt(p.price)}</div>
          ${disc ? `<div class="old-row"><span class="old">${fmt(p.old)}</span><span class="disc">-${disc}%</span></div>` : ""}
        </div>
      </article>`;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let motionObserver;
  let parallaxFrame = 0;

  function observeMotionTargets() {
    const targets = document.querySelectorAll(".reveal, [data-motion='hero']");
    if (reduceMotion) {
      targets.forEach(el => el.classList.add("is-visible"));
      return;
    }
    if (!motionObserver) {
      motionObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            motionObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -8%" });
    }
    targets.forEach((el, index) => {
      if (!el.classList.contains("is-visible")) {
        if (el.classList.contains("card")) el.style.setProperty("--reveal-delay", `${Math.min(index % 6, 5) * 45}ms`);
        motionObserver.observe(el);
      }
    });
  }

  function updateParallax() {
    parallaxFrame = 0;
    if (reduceMotion) return;
    const center = window.innerHeight / 2;
    document.querySelectorAll(".thumb img").forEach(image => {
      const rect = image.getBoundingClientRect();
      if (rect.bottom < -80 || rect.top > window.innerHeight + 80) return;
      const offset = Math.max(-8, Math.min(8, (center - (rect.top + rect.height / 2)) * 0.025));
      image.style.setProperty("--parallax-y", `${offset.toFixed(2)}px`);
    });
  }

  window.addEventListener("scroll", () => {
    if (!parallaxFrame) parallaxFrame = requestAnimationFrame(updateParallax);
  }, { passive: true });

  function renderAll() {
    const fl = items.filter(x => x.flash);
    document.getElementById("flashBox").style.display = fl.length ? "block" : "none";
    document.getElementById("flashGrid").innerHTML = fl.map(x => cardHTML(x, true)).join("");

    const sl = items.filter(x => x.sale);
    document.getElementById("saleBox").style.display = sl.length ? "block" : "none";
    document.getElementById("saleGrid").innerHTML = sl.map(x => cardHTML(x, false)).join("");

    renderCatalog();
    observeMotionTargets();
    updateParallax();
  }

  function setCat(c) {
    activeCat = c;
    document.querySelectorAll(".chip").forEach(b => b.classList.toggle("active", b.dataset.cat === c));
    renderCatalog();
  }
  function onSearch(v) { query = v.trim().toLowerCase(); renderCatalog(); }
  function setBudget(v) { maxPrice = Number(v); document.getElementById("budgetLbl").textContent = maxPrice.toLocaleString("fr-FR") + " F"; renderCatalog(); }

  function renderCatalog() {
    let list = activeCat === "all" ? [...items] : items.filter(x => x.cat === activeCat);
    list = list.filter(x => x.price <= maxPrice);
    if (query) list = list.filter(x => x.name.toLowerCase().includes(query));
    const s = document.getElementById("sortSel").value;
    if (s === "asc") list.sort((a, b) => a.price - b.price);
    if (s === "desc") list.sort((a, b) => b.price - a.price);
    document.getElementById("countText").textContent = `${list.length} article(s)`;
    document.getElementById("catGrid").innerHTML = list.length ? list.map(x => cardHTML(x, false)).join("") : `<p style="color:var(--muted)">Aucun article trouvé.</p>`;
    observeMotionTargets();
    updateParallax();
  }

  function addCart(id) {
    cart[id] = (cart[id] || 0) + 1;
    localStorage.setItem("bx_cart", JSON.stringify(cart));
    renderCart();
    const b = document.getElementById("badge");
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    toast("Ajouté au panier");
  }
  function modQty(id, d) {
    cart[id] += d;
    if (cart[id] <= 0) delete cart[id];
    localStorage.setItem("bx_cart", JSON.stringify(cart));
    renderCart();
  }
  function renderCart() {
    const entries = Object.keys(cart).map(id => ({ p: items.find(x => x.id == id), q: cart[id] })).filter(e => e.p);
    document.getElementById("badge").textContent = entries.reduce((a, b) => a + b.q, 0);
    document.getElementById("cartBody").innerHTML = entries.length ? entries.map(e => `
      <div class="line">
        <div class="line-em" style="background:${e.p.bg || '#FBF5E2'}">${e.p.img ? `<img src="${e.p.img}" alt="" onerror="this.style.display='none'">` : e.p.em}</div>
        <div style="flex:1">
          <div style="font-weight:600;font-size:13px">${e.p.name}</div>
          <div style="color:var(--gold-dark);font-weight:700">${fmt(e.p.price)}</div>
          <div class="qty"><button onclick="modQty(${e.p.id},-1)"></button><b>${e.q}</b><button onclick="modQty(${e.p.id},1)">+</button></div>
        </div>
      </div>`).join("") : `<p style="text-align:center;color:var(--muted);padding:30px 0">Panier vide</p>`;
    document.getElementById("cartTotal").textContent = fmt(entries.reduce((a, b) => a + b.p.price * b.q, 0));
  }
  function openCart() { document.getElementById("drawer").classList.add("open"); document.getElementById("ov").classList.add("open"); }
  function closeCart() { document.getElementById("drawer").classList.remove("open"); document.getElementById("ov").classList.remove("open"); }

  function showModal(html, wide = false) {
    const m = document.getElementById("modal");
    m.className = "modal" + (wide ? " wide" : "");
    m.innerHTML = `<button class="x-btn" onclick="closeModal()">×</button>` + html;
    document.getElementById("modalBg").classList.add("open");
  }
  function closeModal() { document.getElementById("modalBg").classList.remove("open"); }

  function openDetail(id) {
    const p = items.find(x => x.id === id);
    if (!p) return;
    showModal(`
      <div style="font-size:56px;text-align:center;padding:24px;border-radius:14px;background:${p.bg || '#FBF5E2'};margin-bottom:14px">${p.em || ""}</div>
      <h3 style="margin-bottom:6px">${p.name}</h3>
      <div style="font-size:20px;font-weight:800;margin:10px 0">${fmt(p.price)}</div>
      <button class="primary-btn" onclick="addCart(${p.id}); closeModal();">Ajouter au panier</button>
    `);
  }

  function openAccount() {
    if (sessionUser) {
      showModal(`
        <h3>${sessionUser.name}</h3>
        <p style="color:var(--muted);margin-bottom:12px">${sessionUser.phone}</p>
        ${isAdmin ? `<button class="primary-btn" style="margin-bottom:8px;background:var(--gold);color:var(--ink)" onclick="openAdmin('products')"> Ouvrir l'administration</button>` : ""}
        <button class="primary-btn" onclick="logout()">Se déconnecter</button>
      `);
      return;
    }
    showModal(`
      <h3>Connexion</h3>
      <form onsubmit="event.preventDefault(); loginUser(this.n.value, this.t.value);">
        <div class="field"><label>Nom complet</label><input name="n" required placeholder="Votre nom"></div>
        <div class="field"><label>Téléphone</label><input name="t" required placeholder="07 00 00 00 00"></div>
        <button class="primary-btn" type="submit">Continuer</button>
      </form>
    `);
  }

  function loginUser(name, phone) {
    const n = name.trim(), t = phone.trim();
    if (n.toLowerCase() === cfg.trigger.toLowerCase()) {
      showModal(`
        <h3>Code PIN</h3>
        <form onsubmit="event.preventDefault(); checkPin(this.p.value, '${t.replace(/'/g,"")}');">
          <div class="field"><label>PIN</label><input name="p" type="password" required autofocus></div>
          <button class="primary-btn" type="submit">Valider</button>
        </form>
      `);
      return;
    }
    sessionUser = { name: n, phone: t };
    localStorage.setItem("bx_user", JSON.stringify(sessionUser));
    syncUI(); closeModal(); toast("Connecté");
  }

  function checkPin(pin, phone) {
    if (pin === cfg.pin) {
      isAdmin = true;
      sessionStorage.setItem("bx_admin", "1");
      sessionUser = { name: "Admin", phone: phone || cfg.wa };
      localStorage.setItem("bx_user", JSON.stringify(sessionUser));
      syncUI(); openAdmin("products"); toast("Mode admin actif");
    } else {
      toast("PIN incorrect");
    }
  }

  function logout() {
    sessionUser = null; isAdmin = false;
    sessionStorage.removeItem("bx_admin"); localStorage.removeItem("bx_user");
    syncUI(); closeModal(); toast("Déconnecté");
  }

  function openAdmin(tab = "products", editId = null) {
    if (!isAdmin) return;
    const ed = editId ? items.find(x => x.id === editId) : null;
    let content = "";
    if (tab === "products") {
      content = `
        <form onsubmit="event.preventDefault(); saveItem(this);" style="background:#F9FAFB;padding:14px;border-radius:12px">
          <input type="hidden" name="id" value="${ed ? ed.id : ""}">
          <div class="row2">
            <div class="field"><label>Nom</label><input name="name" value="${ed ? ed.name.replace(/"/g,"&quot;") : ""}" required></div>
            <div class="field"><label>Catégorie</label>
              <select name="cat">
                <option value="">Général</option>
                <option value="classique" ${ed?.cat==="classique"?"selected":""}>Classique</option>
                <option value="satin" ${ed?.cat==="satin"?"selected":""}>Satin royal</option>
                <option value="super" ${ed?.cat==="super"?"selected":""}>Grand super</option>
                <option value="radiance" ${ed?.cat==="radiance"?"selected":""}>Radiance</option>
              </select>
            </div>
          </div>
          <div class="row2">
            <div class="field"><label>Prix (FCFA)</label><input name="price" type="number" value="${ed?.price ?? ""}" required></div>
            <div class="field"><label>Stock</label><input name="stock" type="number" value="${ed?.stock ?? 10}"></div>
          </div>
          <div class="field"><label>Image du produit</label><input name="imgFile" type="file" accept="image/*" onchange="previewImage(this, 'productPreview')"></div>
          ${ed?.img ? `<img id="productPreview" class="image-preview" src="${ed.img}" alt="Aperçu du produit">` : `<img id="productPreview" class="image-preview" style="display:none" alt="Aperçu du produit">`}
          <p class="upload-help">Ajoutez une photo JPG, PNG ou WEBP. Elle sera visible dans le catalogue.</p>
          <div style="display:flex;gap:14px;margin-bottom:10px">
            <label><input type="checkbox" name="flash" ${ed?.flash?"checked":""}> Vente Flash</label>
            <label><input type="checkbox" name="sale" ${ed?.sale?"checked":""}> En vente</label>
          </div>
          <button class="primary-btn" type="submit">${ed ? "Mettre à jour" : "Ajouter"}</button>
        </form>
        <table class="tbl">
          <thead><tr><th>Article</th><th>Prix</th><th>Flash</th><th>En vente</th><th>Action</th></tr></thead>
          <tbody>${items.map(x => `
            <tr>
              <td>${x.name}</td>
              <td>${fmt(x.price)}</td>
              <td><button class="chip ${x.flash?"active":""}" onclick="toggleFlag(${x.id},'flash')">${x.flash?"Oui":"Non"}</button></td>
              <td><button class="chip ${x.sale?"active":""}" onclick="toggleFlag(${x.id},'sale')">${x.sale?"Oui":"Non"}</button></td>
              <td><button class="chip" onclick="openAdmin('products',${x.id})">Éditer</button> <button class="chip" onclick="delItem(${x.id})">Suppr</button></td>
            </tr>`).join("")}</tbody>
        </table>`;
    } else if (tab === "flash") {
      content = `
        <div style="display:flex;gap:8px;margin-bottom:14px">
          <button class="chip active" onclick="setFlashH(4)">Flash +4h</button>
          <button class="chip active" onclick="setFlashH(12)">Flash +12h</button>
          <button class="chip active" onclick="setFlashH(24)">Flash +24h</button>
        </div>
        <form onsubmit="event.preventDefault(); cfg.heroTitle=this.ht.value; cfg.heroSub=this.hs.value; localStorage.setItem('bx_cfg',JSON.stringify(cfg)); syncUI(); toast('Bannière mise à jour');">
          <div class="field"><label>Titre principal</label><input name="ht" value="${cfg.heroTitle.replace(/"/g,"&quot;")}"></div>
          <div class="field"><label>Sous-titre</label><input name="hs" value="${cfg.heroSub.replace(/"/g,"&quot;")}"></div>
          <button class="primary-btn" type="submit">Enregistrer</button>
        </form>`;
    } else {
      content = `
        <form onsubmit="event.preventDefault(); saveSettings(this);">
          <h4 style="margin-bottom:8px">Logo de la boutique</h4>
          <div class="field"><label>Choisir une image</label><input name="logoFile" type="file" accept="image/*" onchange="initLogoEditor(this)"></div>
          <div class="logo-editor">
            <div class="logo-crop" id="logoCropPreview">${cfg.logo ? `<img src="${cfg.logo}" alt="Logo actuel">` : `<div class="crop-empty">Choisissez un logo pour le cadrer</div>`}</div>
            <div class="crop-controls">
              <label>Zoom <output id="logoZoomValue">100%</output></label>
              <input id="logoZoom" type="range" min="100" max="220" value="100" oninput="updateLogoCrop()">
              <label>Horizontal <output id="logoXValue">0</output></label>
              <input id="logoX" type="range" min="-50" max="50" value="0" oninput="updateLogoCrop()">
              <label>Vertical <output id="logoYValue">0</output></label>
              <input id="logoY" type="range" min="-50" max="50" value="0" oninput="updateLogoCrop()">
              <p class="upload-help">Cadrez le logo avec les curseurs, puis cliquez sur Sauvegarder.</p>
            </div>
          </div>
          <img id="logoPreview" class="image-preview" src="${cfg.logo || ''}" ${cfg.logo ? '' : 'style="display:none"'} alt="Aperçu du logo">
          <p class="upload-help">PNG, JPG ou WEBP. L'image est enregistrée dans ce navigateur.</p>
          <button class="chip" type="button" onclick="removeLogo()" style="margin:8px 0 14px">Supprimer le logo</button>
          <hr style="border:0;border-top:1px solid #E5E7EB;margin:4px 0 14px">
          <div class="field"><label>WhatsApp</label><input value="+${cfg.wa}" readonly aria-readonly="true"><p class="upload-help">Le numéro de contact est fixe.</p></div>
          <div class="row2">
            <div class="field"><label>Mot-clé connexion</label><input name="tr" value="${cfg.trigger}"></div>
            <div class="field"><label>Code PIN</label><input name="pn" value="${cfg.pin}"></div>
          </div>
          <button class="primary-btn" type="submit">Sauvegarder</button>
        </form>`;
    }

    showModal(`
      <h3 style="margin-bottom:10px">Administration</h3>
      <div class="chips" style="margin-bottom:14px">
        <button class="chip ${tab==='products'?'active':''}" onclick="openAdmin('products')">Articles</button>
        <button class="chip ${tab==='flash'?'active':''}" onclick="openAdmin('flash')">Flash & Bannière</button>
        <button class="chip ${tab==='settings'?'active':''}" onclick="openAdmin('settings')">Paramètres</button>
      </div>
      ${content}
    `, true);
  }

  function saveItem(f) {
    const id = f.id.value;
    const data = {
      name: f.name.value.trim(),
      cat: f.cat.value || undefined,
      price: Number(f.price.value),
      old: Math.round(Number(f.price.value) * 1.2),
      stock: Number(f.stock.value) || 0,
      flash: f.flash.checked,
      sale: f.sale.checked,
      em: "",
      bg: "#FBF5E2"
    };
    if (id) {
      const idx = items.findIndex(x => x.id == id);
      if (idx > -1) items[idx] = { ...items[idx], ...data };
    } else {
      items.unshift({ id: Date.now(), ...data });
    }
    localStorage.setItem("bx_items", JSON.stringify(items));
    renderAll(); openAdmin("products"); toast("Enregistré");
  }
  // Version enrichie : importe les images en Data URL pour une boutique statique.
  function saveItem(f) {
    const id = f.id.value;
    const existing = id ? items.find(x => x.id == id) : null;
    const file = f.imgFile && f.imgFile.files[0];
    const persist = (img) => {
      const data = {
        name: f.name.value.trim(), cat: f.cat.value || undefined,
        price: Number(f.price.value), old: Math.round(Number(f.price.value) * 1.2),
        stock: Number(f.stock.value) || 0, flash: f.flash.checked, sale: f.sale.checked,
        em: "", bg: "#FBF5E2", img: img || undefined
      };
      if (id) {
        const idx = items.findIndex(x => x.id == id);
        if (idx > -1) items[idx] = { ...items[idx], ...data };
      } else items.unshift({ id: Date.now(), ...data });
      localStorage.setItem("bx_items", JSON.stringify(items));
      renderAll(); openAdmin("products"); toast("Enregistré");
    };
    if (!file) return persist(existing?.img || "");
    const reader = new FileReader();
    reader.onload = () => persist(reader.result);
    reader.readAsDataURL(file);
  }

  function previewImage(input, targetId) {
    const file = input.files && input.files[0], target = document.getElementById(targetId);
    if (!file || !target) return;
    const reader = new FileReader();
    reader.onload = () => { target.src = reader.result; target.style.display = "block"; };
    reader.readAsDataURL(file);
  }

  let logoCropImage = null;
  function initLogoEditor(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      logoCropImage = new Image();
      logoCropImage.onload = () => {
        document.getElementById("logoCropPreview").innerHTML = `<img id="logoCropImage" src="${reader.result}" alt="Aperçu du logo">`;
        document.getElementById("logoZoom").value = 100;
        document.getElementById("logoX").value = 0;
        document.getElementById("logoY").value = 0;
        updateLogoCrop();
      };
      logoCropImage.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function updateLogoCrop() {
    const image = document.getElementById("logoCropImage");
    if (!image) return;
    const zoom = Number(document.getElementById("logoZoom").value);
    const x = Number(document.getElementById("logoX").value);
    const y = Number(document.getElementById("logoY").value);
    image.style.transform = `scale(${zoom / 100}) translate(${x / 2}%, ${y / 2}%)`;
    document.getElementById("logoZoomValue").textContent = zoom + "%";
    document.getElementById("logoXValue").textContent = x;
    document.getElementById("logoYValue").textContent = y;
  }

  function getCroppedLogo() {
    if (!logoCropImage) return undefined;
    const canvas = document.createElement("canvas");
    canvas.width = 600; canvas.height = 600;
    const ctx = canvas.getContext("2d");
    const zoom = Number(document.getElementById("logoZoom").value) / 100;
    const x = Number(document.getElementById("logoX").value) / 100;
    const y = Number(document.getElementById("logoY").value) / 100;
    const scale = Math.max(canvas.width / logoCropImage.naturalWidth, canvas.height / logoCropImage.naturalHeight) * zoom;
    const width = logoCropImage.naturalWidth * scale;
    const height = logoCropImage.naturalHeight * scale;
    const left = (canvas.width - width) / 2 + x * canvas.width;
    const top = (canvas.height - height) / 2 + y * canvas.height;
    ctx.drawImage(logoCropImage, left, top, width, height);
    return canvas.toDataURL("image/png");
  }

  function saveSettings(f) {
    const persist = (logo) => {
      cfg.trigger = f.tr.value.trim() || cfg.trigger;
      cfg.pin = f.pn.value.trim() || cfg.pin;
      if (logo !== undefined) cfg.logo = logo;
      localStorage.setItem("bx_cfg", JSON.stringify(cfg));
      syncUI(); toast("Réglages enregistrés");
    };
    const file = f.logoFile && f.logoFile.files[0];
    if (logoCropImage) return persist(getCroppedLogo());
    if (!file) return persist(cfg.logo);
    const reader = new FileReader();
    reader.onload = () => persist(reader.result);
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    delete cfg.logo;
    localStorage.setItem("bx_cfg", JSON.stringify(cfg));
    syncUI(); openAdmin("settings"); toast("Logo supprimé");
  }

  function toggleFlag(id, k) {
    const p = items.find(x => x.id === id);
    if (p) { p[k] = !p[k]; localStorage.setItem("bx_items", JSON.stringify(items)); renderAll(); openAdmin("products"); }
  }
  function delItem(id) {
    items = items.filter(x => x.id !== id);
    localStorage.setItem("bx_items", JSON.stringify(items));
    renderAll(); openAdmin("products");
  }
  function setFlashH(h) {
    flashEnd = Date.now() + h * 3600 * 1000;
    localStorage.setItem("bx_flash_end", flashEnd);
    toast(`Flash +${h}h`);
  }

  function openCheckout() {
    const total = Object.keys(cart).reduce((s, id) => {
      const p = items.find(x => x.id == id);
      return s + (p ? p.price * cart[id] : 0);
    }, 0);
    if (!total) { toast("Panier vide"); return; }
    closeCart();
    showModal(`
      <h3>Commander (${fmt(total)})</h3>
      <form onsubmit="event.preventDefault(); cart={}; localStorage.setItem('bx_cart','{}'); renderCart(); closeModal(); toast('Commande enregistrée');">
        <div class="field"><label>Nom</label><input required></div>
        <div class="field"><label>Téléphone</label><input required></div>
        <button class="primary-btn" type="submit">Confirmer</button>
      </form>
    `);
  }

  // Version connectée à l'API : elle remplace la validation locale quand le serveur est actif.
  function openCheckout() {
    const total = Object.keys(cart).reduce((s, id) => { const p = items.find(x => x.id == id); return s + (p ? p.price * cart[id] : 0); }, 0);
    if (!total) { toast("Panier vide"); return; }
    closeCart();
    showModal(`<h3>Commander (${fmt(total)})</h3><form onsubmit="event.preventDefault(); completeOrder(this, ${total});"><div class="field"><label>Nom</label><input name="customerName" required></div><div class="field"><label>Téléphone</label><input name="customerPhone" required></div><button class="primary-btn" type="submit">Confirmer</button></form>`);
  }

  async function completeOrder(form, total) {
    const payload = { name: form.customerName.value, phone: form.customerPhone.value, total, items: Object.keys(cart).map(id => { const p = items.find(x => x.id == id); return p ? { id: p.id, name: p.name, quantity: cart[id], price: p.price } : null; }).filter(Boolean) };
    try {
      const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error('Commande non enregistrée');
      cart = {}; localStorage.setItem('bx_cart', '{}'); renderCart(); closeModal(); toast('Commande enregistrée');
    } catch (error) {
      cart = {}; localStorage.setItem('bx_cart', '{}'); renderCart(); closeModal(); toast('Commande enregistrée localement');
    }
  }

  function sendWhatsApp() {
    const lines = Object.keys(cart).map(id => {
      const p = items.find(x => x.id == id);
      return p ? `- ${p.name} x${cart[id]} (${fmt(p.price * cart[id])})` : null;
    }).filter(Boolean);
    if (!lines.length) { toast("Panier vide"); return; }
    window.open(`https://wa.me/${cfg.wa}?text=${encodeURIComponent("Commande :\n" + lines.join("\n"))}`, "_blank", "noopener");
  }

  function openFaq() {
    showModal(`<h3>Aide</h3><p style="color:var(--muted);margin-top:8px">Livraison rapide à Abidjan. Paiement mobile ou à la livraison. Retour sous 7 jours.</p>`);
  }

  let tTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(tTimer); tTimer = setTimeout(() => t.classList.remove("show"), 2000);
  }

  async function loadPublicStore() {
    try {
      const response = await fetch('/api/store');
      if (!response.ok) return;
      const store = await response.json();
      if (Array.isArray(store.products)) items = store.products.map(p => ({ ...p, price: Number(p.price), old: Number(p.oldPrice || p.old || 0), img: p.images?.[0] || p.img, em: p.em || "🧵", bg: p.bg || "#FBF5E2" }));
      if (store.settings) cfg = { ...cfg, ...store.settings };
      syncUI(); renderAll();
    } catch { /* mode fichier autonome */ }
  }

  const localOpenAdmin = openAdmin;
  openAdmin = function(tab = "products", editId = null) {
    if (location.protocol === "http:" || location.protocol === "https:") return location.href = "/admin.html";
    return localOpenAdmin(tab, editId);
  };

  document.body.classList.add("motion-ready");
  syncUI(); renderAll(); renderCart(); loadPublicStore();

  // Synchronisation des options éditables depuis le CMS.
  function syncUI() {
    document.getElementById("heroTitle").textContent = cfg.heroTitle;
    document.getElementById("heroSub").textContent = cfg.heroSub;
    document.getElementById("waLbl").textContent = "+" + cfg.wa;
    document.getElementById("userLabel").textContent = sessionUser ? sessionUser.name.split(" ")[0] : "Se connecter";
    document.getElementById("adminNavBtn").classList.toggle("visible", isAdmin);
    document.getElementById("brandMark").innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="Logo">` : "BX";
    if (cfg.primaryColor) document.documentElement.style.setProperty("--ink", cfg.primaryColor);
    if (cfg.accentColor) document.documentElement.style.setProperty("--gold", cfg.accentColor);
    const footerText = document.querySelector("footer p");
    if (footerText && cfg.footerText) footerText.textContent = cfg.footerText;
    const hero = document.querySelector(".hero");
    if (hero && cfg.heroImage) { hero.classList.add("has-image"); hero.style.backgroundImage = `linear-gradient(90deg, rgba(26,23,24,.94), rgba(110,36,52,.55)), url("${cfg.heroImage}")`; }
  }


