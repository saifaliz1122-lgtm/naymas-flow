
const SUPABASE_URL = "https://trowzkxukojplggblvqk.supabase.co";
const SUPABASE_KEY = "sb_publishable_fITh7IeFQliuj29aJDHv2Q_4aYDG1xp";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let products = [];
let cart = [];
let wishlist = [];
let compare = [];
let currentProduct = null;
let currentUser = null;

const $ = id => document.getElementById(id);
const money = amount => `৳${Number(amount || 0).toFixed(0)}`;

function toast(message) {
  const box = $("toast-container");
  if (!box) return;
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = message;
  box.appendChild(item);
  setTimeout(() => item.remove(), 3000);
}

function openModal(id) {
  $(id)?.classList.remove("hidden");
}

function closeModal(id) {
  $(id)?.classList.add("hidden");
}

document.addEventListener("click", e => {
  const close = e.target.closest("[data-close]");
  if (close) closeModal(close.dataset.close);
});

async function loadProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    toast("Products could not be loaded.");
    console.error(error);
    return;
  }

  products = data || [];
  renderProducts();
}

function renderProducts() {
  const grid = $("product-grid");
  const query = ($("search-input")?.value || "").toLowerCase();
  const category = $("category-filter")?.value || "all";
  const stock = $("stock-filter")?.value || "all";
  const sort = $("sort-filter")?.value || "featured";

  let list = products.filter(p => {
    const matchesText = `${p.name} ${p.description || ""}`.toLowerCase().includes(query);
    const matchesCategory = category === "all" || p.category === category;
    const matchesStock =
      stock === "all" ||
      (stock === "in_stock" && p.stock > 5) ||
      (stock === "low_stock" && p.stock > 0 && p.stock <= 5) ||
      (stock === "out_of_stock" && p.stock <= 0);

    return matchesText && matchesCategory && matchesStock;
  });

  if (sort === "price_asc") list.sort((a,b) => a.price-b.price);
  if (sort === "price_desc") list.sort((a,b) => b.price-a.price);

  $("catalog-count").textContent = `${list.length} products`;

  grid.innerHTML = list.length ? list.map(p => `
    <article class="product-card">
      <img src="${escapeHTML(p.image_url || "")}" alt="${escapeHTML(p.name)}">
      <div class="product-card-content">
        <small>${escapeHTML(p.category || "")}</small>
        <h3>${escapeHTML(p.name)}</h3>
        <p class="price">${money(p.price)}</p>
        <p>${p.stock > 0 ? "In stock" : "Out of stock"}</p>
        <button class="btn btn-rose btn-sm" data-view="${p.id}">View Details</button>
        <button class="btn btn-outline btn-sm" data-add="${p.id}">Add to Bag</button>
      </div>
    </article>
  `).join("") : "<p>No products found.</p>";
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);
}

document.addEventListener("click", e => {
  const add = e.target.closest("[data-add]");
  const view = e.target.closest("[data-view]");

  if (add) addToCart(add.dataset.add);
  if (view) showProduct(view.dataset.view);
});

function addToCart(id) {
  const p = products.find(x => String(x.id) === String(id));
  if (!p || p.stock < 1) return toast("Product is out of stock.");

  const item = cart.find(x => String(x.id) === String(id));
  if (item) {
    if (item.qty >= p.stock) return toast("Stock limit reached.");
    item.qty++;
  } else {
    cart.push({ id:p.id, name:p.name, price:p.price, image:p.image_url, qty:1 });
  }

  renderCart();
  toast("Added to shopping bag.");
}

function renderCart() {
  $("cart-count").textContent = cart.reduce((s,x) => s+x.qty,0);
  $("cart-items").innerHTML = cart.length ? cart.map(x => `
    <div class="summary-row">
      <span>${escapeHTML(x.name)} × ${x.qty}</span>
      <strong>${money(x.price*x.qty)}</strong>
      <button data-remove="${x.id}">Remove</button>
    </div>
  `).join("") : "<p>Your bag is empty.</p>";

  updateSummary();
}

function updateSummary() {
  const subtotal = cart.reduce((s,x) => s+x.price*x.qty,0);
  const gift = $("gift-wrap-toggle")?.checked ? 80 : 0;
  const delivery = $("co-zone")?.value === "outside_sylhet" ? 150 : 60;

  $("sum-subtotal").textContent = money(subtotal);
  $("sum-gift").textContent = money(gift);
  $("sum-delivery").textContent = money(delivery);
  $("sum-total").textContent = money(subtotal+gift+delivery);
}

document.addEventListener("click", e => {
  const remove = e.target.closest("[data-remove]");
  if (!remove) return;
  cart = cart.filter(x => String(x.id) !== remove.dataset.remove);
  renderCart();
});

async function showProduct(id) {
  const p = products.find(x => String(x.id) === String(id));
  if (!p) return;
  currentProduct = p;
  $("pm-image").src = p.image_url || "";
  $("pm-image").alt = p.name;
  $("pm-title").textContent = p.name;
  $("pm-category").textContent = p.category || "";
  $("pm-price").textContent = money(p.price);
  $("pm-stock").textContent = p.stock > 0 ? `${p.stock} in stock` : "Out of stock";
  $("pm-description").textContent = p.description || "";
  openModal("product-modal");
}

$("pm-add-cart").addEventListener("click", () => {
  if (currentProduct) addToCart(currentProduct.id);
});

$("cart-open-btn").addEventListener("click", () => {
  openModal("cart-drawer");
  renderCart();
});

$("wishlist-open-btn").addEventListener("click", () => openModal("wishlist-drawer"));
$("compare-open-btn").addEventListener("click", () => openModal("compare-modal"));
$("account-open-btn").addEventListener("click", () => openModal("account-modal"));
$("footer-account-btn").addEventListener("click", () => openModal("account-modal"));

async function refreshAccount() {
  const { data } = await db.auth.getSession();
  currentUser = data.session?.user || null;
  $("account-label").textContent = currentUser ? "Account" : "Sign In";
  $("auth-view").classList.toggle("hidden", !!currentUser);
  $("account-dashboard-view").classList.toggle("hidden", !currentUser);
  if (currentUser) loadOrders();
}

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({
    email:$("login-email").value,
    password:$("login-password").value
  });
  if (error) return toast(error.message);
  toast("Signed in successfully.");
  refreshAccount();
});

$("register-form").addEventListener("submit", async e => {
  e.preventDefault();
  const { error } = await db.auth.signUp({
    email:$("reg-email").value,
    password:$("reg-password").value,
    options:{ data:{ full_name:$("reg-name").value } }
  });
  if (error) return toast(error.message);
  toast("Registration submitted. Check your email.");
});

$("logout-btn").addEventListener("click", async () => {
  await db.auth.signOut();
  refreshAccount();
});

async function loadOrders() {
  const { data, error } = await db.from("orders")
    .select("*").eq("user_id",currentUser.id)
    .order("created_at",{ascending:false});

  if (error) return;
  $("orders-list").innerHTML = (data || []).map(o => `
    <div class="summary-box">
      <strong>Order #${o.id}</strong>
      <p>${escapeHTML(o.status || "Pending")}</p>
      <strong>${money(o.total)}</strong>
    </div>
  `).join("") || "<p>No orders yet.</p>";
}

$("checkout-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (!cart.length) return toast("Your bag is empty.");

  const name = $("co-name").value.trim();
  const phone = $("co-phone").value.trim();
  const address = $("co-address").value.trim();
  const zone = $("co-zone").value;
  const subtotal = cart.reduce((s,x) => s+x.price*x.qty,0);
  const gift = $("gift-wrap-toggle").checked ? 80 : 0;
  const delivery = zone === "outside_sylhet" ? 150 : 60;
  const total = subtotal+gift+delivery;

  const { data: order, error } = await db.from("orders").insert({
    user_id: currentUser?.id || null,
    customer_name:name,
    phone,
    address,
    delivery_zone:zone,
    subtotal,
    delivery_fee:delivery,
    total,
    note:$("co-note").value,
    status:"Pending"
  }).select().single();

  if (error) return toast("Order failed: "+error.message);

  const items = cart.map(x => ({
    order_id:order.id,
    product_id:x.id,
    product_name:x.name,
    quantity:x.qty,
    unit_price:x.price
  }));

  const { error:itemError } = await db.from("order_items").insert(items);
  if (itemError) {
    toast("Order created but item save failed. Contact support.");
    console.error(itemError);
    return;
  }

  cart = [];
  renderCart();
  $("checkout-form").reset();
  updateSummary();
  closeModal("cart-drawer");
  toast("Order placed successfully!");
});

["search-input","category-filter","stock-filter","sort-filter"].forEach(id => {
  $(id).addEventListener("input",renderProducts);
  $(id).addEventListener("change",renderProducts);
});

$("co-zone").addEventListener("change",updateSummary);
$("gift-wrap-toggle").addEventListener("change",updateSummary);

$("theme-toggle-btn").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme-icon").textContent = dark ? "☀" : "☾";
});

$("mobile-menu-btn").addEventListener("click", () => {
  $("main-nav").classList.toggle("open");
});

document.querySelectorAll("[data-category]").forEach(link => {
  link.addEventListener("click", () => {
    $("category-filter").value = link.dataset.category;
    renderProducts();
  });
});

$("year").textContent = new Date().getFullYear();

db.auth.onAuthStateChange(() => refreshAccount());

refreshAccount();
loadProducts();
updateSummary();
