# Tab Hibernator

Automatically suspends idle browser tabs to save RAM. Uses Chrome's native `chrome.tabs.discard()` — tabs stay in the tab bar but are unloaded from memory.

## Features

- Auto-hibernates tabs idle longer than your chosen threshold (15 / 30 / 60 min)
- Never hibernates: active tab, pinned tabs, tabs playing audio, non-http(s) URLs
- Domain whitelist to protect important sites
- Badge shows count of currently hibernated tabs
- "Hibernate All Now" button for instant cleanup
- Estimated MB saved display (~80 MB per tab)

## Install (Load Unpacked)

1. Clone or download this repo
2. Open Chrome/Brave → `chrome://extensions/`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select the `tab-hibernator/` folder
5. Pin the extension for easy access

## Permissions

| Permission | Why |
|------------|-----|
| `tabs` | Read tab URLs/state, discard tabs |
| `storage` | Persist settings (threshold, whitelist, last-accessed times) |
| `alarms` | Periodic scan every minute |

## Icons

Place your own PNG icons at:
- `icons/icon16.png` (16×16)
- `icons/icon48.png` (48×48)
- `icons/icon128.png` (128×128)

A blue snowflake or moon icon works well. You can generate placeholder PNGs with any image editor or use a favicon generator.
