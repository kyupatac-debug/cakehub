// Notifications are built from the orders and chats each person can already see, so no extra database writes are needed.
import { F, db } from "./firebase.js";
const ICON = { Confirmed: "✅", Baking: "🔥", Baked: "🎂", "Out for delivery": "🚚", Completed: "🎉", Cancelled: "✖" };
const ms = t => t?.toMillis?.() ?? (typeof t === "number" ? t : 0);
export const lastSeen = u => +localStorage.getItem("yc_seen_" + u.uid) || 0;
export const markSeen = u => { try { localStorage.setItem("yc_seen_" + u.uid, String(Date.now())); } catch (e) { } };
let list = [], subs = new Set(), offs = [];
const emit = () => subs.forEach(f => f(list));
export const subscribe = fn => { subs.add(fn); fn(list); return () => subs.delete(fn); };
function build(orders, chats, own) {
  const L = [];
  for (const o of orders) {
    const t = ms(o.createdAt), ref = o.ref ? o.ref + " · " : "";
    if (own) {
      if (t) L.push({ id: "o" + o.id, t, icon: o.rush ? "🚨" : o.kind === "custom" ? "🎂" : "🛒", title: (o.rush ? "Rush order: " : "New ") + (o.kind === "custom" ? "custom request" : "order"), body: `${o.name} · ${o.summary} · ₱${o.total}`, link: "owner.html#orders", rush: !!o.rush });
      if (o.status === "Cancelled" && o.cancelledBy === "customer") L.push({ id: "c" + o.id, t: ms(o.cancelledAt) || t, icon: "✖", title: "Order cancelled by the customer", body: `${o.name} · ${o.summary}`, link: "owner.html#orders" });
    } else {
      if (t) L.push({ id: "o" + o.id, t, icon: "🧾", title: o.rush ? "Rush order received" : "Order received", body: ref + o.summary, link: "dashboard.html#orders", rush: !!o.rush });
      for (const h of o.statusHistory || []) L.push({ id: "s" + o.id + h.t, t: h.t, icon: ICON[h.s] || "•", title: "Order " + h.s.toLowerCase(), body: ref + o.summary, link: "dashboard.html#orders" });
    }
  }
  for (const c of chats) if (own ? c.unreadOwner : c.unreadCustomer) L.push({ id: "m" + c.id, t: ms(c.updatedAt), icon: "💬", title: own ? `New message from ${c.name || c.email || "a customer"}` : "New message from CakeHub", body: c.lastMessage || "", link: own ? "owner.html#chats" : "dashboard.html#chat" });
  return L.sort((a, b) => b.t - a.t).slice(0, 60);
}
export function watch(u, own) {
  offs.forEach(f => f()); offs = []; list = []; emit(); if (!u) return;
  let orders = [], chats = []; const go = () => { list = build(orders, chats, own); emit(); }, e = () => { };
  if (own) {
    offs.push(F.onSnapshot(F.query(F.collection(db, "orders"), F.orderBy("createdAt", "desc"), F.limit(50)), s => { orders = s.docs.map(d => ({ id: d.id, ...d.data() })); go(); }, e));
    offs.push(F.onSnapshot(F.query(F.collection(db, "chats"), F.orderBy("updatedAt", "desc"), F.limit(30)), s => { chats = s.docs.map(d => ({ id: d.id, ...d.data() })); go(); }, e));
  } else {
    offs.push(F.onSnapshot(F.query(F.collection(db, "orders"), F.where("uid", "==", u.uid)), s => { orders = s.docs.map(d => ({ id: d.id, ...d.data() })); go(); }, e));
    offs.push(F.onSnapshot(F.doc(db, "chats", u.uid), d => { chats = d.exists() ? [{ id: d.id, ...d.data() }] : []; go(); }, e));
  }
}
