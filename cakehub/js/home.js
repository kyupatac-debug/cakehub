import { $, esc, peso, getSettings, validEmail, reveal, goLogin, toast } from "./app.js";
import { CFG } from "./config.js";
import { F, db, whenUser, isOwner } from "./firebase.js";
import { loadProducts, card, skeleton } from "./products.js";
import { mountChat, shrinkImg } from "./chat.js";
getSettings().then(s => {
  if (s.heroTitle && s.heroTitle !== CFG.defaults.heroTitle) $("#h1").textContent = s.heroTitle; if (s.heroText) $("#hp").textContent = s.heroText;
  $("#maddr").textContent = s.address; $("#mcontact").innerHTML = `<a class="link" href="tel:+63${String(s.phone).replace(/\D/g, "").slice(1)}">${esc(s.phone)}</a> · <a class="link" href="mailto:${esc(s.email)}">${esc(s.email)}</a>`; $("#mhours").textContent = s.hours;
  const q = encodeURIComponent(s.address); $("#mframe").src = `https://www.google.com/maps?q=${q}&output=embed`; $("#mdir").href = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
});
$("#featured").innerHTML = skeleton(4);
loadProducts().then(ps => {
  const f = ps.filter(p => p.featured); $("#featured").innerHTML = (f.length ? f : ps).slice(0, 8).map(card).join("");
  const b = ps.filter(p => p.bestseller); $("#best").innerHTML = (b.length ? b : ps).slice(0, 4).map(p => `<div class="bi rv"><a href="product.html?id=${encodeURIComponent(p.id)}">${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.name)}" width="64" height="64" loading="lazy">` : ""}</a><div><span class="lbl">Customer favorite</span><h3><a href="product.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a></h3></div><div class="bq"><b>${peso(p.price)}</b><button class="btn sm ghost ord" data-add="${esc(p.id)}">Quick Add</button></div></div>`).join("");
  reveal();
});
// real customer reviews (written after an order is marked Completed), shown first in the slider
F.getDocs(F.query(F.collection(db, "reviews"), F.orderBy("createdAt", "desc"), F.limit(12))).then(s => {
  const rt = $("#revtrack"); if (!rt || s.empty) return;
  rt.innerHTML = s.docs.map(d => { const r = d.data(); return `<blockquote><span class="rec">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span><q>${esc(r.text)}</q><cite>${esc(r.name || "Customer")} · CakeHub customer</cite></blockquote>`; }).join("") + rt.innerHTML;
}).catch(() => { });
(async () => {
  const u = await whenUser(), box = $("#homechat");
  if (u && isOwner(u)) { $("#chatband").hidden = true; return; }
  if (u) mountChat(box, u.uid, "customer", { name: u.displayName || u.email.split("@")[0], email: u.email });
  else { box.innerHTML = '<div class="chat"><div class="chead"><span class="av" aria-hidden="true">CH</span><div><b>CakeHub Tagbilaran</b><small>We reply here. Send a photo of the design you like.</small></div></div><div class="log"><div class="b them"><p>Hi! Tell us about the cake you have in mind.</p></div><div class="b me"><p>Can I order a 2-tier cake for Saturday?</p></div></div><div class="send"><button class="btn sm" id="lg" type="button" style="width:100%">Log in or sign up to chat</button></div></div>'; $("#lg").onclick = () => goLogin("dashboard.html#chat"); }
})();
$("#nf").onsubmit = async e => {
  e.preventDefault(); const em = $("#ne").value.trim(), m = $("#nm"); m.className = "msg";
  if (!validEmail(em)) { m.textContent = "Please enter a valid email address."; return; }
  try { await F.addDoc(F.collection(db, "subscribers"), { email: em, createdAt: F.serverTimestamp() }); m.className = "msg ok"; m.textContent = "Thank you! You are subscribed."; $("#ne").value = ""; } catch (x) { m.textContent = "Sorry, we could not subscribe you right now. Please try again later."; }
};
// recent work gallery: photos the owner adds appear first
const gt = $("#gtrack");
const tile = (id, img) => { const d = document.createElement("div"); d.className = "gtile"; d.innerHTML = `<img src="${img}" alt="Recent work" width="400" height="400" loading="lazy" decoding="async"><button class="gdel" data-g="${id}" aria-label="Remove photo">×</button>`; return d; };
F.getDocs(F.query(F.collection(db, "gallery"), F.orderBy("createdAt", "desc"), F.limit(10))).then(s => { const first = gt.firstChild; s.docs.forEach(d => gt.insertBefore(tile(d.id, d.data().img), first)); }).catch(() => { });
$("#gadd").onchange = async e => {
  const u = await whenUser(); if (!isOwner(u)) return toast("Only the owner can add photos.");
  let n = 0; for (const f of e.target.files) { try { const img = await shrinkImg(f, 760, .72), r = await F.addDoc(F.collection(db, "gallery"), { img, createdAt: F.serverTimestamp() }); gt.prepend(tile(r.id, img)); n++; } catch (x) { toast("Could not upload one of the photos."); } }
  e.target.value = ""; if (n) { toast(n + (n > 1 ? " photos added" : " photo added")); gt.scrollTo({ left: 0, behavior: "smooth" }); }
};
gt.addEventListener("click", async e => { const b = e.target.closest("[data-g]"); if (!b) return; e.preventDefault(); if (confirm("Remove this photo from recent work?")) { try { await F.deleteDoc(F.doc(db, "gallery", b.dataset.g)); b.closest(".gtile").remove(); } catch (x) { toast("Could not remove it."); } } });
