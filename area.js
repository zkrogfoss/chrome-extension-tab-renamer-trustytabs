// Where the saved names live (user, 2026-12-03: optional Chrome sync, like TrustyGroups): chrome.storage.local, or chrome.storage.sync
// on a computer where the switch on the Saved names page is on. Sends nothing anywhere itself: Chrome sync carries the names through
// the user's Google account. The switch is the local key "syncOn" (per computer, never synced; parseEntry ignores it, so it is
// never taken for a name).
const SYNC_KEY = "syncOn";
// Chrome sync's quotas (developer.chrome.com/docs/extensions/reference/api/storage, 2026-12-03): 512 items, 8192 bytes per item,
// 102400 in total, measured as the key plus the JSON of the value. Kept with headroom, and with sync off too, so turning sync on
// never fails for size.
const MAX_NAMES = 500;
const ITEM_MAX = 8000;
const TOTAL_MAX = 96000;

const itemBytes = (key, value) => new TextEncoder().encode(key + JSON.stringify(value)).length;

async function namesArea() { // "local" or "sync"
  const r = await chrome.storage.local.get(SYNC_KEY);
  return r[SYNC_KEY] === true ? "sync" : "local";
}

// Only the saved names out of everything an area holds: page address -> entry as stored.
const namesOf = (all) => Object.fromEntries(Object.entries(all).filter(([k, v]) => k !== SYNC_KEY && parseEntry(v)));

const namesBytes = (names) => Object.entries(names).reduce((n, [k, v]) => n + itemBytes(k, v), 0);

// Why `names` doesn't fit Chrome sync's space, or "".
function wontFit(names) {
  const entries = Object.entries(names);
  if (entries.length > MAX_NAMES) return `Up to ${MAX_NAMES} saved names. Remove some on the Saved names page.`;
  if (entries.some(([k, v]) => itemBytes(k, v) > ITEM_MAX)) return "This page's address is too long to save.";
  if (namesBytes(names) > TOTAL_MAX) return "Storage is full (the space Chrome sync allows). Remove some names on the Saved names page.";
  return "";
}

// Why saving `value` for `key` is refused, or "". A change that makes the list smaller always goes through, so a list saved before
// these limits can still be trimmed.
function refuseSave(names, key, value) {
  const next = { ...names, [key]: value };
  const problem = wontFit(next);
  return problem && (Object.keys(next).length > Object.keys(names).length || namesBytes(next) > namesBytes(names)) ? problem : "";
}
