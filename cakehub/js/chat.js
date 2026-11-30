import { db, F } from "./firebase.js";
import { esc } from "./app.js";
export function shrinkImg(file, max = 700, q = .7) { return new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", q)); }; i.onerror = rej; i.src = u; }); }
const QUICK = ["Thank you! We received your order.", "Could you send a reference photo?", "Your cake is being baked.", "Your cake is ready for pickup.", "What date do you need it?"];
const tm = d => d ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
// role: "customer" | "owner". uid = the customer's uid (thread id). Photos are shrunk and stored in Firestore.
export function mountChat(el, uid, role, who = {}) {
  const ow = role === "owner";
  el.innerHTML = `<div class="chat"><div class="chead"><span class="av" aria-hidden="true">${ow ? "👤" : "CH"}</span><div><b>${ow ? esc(who.name || "Customer") : "CakeHub Tagbilaran"}</b><small>${ow ? "Customer chat" : "We reply here. Send a photo of the design you like."}</small></div></div><div class="log" aria-live="polite"></div>${ow ? `<div class="qr">${QUICK.map(t => `<button type="button" class="cbtn">${t}</button>`).join("")}</div>` : ""}<form class="send"><input name="t" maxlength="1000" placeholder="Type a message" autocomplete="off" aria-label="Message"><label class="btn ghost sm">Photo<input type="file" accept="image/*" hidden></label><button class="btn sm">Send</button></form></div>`;
  const log = el.querySelector(".log"), f = el.querySelector("form"), tref = F.doc(db, "chats", uid), seen = ow ? { unreadOwner: false } : { unreadCustomer: false };
  el.querySelectorAll(".qr .cbtn").forEach(b => b.onclick = () => { f.t.value = b.textContent; f.t.focus(); });
  const un = F.onSnapshot(F.query(F.collection(tref, "messages"), F.orderBy("at"), F.limitToLast(60)), s => {
    let day = "";
    log.innerHTML = s.docs.length ? s.docs.map(d => { const m = d.data(), t = m.at?.toDate?.(), k = t ? t.toDateString() : day, sep = k !== day ? `<div class="dsep">${k === new Date().toDateString() ? "Today" : t ? t.toLocaleDateString([], { month: "short", day: "numeric" }) : ""}</div>` : ""; day = k; return `${sep}<div class="b ${m.from === role ? "me" : "them"}">${m.img ? `<img class="cimg" src="${m.img}" alt="Photo in chat. Tap to enlarge." loading="lazy">` : ""}${m.text ? `<p>${esc(m.text)}</p>` : ""}<time>${tm(t)}</time></div>`; }).join("") : '<p class="empty">No messages yet. Say hi and tell us what cake you want.</p>';
    log.scrollTop = log.scrollHeight; if (s.docs.length) F.setDoc(tref, seen, { merge: true }).catch(() => { });
  }, () => { log.innerHTML = '<p class="empty">Could not load the chat. Please log in again.</p>'; });
  async function send(m) {
    const meta = ow ? { unreadCustomer: true, unreadOwner: false } : { name: who.name, email: who.email, unreadOwner: true };
    await F.setDoc(tref, { ...meta, lastMessage: m.text || "📷 Photo", updatedAt: F.serverTimestamp() }, { merge: true });
    await F.addDoc(F.collection(tref, "messages"), { from: role, at: F.serverTimestamp(), ...m });
  }
  f.onsubmit = async e => { e.preventDefault(); const t = f.t.value.trim(); if (!t) return; f.t.value = ""; try { await send({ text: t }); } catch (x) { f.t.value = t; } };
  f.querySelector("input[type=file]").onchange = async e => { const x = e.target.files[0]; if (!x) return; try { await send({ img: await shrinkImg(x, 900, .6) }); } catch (er) { alert("Could not send the photo."); } e.target.value = ""; };
  return un;
}
