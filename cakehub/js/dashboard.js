import { db, F, auth, A, isOwner } from "./firebase.js";
import { $, esc, peso, requireLogin } from "./app.js";
import { mountChat } from "./chat.js";
import { STATUS, sc, track } from "./status.js";
const u = await requireLogin(), name = u.displayName || u.email.split("@")[0];
if (isOwner(u)) { location.href = "owner.html"; throw 0; }
$("#hi").textContent = "Hi, " + name + "!";
const tabs = [...document.querySelectorAll("[data-tab]")], panes = ["orders", "chat", "profile"]; let chatOn = false;
function show(t) { tabs.forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t)); panes.forEach(p => $("#" + p).hidden = p !== t); if (t === "chat" && !chatOn) { chatOn = true; mountChat($("#chatbox"), u.uid, "customer", { name, email: u.email }); } history.replaceState(null, "", "#" + t); }
tabs.forEach(b => b.onclick = () => show(b.dataset.tab)); show(panes.includes(location.hash.slice(1)) ? location.hash.slice(1) : "orders");
const revCache = {};
async function hasReview(id) { if (id in revCache) return revCache[id]; try { const d = await F.getDoc(F.doc(db, "reviews", id)); return revCache[id] = d.exists() ? d.data() : null; } catch (e) { return null; } }
function reviewBlock(o, rev) {
  if (o.status !== "Completed") return "";
  if (rev) return `<p class="note rtag">Your review: ${"★".repeat(rev.rating)}${"☆".repeat(5 - rev.rating)} “${esc(rev.text)}”</p>`;
  return `<button class="btn ghost sm" data-rev="${o.id}">Leave a review</button><div class="revform" id="rf-${o.id}" hidden><div class="stars-in" data-stars="${o.id}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join("")}</div><textarea id="rt-${o.id}" maxlength="500" placeholder="How was your cake and the service?"></textarea><button class="btn sm" data-send="${o.id}">Send review</button><p class="msg" id="rm-${o.id}" role="status"></p></div>`;
}
F.onSnapshot(F.query(F.collection(db, "orders"), F.where("uid", "==", u.uid)), async s => {
  const rows = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 9e9) - (a.createdAt?.seconds || 9e9));
  const revs = await Promise.all(rows.map(o => o.status === "Completed" ? hasReview(o.id) : null));
  $("#olist").innerHTML = rows.length ? rows.map((o, i) => `<article class="card o"><span class="badge ${sc(o.status)}">${esc(o.status)}</span>${o.preview ? `<img class="thumb" src="${o.preview}" alt="Cake design preview. Tap to enlarge.">` : ""}<h3>${esc(o.summary)}</h3><p class="note">${o.rush ? '<span class="rush">RUSH</span> ' : ""}${o.ref ? "Ref " + esc(o.ref) + " · " : ""}${o.kind === "custom" ? "Custom request" : "Order"}</p><p>Needed <b>${esc(o.date)}</b> · ${esc(o.method)} · ${peso(o.total)}</p><p>${esc(STATUS[o.status] || "")}</p>${track(o.status, o.method)}${o.status === "Received" ? (o.needMs && o.needMs - Date.now() > 864e5 ? `<button class="btn danger sm" data-c="${o.id}">Cancel order</button>` : `<p class="note">You can cancel until 24 hours before your date. After that, please message us.</p>`) : ""}${reviewBlock(o, revs[i])}</article>`).join("") : '<p class="empty">No orders yet. <a class="link" href="cakes.html">Pick a cake</a> or <a class="link" href="customize.html">design your own</a>.</p>';
  document.querySelectorAll("[data-c]").forEach(b => b.onclick = () => confirm("Cancel this order?") && F.updateDoc(F.doc(db, "orders", b.dataset.c), { status: "Cancelled", cancelledBy: "customer", cancelledAt: F.serverTimestamp() }).catch(() => alert("Sorry, this order can no longer be cancelled here. Please message us.")));
  document.querySelectorAll("[data-rev]").forEach(b => b.onclick = () => { $("#rf-" + b.dataset.rev).hidden = false; b.hidden = true; });
  document.querySelectorAll("[data-stars]").forEach(box => { let n = 5; box.onclick = e => { const b = e.target.closest("[data-n]"); if (!b) return; n = +b.dataset.n; [...box.children].forEach(c => c.classList.toggle("on", +c.dataset.n <= n)); box.dataset.val = n; }; [...box.children].forEach(c => c.classList.add("on")); box.dataset.val = 5; });
  document.querySelectorAll("[data-send]").forEach(b => b.onclick = async () => {
    const id = b.dataset.send, rating = +document.querySelector(`[data-stars="${id}"]`).dataset.val || 5, text = document.getElementById("rt-" + id).value.trim(), msg = document.getElementById("rm-" + id);
    if (text.length < 3) { msg.textContent = "Please write a short review."; return; }
    b.disabled = true;
    try { await F.setDoc(F.doc(db, "reviews", id), { uid: u.uid, name: name, rating, text, createdAt: F.serverTimestamp() }); revCache[id] = { rating, text }; msg.className = "msg ok"; msg.textContent = "Thank you for your review!"; }
    catch (x) { msg.textContent = "Could not send your review. Please try again."; b.disabled = false; }
  });
});
const pf = $("#pf"); pf.name.value = u.displayName || ""; pf.email.value = u.email;
F.getDoc(F.doc(db, "users", u.uid)).then(d => { if (d.exists()) { pf.phone.value = d.data().phone || ""; if (d.data().name) pf.name.value = d.data().name; } }).catch(() => { });
pf.onsubmit = async e => { e.preventDefault(); try { await A.updateProfile(u, { displayName: pf.name.value.trim() }); await F.setDoc(F.doc(db, "users", u.uid), { name: pf.name.value.trim(), phone: pf.phone.value.trim(), email: u.email }, { merge: true }); $("#pm").className = "msg ok"; $("#pm").textContent = "Profile saved."; $("#hi").textContent = "Hi, " + pf.name.value.trim() + "!"; } catch (x) { $("#pm").className = "msg"; $("#pm").textContent = "Could not save. Please try again."; } };
$("#out").onclick = () => A.signOut(auth).then(() => location.href = "index.html");
