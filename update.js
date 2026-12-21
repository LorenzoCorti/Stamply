'use strict';
(() => {
  const VERSION_KEY = 'stamply-last-version';
  const APP_VERSION = '1.2.0';
  const CHECK_INTERVAL = 30 * 60 * 1000;
  let currentVersion = null;
  let updatePending = false;
  let reloading = false;
  let formDirty = false;
  const byId = id => document.getElementById(id);
  const form = byId('itemForm');
  const news = byId('newsModal');

  function showNews(info) {
    currentVersion = info;
    byId('headerVersion').textContent = 'v' + APP_VERSION;
    byId('footerVersion').textContent = 'v' + APP_VERSION;
    byId('newsVersion').textContent = `Versione ${info.version} · ${info.released}`;
    const list = byId('newsItems');
    list.replaceChildren();
    for (const change of info.changes) {
      const item = document.createElement('li');
      item.textContent = change;
      list.append(item);
    }
    news.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeNews() {
    news.classList.add('hidden');
    if (currentVersion) localStorage.setItem(VERSION_KEY, currentVersion.version);
    document.body.style.overflow = document.querySelector('.modal:not(.hidden)') ? 'hidden' : '';
    applyUpdateIfSafe();
  }

  function safeToReload() {
    return !formDirty && byId('itemModal').classList.contains('hidden') &&
      byId('backupModal').classList.contains('hidden') && news.classList.contains('hidden');
  }

  function applyUpdateIfSafe() {
    if (!updatePending || !safeToReload() || reloading) return;
    reloading = true;
    location.reload();
  }

  async function checkForUpdate() {
    if (!('serviceWorker' in navigator) || !navigator.onLine) return;
    try {
      const response = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return;
      const info = await response.json();
      if (info.version !== APP_VERSION) {
        updatePending = true;
        byId('updateNotice').classList.remove('hidden');
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      }
    } catch (_) { /* La versione offline continua a funzionare. */ }
  }

  async function initialize() {
    try {
      const response = await fetch('./version.json', { cache: 'no-store' });
      if (!response.ok) return;
      const info = await response.json();
      if (info.version !== APP_VERSION || !Array.isArray(info.changes)) { checkForUpdate(); return; }
      currentVersion = info;
      byId('headerVersion').textContent = 'v' + APP_VERSION;
    byId('footerVersion').textContent = 'v' + APP_VERSION;
      if (localStorage.getItem(VERSION_KEY) !== info.version) showNews(info);
    } catch (_) { /* L'archivio rimane disponibile anche offline. */ }
  }

  byId('whatsNewBtn').addEventListener('click', () => currentVersion && showNews(currentVersion));
  byId('closeNews').addEventListener('click', closeNews);
  byId('doneNews').addEventListener('click', closeNews);
  news.addEventListener('click', event => { if (event.target === news) closeNews(); });
  byId('updateNow').addEventListener('click', async () => {
    if (!safeToReload()) { notify('Salva o chiudi la scheda prima di aggiornare'); return; }
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
    applyUpdateIfSafe();
  });
  form.addEventListener('input', () => { formDirty = true; });
  form.addEventListener('change', () => { formDirty = true; });
  form.addEventListener('submit', () => {
    // La scheda è salvata in modo asincrono: attendiamo la chiusura del modulo.
    const waitForSave = setInterval(() => {
      if (!byId('itemModal').classList.contains('hidden')) return;
      clearInterval(waitForSave);
      formDirty = false;
      applyUpdateIfSafe();
    }, 500);
    setTimeout(() => clearInterval(waitForSave), 30000);
  });
  document.querySelectorAll('#itemModal [data-close]').forEach(button => button.addEventListener('click', () => { formDirty = false; setTimeout(applyUpdateIfSafe, 0); }));
  document.querySelectorAll('#backupModal [data-close]').forEach(button => button.addEventListener('click', () => setTimeout(applyUpdateIfSafe, 0)));
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      updatePending = true;
      byId('updateNotice').classList.remove('hidden');
      applyUpdateIfSafe();
    });
  }
  new MutationObserver(() => { if (byId('itemModal').classList.contains('hidden')) formDirty = false; applyUpdateIfSafe(); }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
  window.addEventListener('online', checkForUpdate);
  setInterval(checkForUpdate, CHECK_INTERVAL);
  initialize();
})();
