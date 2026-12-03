// Lists every saved name (storage holds "page address -> name") and removes them; the sync switch (area.js). Sends nothing anywhere.
const $ = (id) => document.getElementById(id);
let rows = [];
let area = "local"; // where the names live on this computer: local, or sync with the switch on

const plural = (n) => `${n} saved name${n === 1 ? "" : "s"}`;

function note(text, isErr = false) {
  $("note").textContent = text;
  $("note").className = isErr ? "err" : "";
}

async function load() {
  area = await namesArea();
  $("syncOn").checked = area === "sync";
  const all = await chrome.storage[area].get(null);
  // parseEntry (icons.js) accepts a plain name or { name, icon, color } with icon and colour from our fixed lists;
  // anything else in storage is ignored, never shown or trusted. An icon without a name is listed by its address.
  rows = Object.entries(all)
    .map(([key, value]) => ({ key, entry: parseEntry(value) }))
    .filter((r) => r.entry)
    .map(({ key, entry }) => ({ key, name: entry.name, icon: entry.icon && faviconHref(entry.icon, entry.color) }))
    .sort((a, b) => (a.name || a.key).localeCompare(b.name || b.key) || a.key.localeCompare(b.key));
  render();
}

function render() {
  const q = $("q").value.trim().toLowerCase();
  const shown = rows.filter((r) => !q || (r.name || "icon only").toLowerCase().includes(q) || r.key.toLowerCase().includes(q));
  $("count").textContent = !rows.length ? "" : q ? `${shown.length} of ${plural(rows.length)}` : plural(rows.length);
  $("empty").hidden = rows.length > 0;
  $("tools").hidden = rows.length === 0;
  $("clear").disabled = rows.length === 0;

  // Built with createElement and textContent only: names and addresses come from the web and are never parsed as HTML.
  $("list").replaceChildren(...shown.map((r) => {
    const li = document.createElement("li");
    const text = document.createElement("div");
    text.className = "text";
    const label = r.name || "Icon only"; // a page with a chosen icon and no name
    const name = Object.assign(document.createElement("span"), { className: "name", textContent: label });
    const addr = Object.assign(document.createElement("span"), { className: "addr", textContent: r.key.replace(/^https?:\/\//, "") });
    addr.title = r.key;
    text.append(name, addr);
    const remove = Object.assign(document.createElement("button"), { className: "btn", type: "button", textContent: "Remove" });
    remove.setAttribute("aria-label", `Remove ${label}`);
    remove.addEventListener("click", () => chrome.storage[area].remove(r.key)); // the list reloads through onChanged
    if (r.icon) {
      const img = Object.assign(document.createElement("img"), { className: "ico", alt: "", src: r.icon });
      li.append(img);
    }
    li.append(text, remove);
    return li;
  }));
}

$("q").addEventListener("input", render);
$("clear").addEventListener("click", () => {
  if (!rows.length || !confirm(`Remove all ${plural(rows.length)}? Open tabs get their own titles back.`)) return;
  chrome.storage[area].remove(rows.map((r) => r.key)); // only the names listed here, not everything in storage
});
// Names saved or removed anywhere (the popup, another tab of this page, another computer) show up here without a reload.
chrome.storage.onChanged.addListener((changes, changed) => { if (changed === area || (changed === "local" && SYNC_KEY in changes)) load(); });

// Export / import (user, 2026-12-03): one JSON file { app, version, names: { page address: entry } }. Import only adds: a page that
// already has a name keeps it. A bare { page address: entry } object (what storage itself holds) is read too. No new permission.
$("export").addEventListener("click", async () => {
  const names = namesOf(await chrome.storage[area].get(null));
  const text = JSON.stringify({ app: "TrustyTabs", version: 1, names }, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: "trustytabs.json" }).click(); // to the downloads folder
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("import").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async () => {
  const [file] = $("file").files;
  $("file").value = ""; // so the same file can be picked again
  if (!file) return;
  const bad = () => note("That file isn't a TrustyTabs export.", true);
  if (file.size > 5_000_000) return bad(); // a real export is a few KB
  let data;
  try { data = JSON.parse(await file.text()); } catch { return bad(); }
  const raw = data?.app === "TrustyTabs" ? data.names : data;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad();
  // Only real page addresses with an entry parseEntry accepts: anything else in the file is ignored.
  const incoming = Object.fromEntries(Object.entries(namesOf(raw)).filter(([k]) => /^(https?|file):/.test(k)));
  if (!Object.keys(incoming).length) return bad();
  const current = namesOf(await chrome.storage[area].get(null));
  const add = Object.fromEntries(Object.entries(incoming).filter(([k]) => !(k in current)));
  if (!Object.keys(add).length) return note("Nothing new in that file.");
  const problem = wontFit({ ...current, ...add });
  if (problem) return note(problem, true);
  try { await chrome.storage[area].set(add); } catch (e) { return note(`Not imported: ${e.message}`, true); }
  const n = Object.keys(add).length;
  note(`Imported ${n} name${n === 1 ? "" : "s"}.`); // the list reloads through onChanged
});

// Turning sync on adds this computer's names to what sync already holds (a page named on both keeps the synced name); refused, and
// nothing changes, when the result would not fit. Off: the synced names are copied here, so this computer keeps them; sync keeps
// them for the other computers.
$("syncOn").addEventListener("change", async () => {
  const on = $("syncOn").checked;
  const refuse = (text) => { $("syncOn").checked = !on; note(text, true); };
  try {
    const synced = namesOf(await chrome.storage.sync.get(null));
    if (on) {
      const local = namesOf(await chrome.storage.local.get(null));
      const add = Object.fromEntries(Object.entries(local).filter(([k]) => !(k in synced)));
      const problem = wontFit({ ...synced, ...add });
      if (problem) return refuse(problem);
      if (Object.keys(add).length) await chrome.storage.sync.set(add);
    } else if (Object.keys(synced).length) await chrome.storage.local.set(synced);
  } catch (e) { return refuse(`Sync isn't available: ${e.message}`); }
  await chrome.storage.local.set({ [SYNC_KEY]: on }); // the list reloads through onChanged, and open tabs read from the new place
  note(on ? "Syncing with your other computers." : "Sync is off on this computer. Your names stay here.");
});

load();
