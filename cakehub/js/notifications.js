import { $, esc, requireLogin } from "./app.js";
import { subscribe, markSeen, lastSeen } from "./notify.js";
const u = await requireLogin(); let seen = lastSeen(u), cur = [];
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "Just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" }); };
function draw() { $("#nlist").innerHTML = cur.length ? cur.map(n => `<a class="nt${n.t > seen ? " new" : ""}${n.rush ? " rsh" : ""}" href="${n.link}"><span class="ni" aria-hidden="true">${n.icon}</span><div><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small>${n.t ? ago(n.t) : ""}${n.t > seen ? " · New" : ""}</small></div></a>`).join("") : '<p class="empty">No notifications yet. Order updates and messages will show up here.</p>'; }
subscribe(l => { cur = l; draw(); });
$("#markall").onclick = () => { markSeen(u); seen = Date.now(); draw(); };
addEventListener("pagehide", () => markSeen(u));
