// Design options and prices. Defaults live in config.js; the owner's edits are saved in Firestore (settings/design).
// Firestore cannot store arrays inside arrays, so the saved copy uses objects and is converted here.
import { F, db } from "./firebase.js";
import { CFG } from "./config.js";
export const FIELDS = { shapes: ["n", "k", "p"], sizes: ["n", "d", "f"], flavors: ["n", "p", "c"], fillings: ["n", "p", "c"], frostings: ["n", "p", "g"], borders: ["n", "p"], finishes: ["n", "p"], toppings: ["n", "p", "k"], colors: ["n", "h"], cupcakeOptions: ["n", "q", "p"] };
export const GROUPS = Object.keys(FIELDS);
const B = CFG.design;
export const baseLen = g => B[g].length;
const toRun = (g, objs) => objs.map(o => { const a = FIELDS[g].map(k => o[k]); if (o.off) a.off = true; return a; });
export const toDoc = (g, arrs) => arrs.map(a => { const o = {}; FIELDS[g].forEach((k, i) => { o[k] = a[i] === undefined ? null : a[i]; }); if (a.off) o.off = true; return o; });
export const defaults = () => { const D = { tierBase: { ...B.tierBase }, numberTopper: B.numberTopper }; GROUPS.forEach(g => D[g] = B[g].map(a => [...a])); return D; };
export const clearDesignCache = () => sessionStorage.removeItem("yc_dz");
export async function loadDesign(force) {
  const k = "yc_dz"; let d, c = null; try { c = !force && JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) { }
  if (c && Date.now() - c.t < 300000) d = c.d;
  else { d = {}; try { const s = await F.getDoc(F.doc(db, "settings", "design")); if (s.exists()) d = s.data(); } catch (e) { } try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) { } }
  const D = defaults();
  if (d.tierBase) D.tierBase = { ...D.tierBase, ...d.tierBase };
  if (d.numberTopper != null) D.numberTopper = Number(d.numberTopper) || 0;
  GROUPS.forEach(g => { if (Array.isArray(d[g]) && d[g].length) D[g] = toRun(g, d[g]); });
  return D;
}
