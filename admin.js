
const SUPABASE_URL = "https://trowzkxukojplggblvqk.supabase.co";
const SUPABASE_KEY = "sb_publishable_fITh7IeFQliuj29aJDHv2Q_4aYDG1xp";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = id => document.getElementById(id);

async function adminLogin() {
  const email = $("email").value.trim();
  const password = $("password").value;

  $("loginMessage").textContent = "Checking...";

  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    $("loginMessage").textContent = error.message;
    return;
  }

  await checkAdmin();
}

async function checkAdmin() {
  const { data: { user } } = await db.auth.getUser();

  if (!user) {
    showLogin();
    return;
  }

  // Database must verify admin status using RLS policies.
  const { data, error } = await db.rpc("is_admin");

  if (error || data !== true) {
    $("loginMessage").textContent = "This account is not an authorised admin.";
    await db.auth.signOut();
    showLogin();
    return;
  }

  $("loginBox").style.display = "none";
  $("dashboard").style.display = "block";
  $("adminEmail").textContent = user.email;

  loadProducts();
  loadOrders();
}

function showLogin() {
  $("loginBox").style.display = "block";
  $("dashboard").style.display = "none";
}

async function loadProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("productRows").innerHTML = "<tr><td colspan='4'>Could not load products.</td></tr>";
    return;
  }

  $("productCount").textContent = data.length;

  $("productRows").innerHTML = data.map(p => `
    <tr>
      <td>${escapeText(p.name)}</td>
      <td>৳${Number(p.price).toFixed(2)}</td>
      <td>${Number(p.stock || 0)}</td>
      <td>
        <button class="admin-btn" data-delete="${p.id}">Delete</button>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => deleteProduct(button.dataset.delete));
  });
}

async function addProduct() {
  const name = $("pName").value.trim();
  const price = Number($("pPrice").value);
  const stock = Number($("pStock").value);

  if (!name || !Number.isFinite(price) || price < 0 ||
      !Number.isInteger(stock) || stock < 0) {
    $("productMessage").textContent = "Enter a valid name, price and stock.";
    return;
  }

  const product = {
    name,
    price,
    stock,
    category: $("pCategory").value.trim(),
    image_url: $("pImage").value.trim(),
    description: $("pDescription").value.trim(),
    is_active: true
  };

  const { error } = await db.from("products").insert(product);

  if (error) {
    $("productMessage").textContent = error.message;
    return;
  }

  $("productMessage").textContent = "Product added successfully.";

  ["pName", "pPrice", "pStock", "pCategory", "pImage", "pDescription"]
    .forEach(id => $(id).value = "");

  loadProducts();
}

async function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;

  const { error } = await db.from("products").delete().eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  loadProducts();
}

async function loadOrders() {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("orderRows").innerHTML = "<tr><td colspan='3'>Could not load orders.</td></tr>";
    return;
  }

  $("orderCount").textContent = data.length;

  $("orderRows").innerHTML = data.map(order => `
    <tr>
      <td>${escapeText(String(order.id))}</td>
      <td>৳${Number(order.total || 0).toFixed(2)}</td>
      <td>${escapeText(order.status || "Pending")}</td>
    </tr>
  `).join("");
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

$("loginBtn").addEventListener("click", adminLogin);
$("addProductBtn").addEventListener("click", addProduct);
$("logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut();
  showLogin();
});

db.auth.getSession().then(({ data }) => {
  if (data.session) checkAdmin();
  else showLogin();
});
