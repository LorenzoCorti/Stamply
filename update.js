'use strict';
(() => {
  const APP_VERSION = '1.3.0';
  const CHECK_INTERVAL = 30 * 60 * 1000;
  const byId = id => document.getElementById(id);
  let pendingWorker = null;
  let pendingVersion = null;
  let postponedVersion = null;
  let installing = false;
  let reloading = false;
  let formDirty = false;

  function formIsOpen() { return !byId('itemModal').classList.contains('hidden'); }
  function dialogIsOpen() { return !byId('backupModal').classList.contains('hidden'); }
  function canShowPrompt() { return !formIsOpen() && !dialogIsOpen(); }

  function closePrompt() {
    byId('newsModal').classList.add('hidden');
    document.body.style.overflow = document.querySelector('.modal:not(.hidden)') ? 'hidden' : '';
  }

  function showPrompt(info, worker) {
    if (!worker || !canShowPrompt() || postponedVersion === info.version || installing) return;
    pendingWorker = worker;
    pendingVersion = info.version;
    byId('newsVersion').textContent = `Versione ${info.version} · ${info.released || ''}`;
    const list = byId('newsItems');
    list.replaceChildren();
    for (const change of info.changes) {
      const item = document.createElement('li');
      item.textContent = change;
      list.append(item);
    }
    byId('newsModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  async function checkForUpdate() {
    if (!('serviceWorker' in navigator) || !navigator.onLine || installing) return;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration || !navigator.serviceWorker.controller) return;
      // Controlla la rete e prepara la nuova cache; l'installazione richiede il pulsante.
      await registration.update();
      const response = await fetch(`./version.json?check=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return;
      const info = await response.json();
      if (!info.version || !Array.isArray(info.changes) || info.version === APP_VERSION) return;
      if (registration.waiting) showPrompt(info, registration.waiting);
    } catch (_) { /* La versione installata continua a funzionare offline. */ }
  }

  function deferPrompt() {
    postponedVersion = pendingVersion;
    closePrompt();
  }

  byId('closeNews').addEventListener('click', deferPrompt);
  byId('laterUpdate').addEventListener('click', deferPrompt);
  byId('newsModal').addEventListener('click', event => {
    if (event.target === byId('newsModal')) deferPrompt();
  });
  byId('installUpdate').addEventListener('click', () => {
    if (!pendingWorker || !canShowPrompt()) return;
    installing = true;
    byId('installUpdate').disabled = true;
    byId('installUpdate').textContent = 'Installazione…';
    pendingWorker.postMessage({ type: 'INSTALL_UPDATE' });
  });

  byId('itemForm').addEventListener('input', () => { formDirty = true; });
  byId('itemForm').addEventListener('change', () => { formDirty = true; });
  new MutationObserver(() => {
    if (!formIsOpen()) formDirty = false;
    if (canShowPrompt() && !formDirty && !installing) checkForUpdate();
    if (canShowPrompt() && !formDirty && installing && !reloading && byId('newsModal').classList.contains('hidden')) {
      reloading = true;
      location.reload();
    }
  }).observe(byId('itemModal'), { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { if (canShowPrompt()) checkForUpdate(); }).observe(byId('backupModal'), { attributes: true, attributeFilter: ['class'] });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      installing = true;
      closePrompt();
      if (!formIsOpen() && !formDirty) {
        reloading = true;
        location.reload();
      }
    });
    navigator.serviceWorker.ready.then(checkForUpdate).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
  window.addEventListener('online', checkForUpdate);
  setInterval(checkForUpdate, CHECK_INTERVAL);
})();
