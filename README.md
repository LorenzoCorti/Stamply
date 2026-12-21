# Stamply

Archivio personale per francobolli, utilizzabile anche offline come PWA. I dati e le immagini restano nel browser del dispositivo tramite IndexedDB.

## Funzioni
- Collezione, doppioni e wishlist con riepilogo quantità e valore stimato della collezione.
- Ricerca per nome, paese, anno, tema e note; filtri per paese e tema.
- Ordinamento per data di inserimento, nome, anno e valore; vista griglia o lista.
- Foto fronte e retro, scegliendo file o fotocamera del telefono, compresse sul dispositivo, con anteprima nel modulo.
- Backup e ripristino JSON; esportazione CSV senza fotografie.
- Aggiornamenti automatici della PWA, versione visibile nell’intestazione e nel piè di pagina; popup con changelog solo quando una nuova versione è pronta da installare.

## Pubblicazione su GitHub Pages
Caricare `index.html`, `app.js`, `sw.js`, `manifest.json` e `icon.svg` nella radice del repository, poi abilitare Pages dal branch scelto e cartella `/ (root)`. Estrarre lo ZIP prima di caricare i file. Per installarla su iPhone aprire l’URL in Safari e selezionare Condividi → Aggiungi alla schermata Home.

## Dati
Esportare un backup JSON prima di cancellare i dati del browser o cambiare dispositivo. L’importazione aggiunge le schede e aggiorna quelle che hanno lo stesso identificativo.

## Licenza
CC BY-NC-SA 4.0.

## Aggiornamenti
Per ogni nuova release aggiornare `version` e `changes` in `version.json`, `APP_VERSION` in `update.js` e `CACHE_NAME` in `sw.js`. Pubblicare tutti i file insieme: quando il browser rileva una nuova versione, la prepara e apre il popup con il changelog e il pulsante Installa aggiornamento. Più tardi rimanda la richiesta alla prossima apertura della app. L’app evita di interrompere una scheda in compilazione.
