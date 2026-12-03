const $ = (id) => document.getElementById(id);
const input = $("name");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

// Chrome blocks extensions on its own pages (chrome://, the Web Store).
const allowed = /^(https?|file):/.test(tab.url ?? "");
const keys = allowed ? keysFor(tab.url) : []; // this page, then each "everything under" address above it (key.js)
let key = keys[0] ?? null; // where Save and Reset write: the choice in "Applies to", "This page" first
const area = await namesArea(); // local, or sync when this computer syncs (area.js)
let saved = {}; // what storage holds for each of `keys`
let savedEntry = null; // what storage holds for `key`, already checked by parseEntry (icons.js)

function error(text) {
  $("note").textContent = text;
  $("note").className = "err"; // the shared popup.css shows only errors in red
  $("note").hidden = false;
}

if (!allowed) {
  error("This page can't be renamed.");
  for (const id of ["name", "scopebtn", "save", "reset", "iconbtn"]) $(id).disabled = true;
} else {
  // Opens on "This page" even under a folder name (user, 2026-12-03): a name typed here is for this page and beats the folder's.
  saved = await chrome.storage[area].get(keys);
  savedEntry = parseEntry(saved[key]); // a plain name or { name, icon, color }; anything invalid reads as nothing saved
  input.value = savedEntry?.name || tab.title || "";
  input.select();
  drawScopes();
}

// "Applies to": this page or a folder above it. A folder by its last part ("…/repo/*"): a whole address gets cut short right where
// the folders differ; the whole one shows on hover. A choice that has a name saved shows it, so a folder name is never a surprise.
function drawScopes() {
  const labelOf = (k, i) => !i ? "This page" : i === keys.length - 1 ? k.replace(/^[a-z]+:\/\/\/?/, "") : `…/${k.split("/").at(-2)}/*`;
  $("scope").replaceChildren(...keys.map((k, i) => {
    // Picking closes the list, like a dropdown; focus goes back to the row, since a closed list can't hold it.
    const b = radio(labelOf(k, i), k === key, () => { choose(k); setOpen("scopebtn", false); $("scopebtn").focus(); });
    b.title = i ? k.replace(/^[a-z]+:\/\/\/?/, "") : labelOf(k, i);
    const entry = parseEntry(saved[k]);
    const txt = Object.assign(document.createElement("span"), { className: "txt" });
    txt.append(Object.assign(document.createElement("span"), { textContent: labelOf(k, i) }));
    if (entry) txt.append(Object.assign(document.createElement("span"), { className: "has", textContent: entry.name || "Icon only" }));
    b.append(Object.assign(document.createElement("span"), { className: "dot" }), txt);
    return b;
  }));
  $("scopecur").textContent = labelOf(key, keys.indexOf(key));
  $("reset").disabled = !savedEntry; // Reset removes only the chosen one's name; nothing saved there, nothing to reset
}

// A choice with a saved name brings it (and its icon) into the popup, so it can be changed or reset; otherwise what is typed stays.
function choose(k) {
  key = k;
  savedEntry = parseEntry(saved[k]);
  if (savedEntry) {
    if (savedEntry.name) input.value = savedEntry.name;
    pick = { icon: savedEntry.icon, color: savedEntry.color ?? pick.color };
    drawPicker();
  }
  drawScopes();
}

// Open tabs of this page pick the change up through storage.onChanged.
// A plain string when there is only a name (the original format, so older versions still read it); an object once an icon is chosen.
async function save() {
  let name = input.value.trim();
  // An untouched title is not a chosen name: with only an icon picked, the site keeps control of its own title.
  if (!savedEntry?.name && name === (tab.title ?? "")) name = "";
  const value = pick.icon ? { name, icon: pick.icon, color: pick.color } : name;
  // A name saved closer to this page keeps winning here (user, 2026-12-03): a folder name never removes or replaces it.
  if (name || pick.icon) {
    // The same limits with sync off too (area.js), so turning sync on never fails for size.
    const problem = refuseSave(namesOf(await chrome.storage[area].get(null)), key, value);
    if (problem) return error(problem);
    try { await chrome.storage[area].set({ [key]: value }); } catch (e) { return error(`Not saved: ${e.message}`); }
  } else await chrome.storage[area].remove(key);
  window.close();
}

async function reset() {
  await chrome.storage[area].remove(key); // name and icon both, of the chosen one: the tab shows the next name that applies, or the site's own
  window.close();
}

$("save").addEventListener("click", save);
input.addEventListener("keydown", (e) => e.key === "Enter" && save());
$("reset").addEventListener("click", reset);

// Tab icon picker. Glyphs are built with createElementNS from the fixed ICONS list in icons.js; nothing is parsed as HTML.
const SVG_NS = "http://www.w3.org/2000/svg";
const NONE_GLYPH = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8"; // "site's own icon"
let pick = { icon: savedEntry?.icon ?? null, color: savedEntry?.color ?? "teal" };

function glyph(id) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (id === "dot") {
    const c = document.createElementNS(SVG_NS, "circle");
    for (const [k, v] of Object.entries({ cx: 12, cy: 12, r: 7, fill: "currentColor" })) c.setAttribute(k, v);
    svg.append(c);
  } else {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", id ? ICONS[id] : NONE_GLYPH);
    svg.append(p);
  }
  return svg;
}

function radio(label, checked, onPick) {
  const b = Object.assign(document.createElement("button"), { type: "button", title: label });
  b.setAttribute("role", "radio");
  b.setAttribute("aria-label", label);
  b.setAttribute("aria-checked", String(checked));
  b.addEventListener("click", onPick);
  return b;
}

function drawPicker() {
  $("icons").style.setProperty("--c", COLORS[pick.color]);
  $("colors").replaceChildren(...Object.entries(COLORS).map(([id, hex]) => {
    const b = radio(id, pick.color === id, () => { pick.color = id; drawPicker(); });
    b.style.setProperty("--c", hex);
    return b;
  }));
  $("icons").replaceChildren(...[null, ...Object.keys(ICONS)].map((id) => {
    const b = radio(id ?? "Site's own icon", pick.icon === id, () => { pick.icon = id; drawPicker(); });
    if (!id) b.className = "none";
    b.append(glyph(id));
    return b;
  }));
  const href = pick.icon ? faviconHref(pick.icon, pick.color) : null;
  $("curimg").hidden = !href;
  if (href) $("curimg").src = href;
  $("curtext").hidden = Boolean(href);
}

// The two rows that slide open (Applies to, Tab icon): one open at a time, so the popup stays short.
const PANELS = { scopebtn: "scopes", iconbtn: "picker" };
function setOpen(btn, open) {
  $(PANELS[btn]).classList.toggle("open", open);
  $(PANELS[btn]).inert = !open; // closed controls must not take focus
  $(btn).setAttribute("aria-expanded", String(open));
}
for (const btn of Object.keys(PANELS)) {
  $(btn).addEventListener("click", () => {
    const open = !$(PANELS[btn]).classList.contains("open");
    for (const other of Object.keys(PANELS)) if (other !== btn) setOpen(other, false);
    setOpen(btn, open);
  });
}
drawPicker();

// The list page (options.html) shows and removes every saved name; the number here is how many there are.
const count = Object.keys(namesOf(await chrome.storage[area].get(null))).length; // names only: not the sync switch
$("saved").textContent = count ? `Saved names (${count})` : "Saved names";
$("saved").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
  window.close();
});

const cmd = (await chrome.commands.getAll()).find((c) => c.name === "_execute_action");
$("keys").textContent = cmd?.shortcut || "not set";
// Browsers only let users change shortcuts on this page; Brave redirects it to brave://.
$("shortcut").addEventListener("click", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }));
