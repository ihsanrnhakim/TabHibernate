const DEFAULT_THRESHOLD = 30 * 60 * 1000;
const MB_PER_TAB = 80;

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

function isEligible(tab, whitelist) {
  if (tab.active || tab.pinned || tab.audible) return false;
  if (!tab.url?.startsWith('http')) return false;
  const domain = domainOf(tab.url);
  if (domain && whitelist.some(w => domain === w || domain.endsWith(`.${w}`))) return false;
  return true;
}

// --- Render whitelist ---
function renderWhitelist(whitelist) {
  const ul = document.getElementById('whitelistItems');
  ul.innerHTML = '';
  whitelist.forEach(domain => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${domain}</span><button data-domain="${domain}" title="Remove">×</button>`;
    li.querySelector('button').addEventListener('click', async () => {
      const { whitelist: wl } = await getSettings();
      const updated = wl.filter(d => d !== domain);
      await chrome.storage.local.set({ whitelist: updated });
      renderWhitelist(updated);
    });
    ul.appendChild(li);
  });
}

// --- Render hibernated tabs ---
function renderHibernatedTabs(tabs) {
  const ul = document.getElementById('hibernatedTabs');
  ul.innerHTML = '';
  if (!tabs.length) {
    ul.innerHTML = '<li class="empty">No hibernated tabs</li>';
    return;
  }
  tabs.forEach(tab => {
    const li = document.createElement('li');
    const favicon = tab.favIconUrl || '';
    li.innerHTML = `
      <img class="tab-favicon" src="${favicon}" onerror="this.style.display='none'">
      <span class="tab-title" title="${tab.title}">${tab.title || tab.url}</span>
      <button class="wake-btn" data-id="${tab.id}">Wake</button>
    `;
    li.querySelector('.wake-btn').addEventListener('click', async () => {
      await chrome.tabs.update(tab.id, { active: true });
      window.close();
    });
    ul.appendChild(li);
  });
}

// --- Init ---
async function init() {
  const { threshold, whitelist, enabled } = await getSettings();

  // Toggle
  const toggle = document.getElementById('enabledToggle');
  toggle.checked = enabled;
  toggle.addEventListener('change', () => {
    chrome.storage.local.set({ enabled: toggle.checked });
  });

  // Threshold buttons
  const thresholdMs = threshold;
  document.querySelectorAll('#thresholdGroup button').forEach(btn => {
    const ms = parseInt(btn.dataset.minutes) * 60 * 1000;
    if (ms === thresholdMs) btn.classList.add('active');
    btn.addEventListener('click', () => {
      document.querySelectorAll('#thresholdGroup button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      chrome.storage.local.set({ threshold: ms });
    });
  });

  // Whitelist
  renderWhitelist(whitelist);
  document.getElementById('addDomain').addEventListener('click', async () => {
    const input = document.getElementById('whitelistInput');
    const domain = input.value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!domain) return;
    const { whitelist: wl } = await getSettings();
    if (!wl.includes(domain)) {
      const updated = [...wl, domain];
      await chrome.storage.local.set({ whitelist: updated });
      renderWhitelist(updated);
    }
    input.value = '';
  });
  document.getElementById('whitelistInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('addDomain').click();
  });

  // Hibernated tabs list + stats
  const allTabs = await chrome.tabs.query({});
  const hibernated = allTabs.filter(t => t.discarded);
  renderHibernatedTabs(hibernated);

  document.getElementById('hibernatedCount').textContent = hibernated.length;
  document.getElementById('mbSaved').textContent = `~${hibernated.length * MB_PER_TAB} MB`;

  // Hibernate all now
  document.getElementById('hibernateAll').addEventListener('click', async () => {
    const btn = document.getElementById('hibernateAll');
    btn.disabled = true;
    btn.textContent = 'Hibernating…';
    const { whitelist: wl } = await getSettings();
    const tabs = await chrome.tabs.query({ discarded: false });
    await Promise.all(
      tabs.filter(t => isEligible(t, wl)).map(t => chrome.tabs.discard(t.id).catch(() => {}))
    );
    // Refresh stats
    const updated = await chrome.tabs.query({ discarded: true });
    renderHibernatedTabs(updated);
    document.getElementById('hibernatedCount').textContent = updated.length;
    document.getElementById('mbSaved').textContent = `~${updated.length * MB_PER_TAB} MB`;
    btn.disabled = false;
    btn.textContent = '⚡ Hibernate All Now';
  });
}

init();
