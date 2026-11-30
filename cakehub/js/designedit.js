// Owner-only editor on the Custom Cakes page: edit prices, rename, hide, add or delete design options.
import { F, db } from "./firebase.js";
import { $, $$, esc, toast, friendly } from "./app.js";
import { GROUPS, defaults, toDoc, loadDesign, clearDesignCache, baseLen } from "./design.js";
const SECT = [
  ["sizes", "Sizes", [{ i: 0, l: "Name" }, { i: 1, l: "Bottom layer (inches)", t: "n", s: 1 }, { i: 2, l: "Price multiplier", t: "n", s: .05 }], ["New size", 8, 1]],
  ["shapes", "Shapes", [{ i: 0, l: "Name" }, { i: 2, l: "Extra price (₱)", t: "n" }], null],
  ["flavors", "Cake flavors", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }, { i: 2, l: "Color", t: "c" }], ["New flavor", 0, "#f3deb0"]],
  ["fillings", "Fillings", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }, { i: 2, l: "Color", t: "c" }], ["New filling", 0, "#fff8e8"]],
  ["frostings", "Frostings", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }, { i: 2, l: "Glossy look", t: "b" }], ["New frosting", 0, 0]],
  ["finishes", "Side finishes", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }], null],
  ["borders", "Borders", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }], null],
  ["toppings", "Toppings and add-ons", [{ i: 0, l: "Name" }, { i: 1, l: "Extra price (₱)", t: "n" }], ["New add-on", 0, "extra"]],
  ["colors", "Color choices", [{ i: 0, l: "Name" }, { i: 1, l: "Color", t: "c" }], ["New color", "#cccccc"]],
  ["cupcakeOptions", "Matching cupcake add-ons", [{ i: 0, l: "Name" }, { i: 1, l: "Cupcake count", t: "n", s: 1 }, { i: 2, l: "Price (₱)", t: "n" }], ["Box of 6", 6, 480]]
];
export function mountEditor(root, onSaved) {
  let D = null;
  const inp = (g, r, c, v) => c.t === "n" ? `<input type="number" min="0" step="${c.s || 10}" value="${esc(v)}" data-g="${g}" data-r="${r}" data-i="${c.i}" aria-label="${esc(c.l)}">` : c.t === "c" ? `<input type="color" value="${esc(v)}" data-g="${g}" data-r="${r}" data-i="${c.i}" aria-label="${esc(c.l)}">` : c.t === "b" ? `<input type="checkbox" ${v ? "checked" : ""} data-g="${g}" data-r="${r}" data-i="${c.i}" aria-label="${esc(c.l)}">` : `<input value="${esc(v)}" maxlength="40" data-g="${g}" data-r="${r}" data-i="${c.i}" aria-label="${esc(c.l)}">`;
  const table = ([g, title, cols, add]) => `<h3>${title}</h3><div class="tw"><table class="t sm ed"><thead><tr>${cols.map(c => `<th>${c.l}</th>`).join("")}<th></th></tr></thead><tbody>${D[g].map((a, r) => { const del = g === "colors" || r >= baseLen(g); return `<tr class="${a.off ? "offrow" : ""}">${cols.map(c => `<td>${inp(g, r, c, a[c.i])}</td>`).join("")}<td>${del ? `<button class="btn danger sm" type="button" data-act="del" data-g="${g}" data-r="${r}">Delete</button>` : `<button class="btn ghost sm" type="button" data-act="off" data-g="${g}" data-r="${r}">${a.off ? "Show" : "Hide"}</button>`}</td></tr>`; }).join("")}</tbody></table></div>${add ? `<button class="btn ghost sm" type="button" data-act="add" data-g="${g}">+ Add ${title.toLowerCase().replace(/s$/, "")}</button>` : ""}${g === "toppings" ? '<p class="note">New add-ons are sold and sent to you with the order, but they do not appear in the 3D preview.</p>' : ""}`;
  function render() {
    root.innerHTML = `<h2>Owner: edit options and prices</h2><p class="note">Change prices, rename options, hide options you do not offer, or add new ones. Customers see the changes right away after you save. "Hide" keeps an option in the list so you can show it again later.</p>
<h3>Base price by number of layers (medium size)</h3><div class="two-f" style="max-width:520px">${[1, 2, 3].map(n => `<label>${n} ${n > 1 ? "layers" : "layer"} (₱)<input type="number" min="0" step="10" value="${D.tierBase[n]}" data-tb="${n}"></label>`).join("")}</div>
${SECT.map(table).join("")}
<h3>Other add-ons</h3><div class="two-f" style="max-width:520px"><label>Number topper price (₱)<input type="number" min="0" step="10" value="${D.numberTopper}" data-nt="1"></label></div>
<div class="edact"><button class="btn" type="button" data-act="save">Save all changes</button><button class="btn ghost" type="button" data-act="reset">Reset to defaults</button><span class="msg" id="edmsg" role="status"></span></div>`;
  }
  async function load() { D = await loadDesign(true); render(); }
  root.addEventListener("input", e => {
    const t = e.target, num = v => Math.max(0, Number(v) || 0);
    if (t.dataset.g) D[t.dataset.g][+t.dataset.r][+t.dataset.i] = t.type === "number" ? num(t.value) : t.type === "checkbox" ? (t.checked ? 1 : 0) : t.value;
    else if (t.dataset.tb) D.tierBase[t.dataset.tb] = num(t.value); else if (t.dataset.nt) D.numberTopper = num(t.value);
  });
  root.addEventListener("click", async e => {
    const b = e.target.closest("[data-act]"); if (!b) return; const g = b.dataset.g, r = +b.dataset.r, act = b.dataset.act, msg = $("#edmsg");
    if (act === "off") { D[g][r].off = !D[g][r].off; render(); }
    else if (act === "del") { if (confirm("Delete this option?")) { D[g].splice(r, 1); render(); } }
    else if (act === "add") { const t = SECT.find(x => x[0] === g)[3], a = [...t]; D[g].push(a); render(); }
    else if (act === "reset") { if (!confirm("Reset all options and prices to the defaults?")) return; try { await F.deleteDoc(F.doc(db, "settings", "design")); clearDesignCache(); await load(); onSaved(); toast("Reset to defaults"); } catch (x) { toast(friendly(x)); } }
    else if (act === "save") {
      for (const g of ["shapes", "sizes", "flavors", "fillings", "frostings", "borders", "finishes", "cupcakeOptions"]) if (!D[g].some(a => !a.off)) return msg.textContent = `Keep at least one visible option in ${g}.`;
      for (const g of GROUPS) if (D[g].some(a => !String(a[0]).trim())) return msg.textContent = "Every option needs a name.";
      if (D.sizes.some(a => a[1] < 3 || a[1] > 20 || !(a[2] > 0))) return msg.textContent = "Sizes need a diameter from 3 to 20 inches and a multiplier above 0.";
      const doc = { tierBase: { 1: D.tierBase[1], 2: D.tierBase[2], 3: D.tierBase[3] }, numberTopper: D.numberTopper }; GROUPS.forEach(g => doc[g] = toDoc(g, D[g]));
      try { await F.setDoc(F.doc(db, "settings", "design"), doc); clearDesignCache(); msg.textContent = ""; toast("Saved. Customers now see the new options and prices."); onSaved(); } catch (x) { msg.textContent = friendly(x); }
    }
  });
  root.hidden = false; return load();
}
