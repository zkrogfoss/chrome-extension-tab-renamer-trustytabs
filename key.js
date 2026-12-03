// Same page, same name: drop the #hash, tracking and position params (utm_*, YouTube's t/si/pp…), sort the rest.
const NOISE = /^(utm_.*|fbclid|gclid|dclid|msclkid|mc_[ce]id|igshid|si|feature|pp|ab_channel|ref|ref_src|t|start|index)$/i;

function urlKey(href) {
  const u = new URL(href);
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (NOISE.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.toString();
}

// "Everything under" names (user, 2026-12-03): saved under an address that ends in "/*", next to the page names. Older versions
// never meet such a key (no real page has that address), so they ignore it.
const isScope = (key) => key.endsWith("/*");

// The keys that can name a page, most specific first: the page itself, then each folder of its path up to the site
// ("https://github.com/org/repo/actions" -> page, .../org/repo/actions/*, .../org/repo/*, .../org/*, https://github.com/*).
function keysFor(href) {
  const u = new URL(href);
  const parts = u.pathname.split("/").filter(Boolean);
  const scopes = parts.map((_, i) => `${u.protocol}//${u.host}/${parts.slice(0, parts.length - i).join("/")}/*`);
  return [urlKey(href), ...scopes, `${u.protocol}//${u.host}/*`];
}
