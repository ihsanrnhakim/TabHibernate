const DEFAULT_THRESHOLD = 30 * 60 * 1000; // 30 min
const BADGE_COLOR = '#0969da';

async function getSettings() {
  const data = await chrome.storage.local.get(['threshold', 'whitelist', 'enabled']);
  return {
    threshold: data.threshold ?? DEFAULT_THRESHOLD,
    whitelist: data.whitelist ?? [],
    enabled: data.enabled ?? true,
  };
}

function domainOf(url) {
  try { return new URL(url).hostname; } catch { return null; }
}

async function scanTabs() {
  const { threshold, whitelist, enabled } = await getSettings();

  const tabs = await chrome.tabs.query({ discarded: false });
  const now = Date.now();

  const keys = tabs.map(t => `tab_${t.id}`);
  const stored = await chrome.storage.local.get(keys);

  let discardedCount = 0;

  for (const tab of tabs) {
    if (!enabled) break;
    if (tab.active || tab.pinned || tab.audible) continue;
    if (!tab.url?.startsWith('http')) continue;

    const domain = domainOf(tab.url);
    if (domain && whitelist.some(w => domain === w || domain.endsWith(`.${w}`))) continue;

    const lastAccessed = stored[`tab_${tab.id}`] ?? now;
    if (now - lastAccessed > threshold) {
      try { await chrome.tabs.discard(tab.id); } catch { /* tab may be gone */ }
    }
  }

  // Count discarded tabs for badge
  const allTabs = await chrome.tabs.query({ discarded: true });
  discardedCount = allTabs.length;

  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({ text: discardedCount > 0 ? String(discardedCount) : '' });
}

// Track last accessed time
function touchTab(tabId) {
  chrome.storage.local.set({ [`tab_${tabId}`]: Date.now() });
}

chrome.tabs.onActivated.addListener(({ tabId }) => touchTab(tabId));

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete') touchTab(tabId);
});

// Remove stale storage when tab closes
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove(`tab_${tabId}`);
});

// Alarm setup — idempotent
chrome.alarms.get('scan', alarm => {
  if (!alarm) chrome.alarms.create('scan', { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'scan') scanTabs();
});

// Run once on service worker startup
scanTabs();
