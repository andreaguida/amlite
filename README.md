# AmLite

**[English](#english) · [Italiano](#italiano)**

A userscript that makes browsing Amazon lighter and faster. It rebuilds the heaviest pages (home, search, product, reviews) as plain, clean pages, without ads, autoplay videos, the AI assistant or the hundreds of scripts Amazon loads. Cart, checkout and account pages keep Amazon's own page and only get the same look.

Works on **amazon.it**, **amazon.com** and **amazon.co.uk**. The interface switches between Italian and English automatically.

| Search · Ricerca | Product · Prodotto | Home |
|---|---|---|
| ![Search results](screenshots/search.png) | ![Product page](screenshots/product.png) | ![Home](screenshots/home.png) |

> Independent, unofficial project: not affiliated with, sponsored or endorsed by Amazon. "Amazon" is a trademark of Amazon.com, Inc. and is used here only to say which website the script works on.
>
> Progetto indipendente e non ufficiale: non è collegato ad Amazon né approvato da Amazon. "Amazon" è un marchio di Amazon.com, Inc. ed è citato solo per indicare su quale sito funziona lo script.

---

## English

### Why

The project started from a simple annoyance: **on Safari for Mac, Amazon was painfully slow to load and to browse**. Product pages took 6–7 seconds, searches more than 4, and Safari kept using more and more memory the longer Amazon stayed open. Content blockers didn't help, and the same pages opened much faster in Chrome.

The reason is the way Amazon builds its pages. An Amazon product page is about 3 MB of HTML with hundreds of inline scripts and more than 10,000 elements. Browsers like Safari can spend several seconds just running them. AmLite reads the same page **without running its scripts** and shows only what matters.

Measured in Safari on a Mac (same product page, same connection):

| Page | Amazon | AmLite |
|---|---|---|
| Search | 4.4 s | 1.2 s |
| Product | 6–7 s | ~1 s for the top of the page, ~2 s complete |
| Reviews | — | 0.5 s |

### What you get

- **Search:** real results only (sponsored ones hidden, with a switch to show them), image, price, rating, Prime, delivery. Search suggestions while you type.
- **Product page:** full-screen photo gallery with zoom and swipe, price and discount, variants, delivery, seller, bullet points, details, "Add to cart" (Amazon's own form), star breakdown, reviews, customer photos and videos.
- **Reviews page:** filters by stars, most recent, most helpful, verified purchases only.
- **Home:** search, shortcuts, recently viewed, products from Amazon's home cards and recommendations based on your history.
- **Cart, checkout, orders, account, lists:** Amazon's page, untouched, with the same header and fonts. Suggestions are removed from the cart. Checkout only gets fonts and rounded buttons.
- **Faster navigation:** the page starts downloading as soon as you hover or touch a link, and moving between rebuilt pages doesn't reload everything.
- **Mobile:** works with Amazon's mobile site too (on mobile, variants open in the full version).
- On every page: **Full version** link and a **Pause** button.

### Install

1. Install a userscript manager:
   - **Safari (Mac, iPhone, iPad):** [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) (free)
   - **Chrome, Firefox, Edge:** [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/)
2. Open **[amlite.user.js](https://raw.githubusercontent.com/andreaguida/amlite/main/amlite.user.js)** and install it (in Userscripts on Safari: save the file into the Userscripts folder).
3. Allow the extension on amazon.it / amazon.com / amazon.co.uk.

Updates come from this repository: Tampermonkey and Violentmonkey install them automatically, in Userscripts check for them from the extension's popup.

### Privacy

The script runs entirely in your browser. It talks only to the Amazon site you are on (same pages and the same search-suggestion service Amazon itself uses). It collects nothing and sends nothing anywhere else.

### Limits

- Amazon changes its pages often. When the script doesn't recognise a page, it opens the normal Amazon page and the button at the bottom right says why: please [open an issue](https://github.com/andreaguida/amlite/issues) with the reason and the address.
- Opening a product directly (from an outside link) still waits for Amazon to send the page, about 1 second for the top part.
- Amazon shows 10 reviews at a time; for more, use the full version.
- Tested mainly on amazon.it with Safari. amazon.com and amazon.co.uk use the same structure, but feedback is welcome.

---

## Italiano

### Perché

Il progetto è nato da un fastidio molto concreto: **su Safari per Mac, Amazon era lentissimo da caricare e da navigare**. Le pagine prodotto impiegavano 6-7 secondi, le ricerche più di 4, e più Amazon restava aperto più Safari occupava memoria. I content blocker non servivano a niente, e le stesse pagine su Chrome si aprivano molto più in fretta.

Il motivo è il modo in cui Amazon costruisce le sue pagine. La pagina di un prodotto Amazon pesa circa 3 MB di HTML, con centinaia di script e più di 10.000 elementi. Browser come Safari impiegano diversi secondi solo per eseguirli. AmLite legge la stessa pagina **senza eseguire i suoi script** e mostra solo quello che serve.

Misure su Safari per Mac (stessa pagina, stessa connessione):

| Pagina | Amazon | AmLite |
|---|---|---|
| Ricerca | 4,4 s | 1,2 s |
| Prodotto | 6–7 s | ~1 s la parte alta, ~2 s completa |
| Recensioni | — | 0,5 s |

### Cosa fa

- **Ricerca:** solo i risultati veri (sponsorizzati nascosti, con un interruttore per mostrarli), immagine, prezzo, valutazione, Prime, consegna. Suggerimenti mentre scrivi.
- **Pagina prodotto:** galleria a schermo intero con zoom e scorrimento, prezzo e sconto, varianti, consegna, venditore, punti elenco, dettagli, "Aggiungi al carrello" (il modulo di Amazon), stelle, recensioni, foto e video dei clienti.
- **Pagina recensioni:** filtri per stelle, più recenti, più utili, solo acquisti verificati.
- **Home:** ricerca, scorciatoie, visti di recente, prodotti dalle schede della home di Amazon e consigli in base alla cronologia.
- **Carrello, checkout, ordini, account, liste:** la pagina di Amazon, intatta, con la stessa barra e gli stessi caratteri. Dal carrello spariscono i suggerimenti. Nel checkout cambiano solo caratteri e pulsanti.
- **Navigazione più rapida:** la pagina inizia a scaricarsi appena passi o appoggi il dito su un link, e passando da una pagina ricostruita all'altra non si ricarica tutto.
- **Mobile:** funziona anche con la versione mobile di Amazon (su mobile le varianti si scelgono dalla versione completa).
- Su ogni pagina: link **Versione completa** e pulsante **Metti in pausa**.

### Installazione

1. Installa un gestore di userscript:
   - **Safari (Mac, iPhone, iPad):** [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) (gratis)
   - **Chrome, Firefox, Edge:** [Tampermonkey](https://www.tampermonkey.net/) o [Violentmonkey](https://violentmonkey.github.io/)
2. Apri **[amlite.user.js](https://raw.githubusercontent.com/andreaguida/amlite/main/amlite.user.js)** e installalo (con Userscripts su Safari: salva il file nella cartella di Userscripts).
3. Consenti l'estensione su amazon.it / amazon.com / amazon.co.uk.

Gli aggiornamenti arrivano da questo repository: Tampermonkey e Violentmonkey li installano da soli, in Userscripts si controllano dal popup dell'estensione.

### Privacy

Lo script lavora solo nel tuo browser. Comunica soltanto con il sito Amazon su cui ti trovi (le stesse pagine e lo stesso servizio di suggerimenti usato da Amazon). Non raccoglie nulla e non invia nulla altrove.

### Limiti

- Amazon cambia spesso le sue pagine. Se lo script non riconosce una pagina, apre quella normale di Amazon e il pulsante in basso a destra spiega il motivo: [apri una segnalazione](https://github.com/andreaguida/amlite/issues) con il motivo e l'indirizzo.
- Aprendo un prodotto direttamente (da un link esterno) bisogna comunque aspettare che Amazon invii la pagina, circa 1 secondo per la parte alta.
- Amazon mostra 10 recensioni per volta: per leggerne altre si usa la versione completa.
- Provato soprattutto su amazon.it con Safari. amazon.com e amazon.co.uk hanno la stessa struttura, ma ogni segnalazione è utile.

---

[MIT](LICENSE) © 2026 Andrea Guida
