import { CFG } from "./config.js";
import { auth, A, db, F, isOwner, whenUser } from "./firebase.js";
import { $, esc, peso, toast, friendly, goLogin, sliders } from "./app.js";
import { loadDesign } from "./design.js";
import { needMsOf, isRush, today } from "./status.js";
import { shrinkImg } from "./chat.js";
import { buildGeo, drawCake, low } from "./cake3d.js";
let D = await loadDesign(); const f = $("#of"), cv = $("#cv"), ctx = cv.getContext("2d");
const chips = (name, label, arr, fmt, on = 0, type = "radio") => `<fieldset><legend>${label}</legend><div class="chips">${arr.map((o, i) => o && o.off ? "" : `<label class="chip"><input type="${type}" name="${name}" value="${i}"${i === (arr[on] && arr[on].off ? arr.findIndex(x => !x.off) : on) ? " checked" : ""}><span>${esc(fmt(o))}</span></label>`).join("")}</div></fieldset>`;
const add = o => o[1] ? ` (+${peso(o[1])})` : "";
const sw = (name, label, def) => `<fieldset><legend>${label}</legend><div class="swatches">${D.colors.map(([n, h]) => `<label class="sw"><input type="radio" name="${name}" value="${h}"${h === def ? " checked" : ""}><span style="background:${h}"></span><i class="sr">${n}</i></label>`).join("")}<label class="custom">Custom <input type="color" name="${name}c" value="${def}" aria-label="${label} custom color"></label></div></fieldset>`;
const HINT = { 1: "Choose how tall and what shape", 2: "Choose the taste inside", 3: "Choose the outside look and colors", 4: "Add decorations on top", 5: "Tell us the occasion and what to write", 6: "Tell us when and how you will get it" };
const grp = (t, body, open) => `<details${open ? " open" : ""}><summary><span class="num">${t[0]}</span><span>${t.slice(3)}<small>${HINT[t[0]]}</small></span></summary>${body}</details>`;
const OCC = ["Birthday", "Wedding", "Anniversary", "Graduation", "Corporate event", "Christening", "Other celebration"];
let refImg = "";
function buildOpts() {
  $("#opts").innerHTML =
  grp("1. Layers, shape and size", chips("tiers", "Layers (tiers)", [1, 2, 3], n => n + (n > 1 ? " layers" : " layer"), 1) + chips("shape", "Shape", D.shapes, o => o[0] + add(o)) + chips("size", "Size of the bottom layer", D.sizes, o => o[0], 1), true) +
  grp("2. Flavor and filling", chips("flavor", "Cake flavor", D.flavors, o => o[0] + add(o)) + chips("filling", "Filling", D.fillings, o => o[0] + add(o))) +
  grp("3. Frosting and colors", chips("frosting", "Frosting", D.frostings, o => o[0] + add(o)) + sw("main", "Main color", "#fff4e0") + sw("accent", "Accent color (drip, ribbon, flowers, topper)", "#d4742a") + chips("finish", "Side finish", D.finishes, o => o[0] + add(o)) + chips("border", "Border", D.borders, o => o[0] + add(o))) +
  grp("4. Toppings", chips("top", "Choose any", D.toppings, o => o[0] + add(o), -1, "checkbox") + `<label>Matching cupcakes<select name="cupopt">${D.cupcakeOptions.map((o, i) => o.off ? "" : `<option value="${i}">${esc(o[0])}${o[1] ? ` (${o[1]} pcs)` : ""}${o[2] ? ` (+${peso(o[2])})` : ""}</option>`).join("")}</select></label>`) +
  grp("5. Occasion, message and reference", `<label>Occasion<select name="occ">${OCC.map(o => `<option>${o}</option>`).join("")}</select></label><label>Message on the cake (optional)<input name="msg" maxlength="28" placeholder="Happy Birthday Ana!"></label><label>Number topper, like an age (optional, +${peso(D.numberTopper)})<input name="num" maxlength="2" inputmode="numeric" placeholder="5"></label><label>Design description<textarea name="notes" rows="3" placeholder="Example: Spider-Man theme, blue and red"></textarea></label><label>Reference photo (optional)<input name="ref" type="file" accept="image/*"></label><img id="rp" class="pv" alt="Your reference photo" hidden><label>Number of cakes<input name="qty" type="number" min="1" max="10" value="1"></label>`) +
  grp("6. Pickup or delivery", `<label>Your name<input name="name" required></label><label>Phone number<input name="phone" type="tel" required></label><div class="two-f"><label>Preferred date<input name="date" type="date" required></label><label>Preferred time<select name="time"><option>Morning (9am to 12pm)</option><option>Afternoon (12pm to 3pm)</option><option>Late afternoon (3pm to 6pm)</option></select></label></div><p class="msg" id="rushnote" role="status" hidden>Rush order: this is less than 24 hours away. We will check if we can make it and confirm in your chat.</p><label>Pickup or delivery<select name="method"><option>Pickup</option><option>Delivery</option></select></label><label id="addr" hidden>Delivery address<input name="address"></label>`);
  f.date.min = today(); f.date.value = new Date(Date.now() + CFG.leadDays * 864e5).toLocaleDateString("en-CA");
  f.method.onchange = () => { $("#addr").hidden = f.method.value !== "Delivery"; };
  const rn = () => { $("#rushnote").hidden = !(f.date.value && isRush(needMsOf(f.date.value, f.time.value))); }; f.date.onchange = f.time.onchange = rn; rn();
  f.ref.onchange = async e => { const x = e.target.files[0]; if (!x) { refImg = ""; $("#rp").hidden = true; return; } try { refImg = await shrinkImg(x, 700, .7); $("#rp").src = refImg; $("#rp").hidden = false; } catch (er) { toast("Could not read that image."); } };
}
buildOpts();
A.onAuthStateChanged(auth, u => { if (u && !f.name.value) f.name.value = u.displayName || ""; const own = isOwner(u); $("#send").hidden = own; $("#ownernote").hidden = !own; });
f.addEventListener("invalid", e => { const d = e.target.closest("details"); if (d) d.open = true; toast("Please fill in your name, phone and date."); }, true);
const custom = {};
const idx = n => +(f.querySelector(`[name=${n}]:checked`)?.value || 0);
const col = n => custom[n] || f.querySelector(`[name=${n}]:checked`)?.value || "#ffffff";
f.addEventListener("input", e => { const n = e.target.name; if (n === "mainc" || n === "accentc") { custom[n.slice(0, -1)] = e.target.value; f.querySelectorAll(`[name=${n.slice(0, -1)}]`).forEach(r => r.checked = false); } else if (n === "main" || n === "accent") delete custom[n]; update(); });
const SAVE = "yc_design";
function saveState() { const o = {}; new FormData(f).forEach((v, k) => { if (typeof v === "string") (o[k] = o[k] || []).push(v); }); o.__c = custom; try { sessionStorage.setItem(SAVE, JSON.stringify(o)); } catch (e) { } }
function restore() { let o; try { o = JSON.parse(sessionStorage.getItem(SAVE) || "null"); } catch (e) { } if (!o) return; Object.assign(custom, o.__c || {}); for (const el of f.elements) { if (!el.name || el.type === "file" || el.type === "button" || el.type === "submit") continue; const v = o[el.name]; if (el.type === "radio" || el.type === "checkbox") el.checked = !!v && v.includes(el.value); else if (v) el.value = v[0]; } for (const n of ["main", "accent"]) if (custom[n]) f[n + "c"].value = custom[n]; }
// looks based on your cake photos
const PRESETS = [
  ["Pink butterfly", "butterfly", { tiers: 0, shape: 0, size: 1, flavor: 4, frosting: 0, finish: 4, border: 1, main: "#f7c6d0", accent: "#f08aa9", tops: ["butterflies"], msg: "Happy Birthday" }],
  ["Gold sequin", "goldtall", { tiers: 1, shape: 0, size: 1, flavor: 1, frosting: 2, finish: 7, border: 4, main: "#d8b25a", accent: "#ffffff", tops: ["flowers", "spheres"], msg: "" }],
  ["Blue and gold", "ron", { tiers: 1, shape: 0, size: 1, flavor: 0, frosting: 0, finish: 5, border: 4, main: "#ffffff", accent: "#3b78c4", tops: ["topper"], msg: "Happy 1st Birthday", num: "1" }],
  ["Mermaid", "mermaid", { tiers: 1, shape: 0, size: 1, flavor: 4, frosting: 0, finish: 4, border: 3, main: "#4fbfb2", accent: "#c9b3e6", tops: ["shells"], msg: "", num: "3" }],
  ["White floral", "kr", { tiers: 1, shape: 0, size: 1, flavor: 0, frosting: 0, finish: 0, border: 1, main: "#ffffff", accent: "#d8b25a", tops: ["flowers"], msg: "K & R" }],
  ["Calendar", "october", { tiers: 0, shape: 0, size: 1, flavor: 1, frosting: 2, finish: 0, border: 4, main: "#fff4e0", accent: "#d8b25a", tops: ["spheres"], msg: "October" }],
  ["Roblox", "roblox", { tiers: 1, shape: 0, size: 1, flavor: 1, frosting: 0, finish: 2, border: 0, main: "#3b78c4", accent: "#d6404e", tops: ["sprinkles", "topper"], msg: "Happy Birthday", num: "6" }],
  ["Spider-Man", "spider", { tiers: 1, shape: 0, size: 1, flavor: 1, frosting: 0, finish: 5, border: 0, main: "#d6404e", accent: "#3b78c4", tops: ["topper"], msg: "Happy Birthday", num: "3" }],
  ["Christening", "christening", { tiers: 1, shape: 0, size: 1, flavor: 0, frosting: 0, finish: 6, border: 3, main: "#f7c6d0", accent: "#ffffff", tops: ["cross", "flowers"], msg: "" }]
];
$("#presetbox").innerHTML = `<p class="pl">Start from a look</p><div class="slider"><div class="track presets">${PRESETS.map((p, i) => `<button type="button" class="preset" data-i="${i}"><img src="/images/${p[1]}.webp" alt="" width="80" height="80" loading="lazy">${esc(p[0])}</button>`).join("")}</div></div>`; sliders();
const setRadio = (n, i) => { const rs = [...f.querySelectorAll(`[name=${n}]`)], r = rs.find(x => +x.value === i) || rs[0]; if (r) r.checked = true; };
const setColor = (n, h) => { const r = f.querySelector(`[name=${n}][value="${h}"]`); if (r) { r.checked = true; delete custom[n]; } else { custom[n] = h; f.querySelectorAll(`[name=${n}]`).forEach(x => x.checked = false); f[n + "c"].value = h; } };
document.querySelector(".presets").onclick = e => { const b = e.target.closest("[data-i]"); if (!b) return; const P = PRESETS[+b.dataset.i][2]; for (const k of ["tiers", "shape", "size", "flavor", "frosting", "finish", "border"]) setRadio(k, P[k]); setRadio("filling", 0); f.querySelectorAll("[name=top]").forEach(cb => cb.checked = P.tops.includes(D.toppings[+cb.value][2])); f.cupopt.value = 0; setColor("main", P.main); setColor("accent", P.accent); f.msg.value = P.msg || ""; f.num.value = P.num || ""; update(); };
const cname = h => (D.colors.find(c => c[1].toLowerCase() === String(h).toLowerCase()) || [])[0] || "Custom";
let geo, spec, price = 0, qty = 1, summary = "", details = {};
function inside(fl, fi, main) { const L = [fl[2], fi[2], fl[2], fi[2], fl[2]], H = [16, 7, 16, 7, 16]; let y = 12; return `<svg viewBox="0 0 200 90" role="img" aria-label="Inside your cake: ${esc(fl[0])} sponge with ${esc(fi[0])} filling"><rect x="30" y="6" width="140" height="78" rx="8" fill="${main}" stroke="rgba(0,0,0,.18)"/>${L.map((c, i) => { const r = `<rect x="38" y="${y}" width="124" height="${H[i]}" fill="${c}"/>`; y += H[i]; return r; }).join("")}</svg>`; }
function update() {
  const tiers = idx("tiers") + 1, size = D.sizes[idx("size")], shape = D.shapes[idx("shape")], fl = D.flavors[idx("flavor")], fi = D.fillings[idx("filling")], fr = D.frostings[idx("frosting")], bo = D.borders[idx("border")], fn = D.finishes[idx("finish")];
  const tops = [...f.querySelectorAll("[name=top]:checked")].map(i => D.toppings[+i.value]), cupOpt = D.cupcakeOptions[+f.cupopt.value] || D.cupcakeOptions[0], cup = cupOpt[2] > 0 || cupOpt[1] > 0, top = {}, num = f.num.value.replace(/\D/g, "").slice(0, 2); tops.forEach(t => top[t[2]] = 1);
  qty = Math.max(1, Math.min(10, Math.round(+f.qty.value) || 1));
  price = Math.round((D.tierBase[tiers] * size[2] + shape[2] + fl[1] + fi[1] + fr[1] + bo[1] + fn[1] + tops.reduce((a, t) => a + t[1], 0) + (cupOpt[2] || 0) + (num ? D.numberTopper : 0)) * qty);
  spec = { tiers, shape: shape[1], d: size[1], main: col("main"), accent: col("accent"), border: idx("border"), finish: idx("finish"), gloss: !!fr[2], msg: f.msg.value.trim(), num, cup, top };
  geo = buildGeo(spec);
  if (glView) glView.update(spec);
  let serves = 0; for (let i = 0; i < tiers; i++) { const d = size[1] * Math.pow(.74, i); serves += Math.round(d * d * .2); }
  summary = `${tiers} ${tiers > 1 ? "layers" : "layer"}, ${shape[0]}, ${size[0]}, ${fl[0]}, ${fr[0]}${qty > 1 ? ` × ${qty}` : ""}`;
  details = { layers: tiers, shape: shape[0], size: size[0], flavor: fl[0], filling: fi[0], frosting: fr[0], color: spec.main, colorName: cname(spec.main), accent: spec.accent, accentName: cname(spec.accent), border: bo[0], finish: fn[0], toppings: tops.map(t => t[0]).join(", ") || "None", message: spec.msg, cupcakes: cup ? cupOpt[0] : "", occasion: f.occ.value, number: num };
  $("#inside").innerHTML = inside(fl, fi, spec.main); $("#sum").textContent = `${summary}. Serves about ${serves * qty}. Inside: ${fl[0]} sponge with ${fi[0]} filling.`; $("#total").textContent = peso(price); kick();
}
let theta = .5, auto = !matchMedia("(prefers-reduced-motion: reduce)").matches, drag = false, shown = true, raf = 0, last = 0, dpr = 1, mode = "simple", glView = null;
const cv3 = $("#cv3"), gap = low ? 45 : 30, rot = $("#rot"), autoBtn = $("#auto"), modeBtn = $("#mode");
const simpleView = { el: cv, draw: th => drawCake(ctx, cv.width, cv.height, geo, th), resize: px => { cv.width = px; cv.height = px; }, snapshot() { const oc = document.createElement("canvas"); oc.width = oc.height = 480; const o = oc.getContext("2d"); o.fillStyle = "#efe4d0"; o.fillRect(0, 0, 480, 480); drawCake(o, 480, 480, geo, .55); return oc.toDataURL("image/jpeg", .72); } };
const view = () => mode === "real" && glView ? { el: cv3, draw: th => glView.render(th), resize: px => glView.resize(px), snapshot: () => glView.snapshot() } : simpleView;
function size() { dpr = Math.min(devicePixelRatio || 1, low ? 1 : 1.5); const v = view(), w = Math.round(v.el.clientWidth * dpr); if (w && v.el.width !== w) v.resize(w); }
function frame(t) {
  raf = 0; if (document.hidden || !shown) return;
  if (t - last < gap) { raf = requestAnimationFrame(frame); return; }
  if (auto && !drag) { theta += Math.min(100, t - last) * .0004; rot.value = Math.round(((theta * 57.3) % 360 + 360) % 360); }
  last = t; const v = view(); if (v.el.clientWidth) { size(); v.draw(theta); }
  if (auto && !drag) raf = requestAnimationFrame(frame);
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
const setRot = () => { rot.value = Math.round(((theta * 57.3) % 360 + 360) % 360); kick(); };
function reflect() { const r = mode === "real"; cv.hidden = r; cv3.hidden = !r; modeBtn.setAttribute("aria-pressed", r); modeBtn.textContent = "More realistic 3D: " + (r ? "On" : "Off"); }
async function setMode(m, quiet) {
  if (m === "real" && !glView) {
    $("#cvnote").hidden = false;
    try { const { createGL } = await import("./cake3d-gl.js"); glView = createGL(cv3, { low }); glView.update(spec); }
    catch (e) { glView = null; mode = "simple"; reflect(); if (!quiet) toast("3D is not available on this device. Using the simple preview."); $("#cvnote").hidden = true; return; }
    $("#cvnote").hidden = true; if (low && !quiet) toast("3D can be slower on older phones. Turn it off if it lags.");
  }
  mode = m; try { localStorage.setItem("yc_mode", m); } catch (e) { } reflect(); size(); kick();
}
modeBtn.onclick = () => setMode(mode === "real" ? "simple" : "real");
new ResizeObserver(() => { size(); kick(); }).observe(cv); new ResizeObserver(() => { size(); kick(); }).observe(cv3);
new IntersectionObserver(e => { shown = e[0].isIntersecting; if (shown) kick(); }).observe(document.querySelector(".stage-in"));
document.addEventListener("visibilitychange", () => !document.hidden && kick());
let sx = 0;
for (const el of [cv, cv3]) {
  el.onpointerdown = e => { drag = true; sx = e.clientX; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!drag) return; theta += (e.clientX - sx) * .012; sx = e.clientX; setRot(); };
  el.onpointerup = el.onpointercancel = () => { drag = false; kick(); };
  el.onkeydown = e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { theta += (e.key === "ArrowLeft" ? -1 : 1) * .17; setRot(); e.preventDefault(); } };
}
rot.oninput = () => { theta = rot.value / 57.3; auto = false; autoBtn.setAttribute("aria-pressed", "false"); kick(); };
autoBtn.setAttribute("aria-pressed", auto); autoBtn.onclick = () => { auto = !auto; autoBtn.setAttribute("aria-pressed", auto); kick(); };
restore(); size(); update(); reflect();
async function afterSave() { D = await loadDesign(true); buildOpts(); update(); }
if (isOwner(await whenUser())) { const { mountEditor } = await import("./designedit.js"); mountEditor($("#ownered"), afterSave); }
// strong devices start in realistic 3D, weaker ones in the simple view; the customer's last choice is remembered
{ let pref = null; try { pref = localStorage.getItem("yc_mode"); } catch (e) { } if ((pref || (low ? "simple" : "real")) === "real") setMode("real", true); }
const msgText = () => ["New custom cake request: " + f.occ.value, "Layers: " + details.layers, "Shape: " + details.shape, "Size: " + details.size, `Flavor: ${details.flavor}, ${details.filling} filling`, "Frosting: " + details.frosting, `Colors: ${details.colorName} (main), ${details.accentName} (accent)`, "Side finish: " + details.finish, "Border: " + details.border, "Toppings: " + details.toppings, details.number ? "Number topper: " + details.number : "", spec.msg ? "Message: " + spec.msg : "", "Quantity: " + qty, `Needed: ${f.date.value}, ${f.time.value}`, isRush(needMsOf(f.date.value, f.time.value)) ? "RUSH ORDER: less than 24 hours away" : "", "Estimate: " + peso(price)].filter(Boolean).join("\n");
f.onsubmit = async e => {
  e.preventDefault(); const u = auth.currentUser;
  if (!u) { saveState(); goLogin("customize.html"); return; }
  if (isOwner(u)) { toast("Owner accounts cannot place orders."); return; }
  const need = needMsOf(f.date.value, f.time.value); if (need <= Date.now()) { toast("Please choose a later date or time."); return; }
  const b = $("#send"); b.disabled = true; update();
  try {
    const preview = view().snapshot(), o = { uid: u.uid, name: f.name.value.trim(), email: u.email, phone: f.phone.value.trim(), kind: "custom", summary: "Custom request: " + summary, details, total: price, qty, occasion: f.occ.value, date: f.date.value, time: f.time.value, method: f.method.value, address: f.method.value === "Delivery" ? f.address.value.trim() : "", notes: f.notes.value.trim(), status: "Received", preview, needMs: need, rush: isRush(need), createdAt: F.serverTimestamp() };
    if (refImg) o.refImg = refImg;
    await F.addDoc(F.collection(db, "orders"), o);
    const tref = F.doc(db, "chats", u.uid);
    await F.setDoc(tref, { name: u.displayName || u.email.split("@")[0], email: u.email, unreadOwner: true, lastMessage: "🎂 New cake design request", updatedAt: F.serverTimestamp() }, { merge: true });
    await F.addDoc(F.collection(tref, "messages"), { from: "customer", at: F.serverTimestamp(), text: msgText().slice(0, 950), img: preview });
    try { sessionStorage.removeItem(SAVE); } catch (er) { }
    toast("Request sent! We will confirm it in your chat."); setTimeout(() => location.href = "dashboard.html#chat", 1000);
  } catch (x) { toast(friendly(x)); b.disabled = false; }
};
