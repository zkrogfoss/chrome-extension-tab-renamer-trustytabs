# TrustyTabs

Give any browser tab a name you'll recognise. The name stays after a reload, and every tab showing the same page gets it.

![TrustyTabs popup in light and dark theme](screenshots/readme-popup.png)

## Install (Chrome or Brave)

1. Open `chrome://extensions` (Brave: `brave://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.

## Use

- Click the icon or press **⌥⇧R** (Alt+Shift+R on Windows and Linux).
- Type a name and press **Enter**.
- **Applies to** (under the name) is **This page** by default. Pick a folder of the address instead, such as `…/my-repo/*`, and every page under it gets the name (on GitHub: the repo's code, Actions, Settings…). A name saved for one page always wins over a folder name, and a closer folder wins over a farther one. The list shows which choices already have a name.
- **Tab icon** (optional): pick an icon, then a colour, and press **Save**. The icons are drawn by the extension itself; nothing is downloaded or uploaded. "Site's own icon" leaves the site's icon alone.
- **Reset** brings the original title and icon back.
- **Saved names** at the bottom of the popup lists every name, to search, edit (the name and its address; end the address with `/*` for every page under it) and remove.
- **Export names** on the Saved names page saves `trustytabs.json`; **Import names** reads such a file and only adds: a page that already has a name keeps it. The file holds your page addresses, so treat it like your bookmarks.
- **Sync via Chrome sync (your Google account)** on the Saved names page: off by default. Turn it on in each browser where you are signed in to Chrome with the same Google account (and Chrome sync is on), and your names and icons follow you. The first time, this computer's names are added to what is already synced (a page named on both keeps the synced name). Turning it off copies the synced names to this computer and stops following.
- Limits: 500 names, within the space Chrome sync gives an extension (about 100 KB). They hold with sync off too, so turning sync on never fails for size.
- **Shortcut** at the bottom of the popup opens the browser's shortcut settings, where you can change the keys.
- The moon/sun button switches between light and dark.

## What counts as the same page

The address without its `#hash`, tracking parameters (`utm_*`, `fbclid`, `gclid`…) and position parameters (YouTube's `t`, `si`, `pp`…). So a video shared with a timestamp still gets its name, while a different video on the same site keeps its own title.

## Privacy

No network access, no analytics, no server. Saved in the browser's local extension storage (or, only with **Sync via Chrome sync** on, in Chrome sync, which Chrome carries through your Google account to your other signed-in browsers), plus whether sync is on for this computer: for each page (or folder, saved as its address ending in `/*`) you changed, its address, the name you gave it, and the id of the icon and colour you picked (for example `star` and `teal`). The extension runs on every page only to put your saved name and icon back on the tab. While a tab icon is active, the site's own icon link is taken out of the page and put back on Reset.

Permissions: `storage` keeps the names and icons (and syncs them when you turn sync on); `activeTab` lets the popup read the current tab's address and title when you click the icon.

## Files

| File | Job |
| --- | --- |
| `manifest.json` | Permissions (`storage`, `activeTab`) and the shortcut |
| `key.js` | Turns an address into the "same page" key, and lists the folder keys above it |
| `content.js` | Keeps the saved name and icon on the tab, also when the site changes its own title or icon |
| `icons.js` | The fixed list of icons and colours, and the check of what storage holds |
| `area.js` | Optional sync: where the names live (local or Chrome sync), and the limits |
| `popup.html`, `popup.js` | The rename box and the icon picker |
| `options.html`, `options.js` | "Saved names": list, search, remove, export and import, and the sync switch |
| `popup.css`, `theme.js` | Shared look, light/dark toggle |

## License

Copyright (c) 2026 zkrogfoss. [MIT](LICENSE), without any warranty.
