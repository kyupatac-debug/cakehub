export const STATUS = { Received: "We got your order. We will review and confirm it in your chat.", Confirmed: "Confirmed. We will start baking soon.", Baking: "Your cake is being baked.", Baked: "Your cake is baked and ready. We will arrange pickup or delivery.", "Out for delivery": "Your cake is on its way.", Completed: "Done. Thank you!", Cancelled: "This order was cancelled." };
export const flow = m => m === "Delivery" ? ["Received", "Confirmed", "Baking", "Baked", "Out for delivery", "Completed"] : ["Received", "Confirmed", "Baking", "Baked", "Completed"];
export const sc = s => "s-" + String(s).replace(/\s+/g, "-");
export function track(status, method) { if (status === "Cancelled") return ""; const f = flow(method), i = f.indexOf(status); return `<ol class="trk" aria-label="Order progress">${f.map((s, k) => `<li class="${k < i ? "done" : k === i ? "now" : ""}"><i></i><span>${s}</span></li>`).join("")}</ol>`; }
export const SLOT = { Morning: 9, Afternoon: 12, "Late afternoon": 15 };
export const slotHour = t => { for (const k in SLOT) if (String(t || "").startsWith(k)) return SLOT[k]; return 9; };
export const needMsOf = (date, time) => { const [y, m, d] = String(date).split("-").map(Number); return new Date(y, m - 1, d, slotHour(time), 0, 0).getTime(); };
export const isRush = ms => ms - Date.now() < 864e5;
export const today = () => new Date().toLocaleDateString("en-CA");
