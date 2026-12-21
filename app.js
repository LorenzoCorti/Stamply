'use strict';
const DB_NAME = 'stamply';
const STORE = 'stamps';
const $ = selector => document.querySelector(selector);
const euro = value => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(Number(value) || 0);
const asText = value => String(value ?? '');
let db;
let items = [];
let selectedTab = 'collection';
let editing = null;
let detailItem = null;
let listView = false;
let importItems = null;

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(notify.timeout);
  notify.timeout = setTimeout(() => toast.classList.add('hidden'), 3500);
}
function modal(selector, open) {
  $(selector).classList.toggle('hidden', !open);
  document.body.style.overflow = document.querySelector('.modal:not(.hidden)') ? 'hidden' : '';
}
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function transaction(mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    let value;
    const request = operation(tx.objectStore(STORE));
    request.onsuccess = () => { value = request.result; };
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error);
  });
}
async function refresh() {
  items = await transaction('readonly', store => store.getAll());
  render();
}
function updateOptions(selector, values, label) {
  const select = $(selector);
  const previous = select.value;
  select.replaceChildren(new Option(label, ''), ...values.map(value => new Option(value, value)));
  select.value = values.includes(previous) ? previous : '';
}
function render() {
  const quantity = category => items.filter(item => item.category === category)
    .reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  $('#statCollection').textContent = quantity('collection');
  $('#statDuplicates').textContent = quantity('duplicate');
  $('#statWishlist').textContent = quantity('wishlist');
  $('#statValue').textContent = euro(items.filter(item => item.category === 'collection')
    .reduce((sum, item) => sum + (Number(item.value) || 0) * (Number(item.quantity) || 1), 0));
  const sortedValues = key => [...new Set(items.map(item => asText(item[key]).trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'it'));
  updateOptions('#themeFilter', sortedValues('theme'), 'Tutti i temi');
  updateOptions('#countryFilter', sortedValues('country'), 'Tutti i paesi');
  const search = $('#search').value.toLocaleLowerCase('it').trim();
  const from = Number($('#yearFrom').value) || 0;
  const to = Number($('#yearTo').value) || Infinity;
  const shown = items.filter(item => item.category === selectedTab
    && (!$('#themeFilter').value || item.theme === $('#themeFilter').value)
    && (!$('#countryFilter').value || item.country === $('#countryFilter').value)
    && (!from || (Number(item.year) && Number(item.year) >= from))
    && (to === Infinity || (Number(item.year) && Number(item.year) <= to))
    && [item.name, item.country, item.year, item.theme, item.notes].some(value =>
      asText(value).toLocaleLowerCase('it').includes(search)))
    .sort((a, b) => {
      switch ($('#sortOrder').value) {
        case 'name': return a.name.localeCompare(b.name, 'it');
        case 'year': return (Number(b.year) || 0) - (Number(a.year) || 0);
        case 'value': return (Number(b.value) || 0) - (Number(a.value) || 0);
        default: return b.id - a.id;
      }
    });
  $('#sectionName').textContent = { collection: 'La tua collezione', duplicate: 'I tuoi doppioni', wishlist: 'La tua wishlist' }[selectedTab];
  $('#resultCount').textContent = `${shown.length} ${shown.length === 1 ? 'scheda' : 'schede'}`;
  const cards = $('#cards');
  cards.replaceChildren();
  cards.classList.toggle('list', listView);
  if (!shown.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.innerHTML = '<div class="symbol">▤</div><h3>Nessun francobollo da mostrare</h3><p>Aggiungi il primo pezzo o cambia i filtri di ricerca.</p>';
    const button = document.createElement('button');
    button.className = 'btn primary';
    button.textContent = '＋ Aggiungi francobollo';
    button.onclick = () => openItem();
    empty.append(button);
    cards.append(empty);
    return;
  }
  for (const item of shown) {
    const card = document.createElement('button');
    card.className = 'card';
    card.type = 'button';
    const photo = document.createElement('div');
    photo.className = 'photo';
    if (item.front) {
      const image = document.createElement('img');
      image.src = item.front;
      image.alt = `Fronte di ${item.name}`;
      photo.append(image);
    } else photo.textContent = '▤';
    const body = document.createElement('div');
    body.className = 'card-body';
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.textContent = item.theme || 'Senza tema';
    const title = document.createElement('h3');
    title.textContent = item.name;
    const metadata = document.createElement('div');
    metadata.className = 'meta';
    metadata.textContent = [item.country, item.year].filter(Boolean).join(' · ') || 'Nessun dettaglio';
    const foot = document.createElement('div');
    foot.className = 'card-foot';
    const count = document.createElement('span');
    count.textContent = `${item.quantity || 1} ${Number(item.quantity) === 1 ? 'pezzo' : 'pezzi'}`;
    const price = document.createElement('strong');
    price.textContent = euro(item.value);
    foot.append(count, price);
    body.append(pill, title, metadata, foot);
    card.append(photo, body);
    card.onclick = () => openDetail(item.id);
    cards.append(card);
  }
}
function openDetail(id) {
  detailItem = items.find(item => item.id === id);
  if (!detailItem) return;
  $('#detailTitle').textContent = detailItem.name;
  for (const side of ['Front', 'Back']) {
    const photo = detailItem[side.toLowerCase()];
    const button = $(`#detail${side}Button`);
    button.classList.toggle('hidden', !photo);
    if (photo) $(`#detail${side}`).src = photo;
  }
  const details = $('#detailInfo');
  details.replaceChildren();
  for (const [label, value] of [
    ['Paese', detailItem.country], ['Anno', detailItem.year], ['Tema', detailItem.theme],
    ['Quantità', detailItem.quantity || 1], ['Valore stimato', euro(detailItem.value)], ['Note', detailItem.notes]
  ]) {
    const row = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = label;
    row.append(heading, document.createTextNode(asText(value) || '—'));
    details.append(row);
  }
  $('#detailCategory').value = detailItem.category;
  modal('#detailModal', true);
}
function openItem(id) {
  editing = items.find(item => item.id === id) || null;
  const form = $('#itemForm');
  form.reset();
  form.elements.category.value = selectedTab;
  for (const key of ['name', 'country', 'year', 'theme', 'category', 'quantity', 'value', 'notes']) {
    if (editing) form.elements[key].value = editing[key] ?? (key === 'quantity' ? 1 : '');
  }
  $('#formTitle').textContent = editing ? 'Modifica francobollo' : 'Nuovo francobollo';
  $('#deleteBtn').classList.toggle('hidden', !editing);
  for (const [side, wrap, preview] of [['front', 'previewWrap', 'preview'], ['back', 'backPreviewWrap', 'backPreview']]) {
    $('#' + wrap).classList.toggle('hidden', !editing?.[side]);
    if (editing?.[side]) $('#' + preview).src = editing[side];
  }
  $('.more-fields').open = !!editing;
  modal('#itemModal', true);
  form.elements.name.focus();
}
function imageData(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Immagine non leggibile')); };
    image.src = url;
  });
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function backupDate() {
  const saved = localStorage.getItem('stamply-last-backup');
  $('#lastBackup').textContent = saved ? `Ultimo backup esportato: ${new Date(saved).toLocaleString('it-IT')}` : 'Non hai ancora esportato un backup da questa versione.';
}
function exportBackup() {
  download('stamply-backup.json', JSON.stringify({ app: 'Stamply', version: 1, exportedAt: new Date().toISOString(), items }, null, 2), 'application/json');
  localStorage.setItem('stamply-last-backup', new Date().toISOString());
  backupDate();
  notify('Backup scaricato');
}
function validateBackup(data) {
  if (data.app !== 'Stamply' || !Array.isArray(data.items) || data.items.some(item =>
    !item || !Number.isFinite(item.id) || typeof item.name !== 'string' ||
    !['collection', 'duplicate', 'wishlist'].includes(item.category))) throw Error('File di backup non valido');
  if (new Set(data.items.map(item => item.id)).size !== data.items.length) throw Error('Il backup contiene ID duplicati');
  return data.items;
}

$('#addBtn').onclick = () => openItem();
$('#backupBtn').onclick = () => { importItems = null; $('#importPreview').classList.add('hidden'); $('#confirmImport').classList.add('hidden'); backupDate(); modal('#backupModal', true); };
$('#detailEdit').onclick = () => { const id = detailItem?.id; modal('#detailModal', false); openItem(id); };
$('#detailCategory').onchange = async event => {
  if (!detailItem) return;
  detailItem = { ...detailItem, category: event.target.value };
  try { await transaction('readwrite', store => store.put(detailItem)); await refresh(); notify('Categoria aggiornata'); }
  catch (_) { notify('Spostamento non riuscito'); }
};
for (const side of ['Front', 'Back']) {
  $(`#detail${side}Button`).onclick = () => {
    $('#zoomImage').src = detailItem[side.toLowerCase()];
    $('#zoomImage').alt = `${side === 'Front' ? 'Fronte' : 'Retro'} di ${detailItem.name}`;
    modal('#zoomModal', true);
  };
}
document.querySelectorAll('[data-close]').forEach(button => button.onclick = () => modal('#' + button.closest('.modal').id, false));
document.querySelectorAll('.modal').forEach(element => element.onclick = event => {
  if (event.target === element) modal('#' + element.id, false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    const open = [...document.querySelectorAll('.modal:not(.hidden)')].at(-1);
    if (open && open.id !== 'newsModal') modal('#' + open.id, false);
  }
});
document.querySelectorAll('.tab').forEach(button => button.onclick = () => {
  selectedTab = button.dataset.tab;
  document.querySelectorAll('.tab').forEach(other => other.classList.toggle('active', other === button));
  render();
});
for (const selector of ['#search', '#yearFrom', '#yearTo']) $(selector).oninput = render;
for (const selector of ['#themeFilter', '#countryFilter', '#sortOrder']) $(selector).onchange = render;
$('#clearFilters').onclick = () => {
  for (const selector of ['#search', '#yearFrom', '#yearTo', '#themeFilter', '#countryFilter']) $(selector).value = '';
  render();
};
$('#viewBtn').onclick = () => { listView = !listView; $('#viewBtn').textContent = listView ? '☷' : '▦'; render(); };
for (const [side, wrap, preview] of [['front', 'previewWrap', 'preview'], ['back', 'backPreviewWrap', 'backPreview']]) {
  for (const name of [side, side + 'Camera']) {
    $('#itemForm').elements[name].addEventListener('change', async event => {
      const file = event.target.files[0];
      if (!file) return;
      $('#itemForm').elements[name === side ? side + 'Camera' : side].value = '';
      try { $('#' + preview).src = await imageData(file); $('#' + wrap).classList.remove('hidden'); }
      catch (error) { notify(error.message); }
    });
  }
}
$('#itemForm').onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const saveAnother = event.submitter?.id === 'saveAndAnother';
  const buttons = form.querySelectorAll('[type=submit]');
  buttons.forEach(button => { button.disabled = true; });
  try {
    const data = {
      id: editing?.id ?? Date.now() + Math.random(),
      name: form.elements.name.value.trim(), country: form.elements.country.value.trim(),
      year: form.elements.year.value, theme: form.elements.theme.value.trim(),
      category: form.elements.category.value, quantity: Number(form.elements.quantity.value),
      value: Number(form.elements.value.value) || 0, notes: form.elements.notes.value.trim(),
      front: editing?.front || '', back: editing?.back || ''
    };
    if (!data.name || !Number.isInteger(data.quantity) || data.quantity < 1 || data.value < 0) throw Error('Controlla nome, quantità e valore');
    for (const side of ['front', 'back']) {
      const file = form.elements[side + 'Camera'].files[0] || form.elements[side].files[0];
      if (file) data[side] = await imageData(file);
    }
    await transaction('readwrite', store => store.put(data));
    await refresh();
    modal('#itemModal', false);
    if (saveAnother) openItem();
    notify('Francobollo salvato');
  } catch (error) { notify(error.message || 'Salvataggio non riuscito'); }
  finally { buttons.forEach(button => { button.disabled = false; }); }
};
$('#deleteBtn').onclick = async () => {
  if (!editing || !confirm(`Eliminare “${editing.name}”?`)) return;
  await transaction('readwrite', store => store.delete(editing.id));
  modal('#itemModal', false);
  await refresh();
  notify('Francobollo eliminato');
};
$('#exportJson').onclick = exportBackup;
$('#exportCsv').onclick = () => {
  const columns = ['name', 'country', 'year', 'theme', 'category', 'quantity', 'value', 'notes'];
  const csv = [columns.join(';'), ...items.map(item => columns.map(key =>
    '"' + asText(item[key]).replaceAll('"', '""') + '"').join(';'))].join('\r\n');
  download('stamply-export.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
};
$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  importItems = null;
  $('#confirmImport').classList.add('hidden');
  try {
    importItems = validateBackup(JSON.parse(await file.text()));
    const ids = new Set(items.map(item => item.id));
    const added = importItems.filter(item => !ids.has(item.id)).length;
    const updated = importItems.length - added;
    $('#importPreview').textContent = `${importItems.length} schede nel backup: ${added} nuove, ${updated} già presenti da aggiornare. Le altre schede resteranno nell'archivio.`;
    $('#importPreview').classList.remove('hidden');
    $('#confirmImport').classList.remove('hidden');
  } catch (error) { $('#importPreview').classList.add('hidden'); notify(error.message || 'Importazione non riuscita'); }
  finally { event.target.value = ''; }
};
$('#confirmImport').onclick = async () => {
  if (!importItems) return;
  const button = $('#confirmImport');
  button.disabled = true;
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      for (const item of importItems) tx.objectStore(STORE).put(item);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    importItems = null;
    button.classList.add('hidden');
    modal('#backupModal', false);
    await refresh();
    notify('Backup importato');
  } catch (_) { notify('Importazione non riuscita'); }
  finally { button.disabled = false; }
};
(async () => {
  try { db = await openDb(); await refresh(); }
  catch (_) { notify('Archivio locale non disponibile: verifica le impostazioni del browser'); }
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
