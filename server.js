const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const ENV_FILE = path.join(ROOT, ".env");
if (fs.existsSync(ENV_FILE)) {
  fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/).forEach(line => {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  });
}
const DB_FILE = path.join(ROOT, "data", "store.sqlite");
const SEED_FILE = path.join(ROOT, "initial-store.json");
const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@mienmo.shop";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const sessions = new Map();
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const database = new DatabaseSync(DB_FILE);
database.exec("CREATE TABLE IF NOT EXISTS shop_store (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)");
if (!database.prepare("SELECT id FROM shop_store WHERE id = 1").get()) {
  database.prepare("INSERT INTO shop_store (id, payload, updated_at) VALUES (1, ?, ?)").run(fs.readFileSync(SEED_FILE, "utf8"), new Date().toISOString());
}

function readDb() {
  return JSON.parse(database.prepare("SELECT payload FROM shop_store WHERE id = 1").get().payload);
}
function writeDb(db) {
  database.prepare("UPDATE shop_store SET payload = ?, updated_at = ? WHERE id = 1").run(JSON.stringify(db), new Date().toISOString());
}
function json(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}
function body(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => { data += chunk; if (data.length > 12 * 1024 * 1024) req.destroy(); });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error("JSON invalide")); } });
    req.on("error", reject);
  });
}
function tokenFor(req) {
  const value = req.headers.authorization || "";
  return value.startsWith("Bearer ") ? value.slice(7) : "";
}
function isAdmin(req) {
  const session = sessions.get(tokenFor(req));
  return Boolean(session && session.expires > Date.now());
}
function requireAdmin(req, res) {
  if (!isAdmin(req)) { json(res, 401, { error: "Authentification requise" }); return false; }
  return true;
}
function safeText(value, fallback = "") { return String(value ?? fallback).trim().slice(0, 5000); }
function id() { return crypto.randomUUID(); }
function hashPassword(value) { return crypto.createHash("sha256").update(value).digest(); }
function sameSecret(a, b) {
  const left = hashPassword(a || ""), right = hashPassword(b || "");
  return crypto.timingSafeEqual(left, right);
}
function publicProduct(p) {
  return { ...p, images: Array.isArray(p.images) ? p.images : [] };
}
function staticFile(req, res) {
  let requested = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (requested === "/") requested = "/index.html";
  if (requested === "/admin") requested = "/admin.html";
  const file = path.normalize(path.join(ROOT, requested));
  if (!file.startsWith(ROOT)) return json(res, 403, { error: "Accès refusé" });
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) return json(res, 404, { error: "Fichier introuvable" });
    const types = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml" };
    res.writeHead(200, { "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const route = url.pathname;
  if (!route.startsWith("/api/")) return staticFile(req, res);
  try {
    const db = readDb();
    if (req.method === "POST" && route === "/api/auth/login") {
      const data = await body(req);
      if (!ADMIN_PASSWORD) return json(res, 503, { error: "Configurez ADMIN_PASSWORD avant de vous connecter." });
      if (safeText(data.email).toLowerCase() !== ADMIN_EMAIL.toLowerCase() || !sameSecret(data.password, ADMIN_PASSWORD)) return json(res, 401, { error: "Identifiants incorrects" });
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { email: ADMIN_EMAIL, expires: Date.now() + 8 * 60 * 60 * 1000 });
      return json(res, 200, { token, user: { email: ADMIN_EMAIL } });
    }
    if (route === "/api/auth/me") return json(res, 200, { authenticated: isAdmin(req), email: sessions.get(tokenFor(req))?.email || null });
    if (req.method === "POST" && route === "/api/orders") {
      const data = await body(req);
      const items = Array.isArray(data.items) ? data.items : [];
      if (!safeText(data.name) || !safeText(data.phone) || !items.length) return json(res, 400, { error: "Informations de commande incomplètes" });
      const order = { id: id(), createdAt: new Date().toISOString(), name: safeText(data.name, "Client"), phone: safeText(data.phone), items, total: Number(data.total) || 0, status: "pending" };
      db.orders.unshift(order);
      const existing = db.customers.find(c => c.phone === order.phone);
      if (existing) { existing.name = order.name; existing.lastOrderAt = order.createdAt; existing.orders = (existing.orders || 0) + 1; }
      else db.customers.push({ id: id(), name: order.name, phone: order.phone, createdAt: order.createdAt, lastOrderAt: order.createdAt, orders: 1 });
      writeDb(db); return json(res, 201, order);
    }
    if (req.method === "GET" && route === "/api/store") return json(res, 200, { settings: db.settings, products: db.products.map(publicProduct) });
    if (!isAdmin(req)) return json(res, 401, { error: "Authentification requise" });
    if (req.method === "GET" && route === "/api/stats") {
      const revenue = db.orders.filter(o => o.status !== "cancelled").reduce((sum, o) => sum + Number(o.total || 0), 0);
      const byDay = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const key = d.toISOString().slice(0,10); return { label: d.toLocaleDateString("fr-FR", { weekday: "short" }), value: db.orders.filter(o => o.createdAt?.slice(0,10) === key).reduce((s,o) => s + Number(o.total || 0), 0) }; });
      return json(res, 200, { revenue, orders: db.orders.length, customers: db.customers.length, products: db.products.length, pending: db.orders.filter(o => o.status === "pending").length, chart: byDay, recentOrders: db.orders.slice(0, 8) });
    }
    if (req.method === "GET" && route === "/api/products") return json(res, 200, db.products.map(publicProduct));
    if (req.method === "POST" && route === "/api/products") {
      const data = await body(req); const product = { id: id(), name: safeText(data.name), description: safeText(data.description), category: safeText(data.category, "general"), collection: safeText(data.collection), price: Number(data.price) || 0, oldPrice: Number(data.oldPrice) || 0, stock: Number(data.stock) || 0, flash: Boolean(data.flash), sale: Boolean(data.sale), images: Array.isArray(data.images) ? data.images.slice(0, 8) : [] };
      if (!product.name) return json(res, 400, { error: "Le nom est obligatoire" }); db.products.unshift(product); writeDb(db); return json(res, 201, product);
    }
    const productMatch = route.match(/^\/api\/products\/([^/]+)$/);
    if (productMatch && (req.method === "PUT" || req.method === "DELETE")) {
      const index = db.products.findIndex(p => String(p.id) === productMatch[1]); if (index < 0) return json(res, 404, { error: "Produit introuvable" });
      if (req.method === "DELETE") db.products.splice(index, 1); else { const data = await body(req); db.products[index] = { ...db.products[index], ...data, name: safeText(data.name, db.products[index].name), images: Array.isArray(data.images) ? data.images.slice(0, 8) : db.products[index].images }; }
      writeDb(db); return json(res, 200, { ok: true, product: db.products[index] || null });
    }
    if (req.method === "GET" && route === "/api/orders") return json(res, 200, db.orders);
    const orderMatch = route.match(/^\/api\/orders\/([^/]+)$/);
    if (orderMatch && req.method === "PUT") { const data = await body(req); const order = db.orders.find(o => o.id === orderMatch[1]); if (!order) return json(res, 404, { error: "Commande introuvable" }); order.status = safeText(data.status, order.status); order.updatedAt = new Date().toISOString(); writeDb(db); return json(res, 200, order); }
    if (req.method === "GET" && route === "/api/customers") return json(res, 200, db.customers);
    if (req.method === "GET" && route === "/api/media") return json(res, 200, db.media || []);
    if (req.method === "POST" && route === "/api/media") { const data = await body(req); const asset = { id: id(), name: safeText(data.name, "image"), type: safeText(data.type, "image"), data: safeText(data.data) }; if (!asset.data.startsWith("data:image/")) return json(res, 400, { error: "Image invalide" }); db.media.unshift(asset); writeDb(db); return json(res, 201, asset); }
    const mediaMatch = route.match(/^\/api\/media\/([^/]+)$/);
    if (mediaMatch && req.method === "DELETE") { db.media = (db.media || []).filter(m => m.id !== mediaMatch[1]); writeDb(db); return json(res, 200, { ok: true }); }
    if (req.method === "GET" && route === "/api/settings") return json(res, 200, db.settings);
    if (req.method === "PUT" && route === "/api/settings") { const data = await body(req); db.settings = { ...db.settings, ...data }; writeDb(db); return json(res, 200, db.settings); }
    return json(res, 404, { error: "Route API introuvable" });
  } catch (error) { console.error(error); return json(res, 500, { error: "Erreur serveur" }); }
}

http.createServer(handle).listen(PORT, () => {
  console.log(`MIENMO SHOP disponible sur http://localhost:${PORT}`);
  if (!ADMIN_PASSWORD) console.warn("ADMIN_PASSWORD n'est pas défini : configurez-le avant la connexion administrateur.");
});
