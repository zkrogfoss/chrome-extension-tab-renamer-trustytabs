// Keeps the saved name and tab icon on this page (see key.js for what counts as the same page; icons.js for the icon list).
// Sends nothing anywhere. The icon is drawn from our own bundled shapes into a data: image, never loaded from the web.
let key = null;
let wanted = null;
let wantedIcon = null; // data: URL of the chosen icon, or null for the site's own
let siteTitle = document.title;
let ourLink = null;
const siteLinks = new Set(); // the site's own icon links, taken out while ours is shown and put back on Reset

let ourTitle = null; // the last title we set: never taken for the site's own when one saved name replaces another

function apply() {
  if (!wanted) {
    siteTitle = document.title;
    return;
  }
  if (document.title === wanted) return;
  if (document.title !== ourTitle) siteTitle = document.title; // the site's latest own title, restored on Reset
  document.title = ourTitle = wanted;
}

// Browsers pick among several icon links in ways that differ, so ours is the only one while it is active.
// The site's links are kept (not discarded) so Reset can put them back exactly.
function applyIcon() {
  if (!wantedIcon) return;
  if (!ourLink) {
    ourLink = document.createElement("link");
    ourLink.rel = "icon";
    ourLink.type = "image/svg+xml";
    ourLink.setAttribute("sizes", "any");
  }
  if (ourLink.getAttribute("href") !== wantedIcon) ourLink.setAttribute("href", wantedIcon);
  for (const link of document.querySelectorAll('link[rel~="icon"]')) {
    if (link === ourLink) continue;
    siteLinks.add(link);
    link.remove();
  }
  if (!ourLink.isConnected) (document.head ?? document.documentElement).append(ourLink);
}

function restoreIcon() {
  ourLink?.remove();
  for (const link of siteLinks) (document.head ?? document.documentElement).append(link);
  siteLinks.clear();
}

// `value` is what storage holds for this page: a plain name, or { name, icon, color } (parseEntry checks it).
function show(value) {
  const entry = parseEntry(value);
  const had = wanted;
  const hadIcon = wantedIcon;
  wanted = entry?.name || null;
  wantedIcon = entry?.icon ? faviconHref(entry.icon, entry.color) : null;
  if (wanted) apply();
  else if (had) document.title = siteTitle;
  if (wantedIcon) applyIcon();
  else if (hadIcon) restoreIcon();
}

let area = "local"; // where the names live on this computer (area.js), read again whenever the page changes
let keys = []; // every key that can name this page, most specific first (keysFor in key.js): the first one saved wins

async function resolve() {
  const k = key;
  area = await namesArea();
  const saved = await chrome.storage[area].get(keys);
  if (k !== key) return;
  // Name and icon each from the closest entry that has one: an icon-only page keeps its folder's name, and the other way round.
  const entries = keys.map((x) => parseEntry(saved[x])).filter(Boolean);
  const named = entries.find((e) => e.name);
  const iconed = entries.find((e) => e.icon);
  show(named || iconed ? { name: named?.name ?? "", icon: iconed?.icon, color: iconed?.color } : undefined);
}

// Sites like YouTube change page without reloading, so the key is re-checked on every change.
async function sync() {
  const k = urlKey(location.href);
  if (k === key) return;
  key = k;
  keys = keysFor(location.href);
  await resolve();
}

chrome.storage.onChanged.addListener((changes, changed) => {
  if (changed === "local" && SYNC_KEY in changes) { key = null; sync(); return; } // sync turned on or off: read the name from the other place
  // A removed page name can uncover an "everything under" name, so read all of them again, not just the changed one.
  if (changed === area && keys.some((k) => k in changes)) resolve();
});

// Sites rewrite their own title (unread counts, players) and icon links; put ours back each time.
new MutationObserver(() => {
  sync();
  apply();
  applyIcon();
}).observe(document.head ?? document.documentElement, { subtree: true, childList: true, characterData: true });

globalThis.navigation?.addEventListener("navigatesuccess", sync);
sync();
