import { db, F, A, isOwner, whenUser } from "./firebase.js";
import { $, $$, esc, peso, toast, friendly } from "./app.js";
import { CFG } from "./config.js";
import { mountChat, shrinkImg } from "./chat.js";
import { STATUS, flow, sc } from "./status.js";
import { STARTER } from "./products.js";
const u = await whenUser();
if (!isOwner(u)) {
  $("#gate").hidden = false; $("#panel").hidden = true;
  if (u && u.email === CFG.ownerEmail) { // right account, email not verified yet
    $("#vbox").hidden = false;
    $("#vsend").onclick = () => A.sendEmailVerification(u).then(() => toast("Verification email sent. Check your inbox and spam.")).catch(e => toast(friendly(e)));
    $("#vdone").onclick = async () => { await u.reload(); await u.getIdToken(true); location.reload(); };
  }
  throw 0;
}
$("#gate").hidden = true; $("#panel").hidden = false;
const tabs = $$("[data-tab]"), panes = ["overview", "orders", "calendar", "products", "customers", "site", "chats"];
const TITLES = { overview: ["Overview", "A quick look at your shop today."], orders: ["Orders", "Review, confirm and track every order."], calendar: ["Production calendar", "What needs to be baked, and when."], products: ["Products", "Manage what customers can order."], customers: ["Customers", "Everyone who has an account."], site: ["Site settings", "Homepage text, contact details and payments."], chats: ["Chats", "Message your customers."] };
const show = t => { tabs.forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t)); panes.forEach(p => $("#" + p).hidden = p !== t); const [h1, sub] = TITLES[t] || ["Admin", ""]; $("#adtitle").textContent = h1; $("#adsub").textContent = sub; history.replaceState(null, "", "#" + t); };
tabs.forEach(b => b.onclick = () => show(b.dataset.tab)); show(panes.includes(location.hash.slice(1)) ? location.hash.slice(1) : "overview");
const err = e => toast(friendly(e));
// ---------- data
let orders = [], filter = "All", users = [], prods = [];
const day = t => { const d = t?.toDate?.(); return d ? d.toLocaleDateString([], { month: "short", day: "numeric" }) : ""; };
const nextOf = o => { if (o.status === "Cancelled" || o.status === "Completed") return ""; const f = flow(o.method); return f[f.indexOf(o.status) + 1] || ""; };
const openDt = new Set(), OPEN = ["Received", "Confirmed", "Baking", "Baked", "Out for delivery"], isOpenRush = o => o.rush && OPEN.includes(o.status);
const swatch = (h, n) => h ? `<i class="dotc" style="background:${esc(h)}"></i> ${esc(n || h)}${n ? ` <small class="note">${esc(h)}</small>` : ""}` : "";
const dlist = rows => `<dl class="spec">${rows.filter(r => r[1] !== "" && r[1] != null).map(([k, v, raw]) => `<dt>${esc(k)}</dt><dd>${raw ? v : esc(v)}</dd>`).join("")}</dl>`;
const ul = a => `<ul class="tl">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
function sheet(o) {
  const d = o.details || {}, custom = o.kind === "custom" && d.layers, tops = d.toppings && d.toppings !== "None";
  const th = (o.preview ? `<div class="cap">Design preview</div><img class="thumb" src="${o.preview}" alt="Cake design preview. Tap to enlarge.">` : "") + (o.refImg ? `<div class="cap">Customer reference photo</div><img class="thumb" src="${o.refImg}" alt="Customer reference photo. Tap to enlarge.">` : "");
  const design = custom ? `<h4>Cake design</h4>${dlist([["Occasion", d.occasion], ["Layers", String(d.layers)], ["Shape", d.shape], ["Size", d.size], ["Sponge flavor", d.flavor], ["Filling", d.filling], ["Frosting", d.frosting], ["Main color", swatch(d.color, d.colorName), 1], ["Accent color", swatch(d.accent, d.accentName), 1], ["Side finish", d.finish], ["Border", d.border], ["Toppings", tops ? ul(d.toppings.split(", ")) : "None", tops], ["Number topper", d.number], ["Message on cake", d.message ? "“" + d.message + "”" : ""], ["Matching cupcakes", d.cupcakes === "Yes" ? "Yes (6)" : ""], ["Quantity", String(o.qty || 1)], ["Design notes", o.notes]])}` : (o.items || []).length ? `<h4>Items</h4>${ul(o.items.map(i => `${i.qty} × ${i.name} (${i.size}${i.opts?.flavor ? ", " + i.opts.flavor : ""}${i.opts?.filling ? ", " + i.opts.filling : ""}${i.opts?.msg ? ", message: " + i.opts.msg : ""})`))}` : "";
  const dmap = o.method === "Delivery" && o.address ? `<div class="dmap"><iframe title="Delivery map for ${esc(o.name)}" loading="lazy" src="https://www.google.com/maps?q=${encodeURIComponent(o.address)}&output=embed"></iframe><a class="btn ghost sm" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.address)}" target="_blank" rel="noopener">Get directions</a></div>` : "";
  const cust = `<h4>Customer and delivery</h4>${dlist([["Name", o.name], ["Phone", o.phone], ["Email", o.email], ["Method", o.method], ["Address", o.address], ["Needed on", `${o.date}${o.time ? ", " + o.time : ""}`], ["Payment", o.payment], ["Notes", custom ? "" : o.notes]])}${dmap}`;
  return `<div class="sheet">${th ? `<div class="imgs">${th}</div>` : ""}<div>${design}${cust}</div></div>`;
}
const row = o => {
  const nx = nextOf(o), open = openDt.has(o.id);
  return `<tr class="o${isOpenRush(o) ? " rushrow" : ""}"><td><b>${esc(o.ref || o.id.slice(0, 6))}</b>${o.rush ? ' <span class="rush">RUSH</span>' : ""}<br><small class="note">${o.kind === "custom" ? "Custom" : "Order"} · ${day(o.createdAt)}</small></td><td><b>${esc(o.name)}</b><br><small class="note">${esc(o.phone)}</small></td><td class="dt">${esc(o.summary)}</td><td>${esc(o.date)}<br><small class="note">${esc(o.time || "")}<br>${esc(o.method)}</small></td><td><b>${peso(o.total)}</b>${o.deliveryFee ? `<br><small class="note">incl. ${peso(o.deliveryFee)} delivery</small>` : ""}${o.payment ? `<br><small class="note">${esc(o.payment)}</small>` : ""}</td><td><select class="st" data-p="${o.id}" aria-label="Payment status">${["Unpaid", "Paid", "Refunded"].map(x => `<option${x === (o.payStatus || "Unpaid") ? " selected" : ""}>${x}</option>`).join("")}</select></td><td>${o.status === "Cancelled" ? `<span class="badge ${sc(o.status)}">Cancelled</span><br><small class="note">${o.cancelledBy === "customer" ? "By customer" : "Status locked"}</small>` : `<select class="st ${sc(o.status)}" data-s="${o.id}" aria-label="Order status">${Object.keys(STATUS).filter(x => x !== "Cancelled").map(x => `<option${x === o.status ? " selected" : ""}>${x}</option>`).join("")}</select>`}</td><td><div class="acts2"><button class="btn ghost sm" data-dt="${o.id}">${open ? "Hide" : "Details"}</button>${o.kind === "custom" && o.status === "Received" ? `<button class="btn sm" data-ap="${o.id}">${o.rush ? "Confirm rush" : "Approve"}</button>` : nx ? `<button class="btn sm" data-st="${o.id}" data-v="${nx}">${o.rush && o.status === "Received" ? "Confirm rush" : nx + " →"}</button>` : ""}${o.status !== "Cancelled" && o.status !== "Completed" ? `<button class="btn danger sm" data-cx="${o.id}">Cancel</button>` : ""}<button class="btn ghost sm" data-chat="${o.uid}" data-n="${esc(o.name)}">Chat</button></div></td></tr><tr class="dr" id="dr-${o.id}"${open ? "" : " hidden"}><td colspan="8">${sheet(o)}</td></tr>`;
};
function drawOverview() {
  const cnt = s => orders.filter(o => s.includes(o.status)).length, sales = orders.filter(o => o.status === "Completed").reduce((a, o) => a + o.total, 0);
  $("#stats").innerHTML = [[orders.length, "Total orders"], [cnt(["Received", "Confirmed", "Baking", "Baked", "Out for delivery"]), "Pending"], [cnt(["Completed"]), "Completed"], [peso(sales), "Total sales"], [cnt(["Received"]), "New / to review"], [orders.filter(isOpenRush).length, "Rush orders"]].map(([b, l]) => `<div class="stat"><b>${b}</b><span>${l}</span></div>`).join("");
  $("#recent").innerHTML = orders.slice(0, 6).map(o => `<tr><td><b>${esc(o.name)}</b><br><small class="note">${esc(o.summary)}</small></td><td><span class="badge ${sc(o.status)}">${esc(o.status)}</span></td><td>${peso(o.total)}</td></tr>`).join("") || '<tr><td>No orders yet.</td></tr>';
  const pop = {}; orders.filter(o => o.status !== "Cancelled").forEach(o => { if (o.items) o.items.forEach(i => pop[i.name] = (pop[i.name] || 0) + i.qty); else if (o.kind === "custom") pop["Custom cakes"] = (pop["Custom cakes"] || 0) + (o.qty || 1); else if (o.details?.item) pop[o.details.item] = (pop[o.details.item] || 0) + (o.details.qty || 1); });
  $("#popular").innerHTML = Object.entries(pop).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, q]) => `<tr><td><b>${esc(n)}</b></td><td>${q} sold</td></tr>`).join("") || '<tr><td>No data yet.</td></tr>';
}
function drawOrders() {
  $("#filter").innerHTML = ["All", "Rush", ...Object.keys(STATUS)].map(s => `<button class="cbtn" data-f="${s}" aria-pressed="${s === filter}">${s}${s === "All" ? "" : " (" + (s === "Rush" ? orders.filter(isOpenRush).length : orders.filter(o => o.status === s).length) + ")"}</button>`).join("");
  const l = orders.filter(o => filter === "All" ? true : filter === "Rush" ? isOpenRush(o) : o.status === filter); $("#olist").innerHTML = l.length ? l.map(row).join("") : '<tr><td colspan="8">No orders here.</td></tr>';
  const pend = orders.filter(o => o.status === "Received").length, badge = $("#orderbadge"); if (badge) { badge.textContent = pend; badge.hidden = !pend; }
}
function drawCustomers() {
  $("#clist2").innerHTML = users.length ? users.map(c => { const os = orders.filter(o => o.uid === c.id); return `<tr><td><b>${esc(c.name || "—")}</b></td><td>${esc(c.email || "")}</td><td>${esc(c.phone || "")}</td><td>${os.length}</td><td>${peso(os.filter(o => o.status === "Completed").reduce((a, o) => a + o.total, 0))}</td><td>${os[0] ? esc(os[0].summary) + `<br><small class="note">${esc(os[0].status)}</small>` : "—"}</td></tr>`; }).join("") : '<tr><td colspan="6">No registered customers yet.</td></tr>';
}
function drawCalendar() {
  const now = Date.now(), todayStr = new Date().toDateString();
  const due = orders.filter(o => o.status !== "Cancelled" && o.status !== "Completed" && o.needMs).sort((a, b) => a.needMs - b.needMs);
  let lastDate = "";
  $("#calbody").innerHTML = due.length ? due.map(o => {
    const d = new Date(o.needMs), dateStr = d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }), isToday = d.toDateString() === todayStr, overdue = o.needMs < now, rowCls = overdue ? "overdue" : isToday ? "today" : "", group = dateStr !== lastDate ? (lastDate = dateStr, `<tr class="dgroup"><td colspan="5">${dateStr}${isToday ? ' <span class="caltag today">Today</span>' : ""}${overdue ? ' <span class="caltag overdue">Overdue</span>' : ""}</td></tr>`) : "";
    return `${group}<tr class="${rowCls}${o.rush ? " rush" : ""}"><td>${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</td><td><b>${esc(o.ref || o.id.slice(0, 6))}</b><br><small class="note">${esc(o.name)}</small>${o.rush ? ' <span class="rush">RUSH</span>' : ""}</td><td>${esc(o.summary)}</td><td>${esc(o.method)}</td><td><span class="badge ${sc(o.status)}">${esc(o.status)}</span></td></tr>`;
  }).join("") : '<tr><td colspan="5">Nothing due. All caught up.</td></tr>';
}
F.onSnapshot(F.query(F.collection(db, "orders"), F.orderBy("createdAt", "desc"), F.limit(200)), s => { orders = s.docs.map(d => ({ id: d.id, ...d.data() })); drawOverview(); drawOrders(); drawCustomers(); drawCalendar(); }, err);
F.onSnapshot(F.query(F.collection(db, "users"), F.limit(200)), s => { users = s.docs.map(d => ({ id: d.id, ...d.data() })); drawCustomers(); }, err);
const ol = $("#olist");
async function setStatus(id, v) {
  const o = orders.find(x => x.id === id); if (!o || o.status === v) return;
  try {
    await F.updateDoc(F.doc(db, "orders", id), { status: v, statusHistory: F.arrayUnion({ s: v, t: Date.now() }) }); toast("Marked as " + v);
    if ($("#notify").checked && v !== "Received") { // optional chat message to the customer
      const tref = F.doc(db, "chats", o.uid), t = `Order update${o.ref ? " (" + o.ref + ")" : ""}: ${v}. ${STATUS[v] || ""}`;
      await F.setDoc(tref, { name: o.name, email: o.email, unreadCustomer: true, lastMessage: "Order update: " + v, updatedAt: F.serverTimestamp() }, { merge: true });
      await F.addDoc(F.collection(tref, "messages"), { from: "owner", at: F.serverTimestamp(), text: t });
    }
  } catch (x) { err(x); }
}
ol.addEventListener("change", e => { const t = e.target; if (t.dataset.s) setStatus(t.dataset.s, t.value); else if (t.dataset.p) F.updateDoc(F.doc(db, "orders", t.dataset.p), { payStatus: t.value }).then(() => toast("Payment updated")).catch(err); });
ol.addEventListener("click", e => { const a = e.target.closest("[data-ap]"), x = e.target.closest("[data-cx]"), c = e.target.closest("[data-chat]"), st = e.target.closest("[data-st]"), dt = e.target.closest("[data-dt]"); if (dt) { const id = dt.dataset.dt, r = document.getElementById("dr-" + id); r.hidden = !r.hidden; r.hidden ? openDt.delete(id) : openDt.add(id); dt.textContent = r.hidden ? "Details" : "Hide"; } if (st) setStatus(st.dataset.st, st.dataset.v); if (a) setStatus(a.dataset.ap, "Confirmed"); if (x && confirm("Cancel this order?")) setStatus(x.dataset.cx, "Cancelled"); if (c) openChat(c.dataset.chat, c.dataset.n); });
$("#filter").onclick = e => { const b = e.target.closest("[data-f]"); if (b) { filter = b.dataset.f; drawOrders(); } };
// ---------- products
const pf = $("#pform"); let editId = "", pimg = "";
$("#pcat").innerHTML = CFG.categories.map(c => `<option>${esc(c)}</option>`).join("");
const sizesTxt = s => (s || []).map(z => `${z.n}:${z.p || 0}${z.s ? ":" + z.s : ""}`).join(", ");
const parseSizes = t => t.split(",").map(x => x.trim()).filter(Boolean).map(x => { const [n, p, s] = x.split(":").map(y => y.trim()); return { n, p: Number(p) || 0, ...(s ? { s } : {}) }; });
pf.photo.onchange = async e => { const x = e.target.files[0]; if (!x) return; try { pimg = await shrinkImg(x, 700, .75); $("#pprev").src = pimg; $("#pprev").hidden = false; } catch (er) { toast("Could not read that image."); } };
function resetForm() { pf.reset(); editId = ""; pimg = ""; $("#pprev").hidden = true; $("#ptitle").textContent = "Add product"; $("#pcancel").hidden = true; pf.available.checked = true; pf.pop.value = 50; }
$("#pcancel").onclick = resetForm;
pf.onsubmit = async e => {
  e.preventDefault();
  const d = { name: pf.name.value.trim(), desc: pf.desc.value.trim(), category: pf.category.value, price: Number(pf.price.value), pop: Number(pf.pop.value) || 0, sizes: parseSizes(pf.sizes.value), featured: pf.featured.checked, bestseller: pf.bestseller.checked, available: pf.available.checked };
  if (pimg) d.img = pimg;
  try { if (editId) await F.setDoc(F.doc(db, "menu", editId), d, { merge: true }); else await F.addDoc(F.collection(db, "menu"), { ...d, createdAt: F.serverTimestamp() }); sessionStorage.removeItem("yc_prod"); toast("Product saved"); resetForm(); } catch (x) { err(x); }
};
F.onSnapshot(F.collection(db, "menu"), s => {
  prods = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  $("#plist").innerHTML = prods.length ? prods.map(p => `<tr><td>${p.img ? `<img src="${esc(p.img)}" alt="" width="44" height="44" style="border-radius:8px;object-fit:cover">` : ""}</td><td><b>${esc(p.name)}</b><br><small class="note">${esc(p.desc || "")}</small></td><td>${esc(p.category || "")}</td><td>${peso(p.price)}</td><td>${p.available === false ? "Hidden" : "Available"}${p.featured ? "<br><small class='note'>Featured</small>" : ""}${p.bestseller ? "<br><small class='note'>Best seller</small>" : ""}</td><td><div class="acts2"><button class="btn ghost sm" data-e="${p.id}">Edit</button> <button class="btn ghost sm" data-a="${p.id}">${p.available === false ? "Show" : "Hide"}</button> <button class="btn danger sm" data-d="${p.id}">Delete</button></div></td></tr>`).join("") : '<tr><td colspan="6">No products yet. Add one, or load the starter products.</td></tr>';
  sessionStorage.removeItem("yc_prod");
}, err);
$("#plist").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const id = b.dataset.e || b.dataset.a || b.dataset.d, p = prods.find(x => x.id === id); if (!p) return;
  if (b.dataset.a) F.updateDoc(F.doc(db, "menu", id), { available: p.available === false }).catch(err);
  else if (b.dataset.d) { if (confirm("Delete this product?")) F.deleteDoc(F.doc(db, "menu", id)).catch(err); }
  else { editId = id; pf.name.value = p.name || ""; pf.desc.value = p.desc || ""; pf.category.value = p.category || CFG.categories[0]; pf.price.value = p.price; pf.pop.value = p.pop ?? 50; pf.sizes.value = sizesTxt(p.sizes); pf.featured.checked = !!p.featured; pf.bestseller.checked = !!p.bestseller; pf.available.checked = p.available !== false; pimg = ""; $("#pprev").src = p.img || ""; $("#pprev").hidden = !p.img; $("#ptitle").textContent = "Edit product"; $("#pcancel").hidden = false; pf.scrollIntoView({ behavior: "smooth" }); }
};
$("#seed").onclick = async () => { try { for (const { id, ...p } of STARTER) await F.addDoc(F.collection(db, "menu"), { ...JSON.parse(JSON.stringify(p)), createdAt: F.serverTimestamp() }); toast("Starter products loaded"); } catch (x) { err(x); } };
// ---------- site settings
const sf = $("#sf");
$("#paycfg").innerHTML = CFG.defaults.payments.map(p => `<div class="pay"><input type="checkbox" name="on_${p.id}" aria-label="Enable ${esc(p.label)}"><span style="flex:1"><b>${esc(p.label)}</b><input name="note_${p.id}" placeholder="Instructions shown to customers (for example your account number)" style="margin-top:.4rem"></span></div>`).join("");
F.getDoc(F.doc(db, "settings", "site")).then(d => {
  const s = { ...CFG.defaults, ...(d.exists() ? d.data() : {}) };
  for (const k of ["heroTitle", "heroText", "promo", "phone", "email", "address", "hours", "deliveryFee"]) sf[k].value = s[k] ?? "";
  CFG.defaults.payments.forEach(p => { const q = (s.payments || []).find(x => x.id === p.id) || p; sf["on_" + p.id].checked = !!q.on; sf["note_" + p.id].value = q.note || ""; });
}).catch(() => { });
sf.onsubmit = async e => {
  e.preventDefault(); const v = k => sf[k].value.trim();
  const d = { heroTitle: v("heroTitle"), heroText: v("heroText"), promo: v("promo"), phone: v("phone"), email: v("email"), address: v("address"), hours: v("hours"), deliveryFee: Number(v("deliveryFee")) || 0, payments: CFG.defaults.payments.map(p => ({ id: p.id, label: p.label, on: sf["on_" + p.id].checked, note: v("note_" + p.id) })) };
  try { await F.setDoc(F.doc(db, "settings", "site"), d, { merge: true }); sessionStorage.removeItem("yc_set"); $("#sm").textContent = "Saved. The website now uses these settings."; } catch (x) { err(x); }
};
// ---------- chats (list on the left, conversation on the right; on phones one at a time)
let un = null; const inbox = $("#inbox");
function openChat(uid, name) { show("chats"); inbox.classList.add("open"); $("#cwrap").hidden = false; $("#cph").hidden = true; un && un(); un = mountChat($("#cbox"), uid, "owner", { name: name || "Customer" }); $$(".thread").forEach(b => b.classList.toggle("on", b.dataset.u === uid)); }
$("#back").onclick = () => inbox.classList.remove("open");
const when = t => { const d = t?.toDate?.(); return d ? (d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" })) : ""; };
F.onSnapshot(F.query(F.collection(db, "chats"), F.orderBy("updatedAt", "desc"), F.limit(50)), s => {
  $("#clist").innerHTML = s.docs.length ? s.docs.map(d => { const c = d.data(); return `<button class="thread" data-u="${d.id}" data-n="${esc(c.name || c.email || "Customer")}">${c.unreadOwner ? '<i class="dot" aria-label="New message"></i>' : ""}<b>${esc(c.name || c.email || "Customer")}</b><span>${esc(c.lastMessage || "")} · ${when(c.updatedAt)}</span></button>`; }).join("") : '<p class="empty">No customer messages yet.</p>';
  $$("[data-u]").forEach(b => b.onclick = () => openChat(b.dataset.u, b.dataset.n));
  const n = s.docs.filter(d => d.data().unreadOwner).length; $("#cbadge").textContent = n ? ` (${n})` : "";
}, err);
