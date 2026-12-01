// ==UserScript==
// @name            AmLite
// @namespace       https://github.com/andreaguida/amlite
// @version         2.1
// @description     A lighter, faster way to browse Amazon: rebuilds home, search, product and review pages without ads, videos, AI assistant or heavy scripts. Cart and checkout keep working as usual. amazon.it, amazon.com, amazon.co.uk.
// @description:it  Un modo più leggero e veloce di usare Amazon: ricostruisce home, ricerca, pagine prodotto e recensioni senza annunci, video, assistente AI e script pesanti. Carrello e checkout funzionano come sempre. amazon.it, amazon.com, amazon.co.uk.
// @author          Andrea Guida
// @homepageURL     https://github.com/andreaguida/amlite
// @supportURL      https://github.com/andreaguida/amlite/issues
// @updateURL       https://raw.githubusercontent.com/andreaguida/amlite/main/amlite.user.js
// @downloadURL     https://raw.githubusercontent.com/andreaguida/amlite/main/amlite.user.js
// @license         MIT
// @match           https://www.amazon.it/*
// @match           https://www.amazon.com/*
// @match           https://www.amazon.co.uk/*
// @run-at          document-start
// @inject-into     content
// @grant           none
// @noframes
// ==/UserScript==

// AmLite — userscript per una versione leggera delle pagine di Amazon.
// Sulle pagine di ricerca e prodotto di amazon.it ferma il caricamento della
// pagina originale (prima che parta qualsiasi suo script), la riscarica, la
// legge con DOMParser (che non esegue script) e mostra una versione leggera.
// Carrello, checkout, ordini, account e liste restano pagine di Amazon: ricevono solo la stessa grafica.
(() => {
  "use strict";

  const VERSION = "2.1";
  const FULL_PARAM = "amzfull";              // ?amzfull=1 → pagina originale
  const LS_OFF = "amazonEssenziale.off";     // "1" → estensione in pausa
  const LS_ADS = "amazonEssenziale.showAds"; // "1" → mostra sponsorizzati
  const ORIGIN = location.origin;

  // Siti supportati: marketplace per i suggerimenti di ricerca e lingua dell'interfaccia.
  const SITES = {
    "www.amazon.it": { lang: "it", mid: "APJ6JRA9NG5V4", plainMid: "35691", lop: "it_IT" },
    "www.amazon.com": { lang: "en", mid: "ATVPDKIKX0DER", plainMid: "1", lop: "en_US" },
    "www.amazon.co.uk": { lang: "en", mid: "A1F83G8C2ARO7P", plainMid: "3", lop: "en_GB" },
  };
  const SITE = SITES[location.hostname] || SITES["www.amazon.it"];
  // Testi dell'interfaccia: la chiave è il testo italiano.
  const EN = {
    "Cerca": "Search", "Cerca su Amazon": "Search Amazon", "Ordini": "Orders", "Carrello": "Cart",
    "Caricamento…": "Loading…", "Versione completa": "Full version", "versione completa": "full version",
    "Metti in pausa": "Pause", "⚡ Versione essenziale": "⚡ Essential version", "⚡ Riattiva la versione essenziale": "⚡ Turn the essential version back on",
    "non riuscito": "failed", "Nessun risultato per": "No results for", "Sponsorizzato": "Sponsored", "prime": "prime",
    "Prezzo non disponibile": "Price not available", "Mostra sponsorizzati": "Show sponsored", "nascosti": "hidden",
    "Precedente": "Previous", "Successiva": "Next", "Pagina": "Page", "Clic per ingrandire": "Click to enlarge",
    "Altre varianti": "More options", "Spedito da": "Ships from", "Venduto da": "Sold by", "Resi": "Returns", "Pagamento": "Payment",
    "Quantità": "Qty", "Aggiungi al carrello": "Add to cart", "Vedi le offerte disponibili": "See available offers",
    "su 5": "out of 5", "valutazioni": "ratings", "Caricamento di dettagli e recensioni…": "Loading details and reviews…",
    "Descrizione": "Description", "Dettagli": "Details", "Recensioni": "Reviews",
    "Tutte le recensioni, con i filtri →": "All reviews, with filters →", "Acquisto verificato": "Verified purchase",
    "Clic per leggere tutto": "Click to read it all", "… leggi tutto": "… read more", "Foto e video dei clienti": "Customer photos and videos",
    "foto": "photos", "Chiudi (Esc)": "Close (Esc)", "Clic per lo zoom": "Click to zoom",
    "Più utili": "Most helpful", "Più recenti": "Most recent", "Solo acquisti verificati": "Verified purchases only",
    "Tutte": "All", "Positive": "Positive", "Critiche": "Critical", "Torna al prodotto": "Back to the product",
    "Nessuna recensione con questi filtri.": "No reviews match these filters.",
    "Amazon mostra 10 recensioni per volta. Per leggerne altre apri la ": "Amazon shows 10 reviews at a time. To read more, open the ",
    "Acquista di nuovo": "Buy again", "Liste dei desideri": "Wish lists", "Offerte": "Deals", "Bestseller": "Best sellers",
    "Cronologia": "History", "Account": "Account", "Visti di recente": "Recently viewed",
    "Dalla home di Amazon": "From the Amazon home page", "Consigliati per te": "Recommended for you",
    "layout non riconosciuto": "layout not recognised",
  };
  const t = (str) => (SITE.lang === "it" ? str : (EN[str] ?? str));

  if (window.top !== window) return;

  // Che tipo di pagina è un indirizzo: serve all'avvio e per la navigazione interna.
  // Offerte: se all'ultimo tentativo le offerte arrivavano solo via script, per un giorno
  // la pagina resta quella di Amazon (con la nostra grafica) invece di riprovare ogni volta.
  const DEALS_FULL = "amazonEssenziale.dealsFull";
  function dealsFullRecent() {
    try { return Date.now() - Number(localStorage.getItem(DEALS_FULL) || 0) < 864e5; } catch { return false; }
  }

  function classify(u) {
    // /dp/ASIN, /dp/product/ASIN, /gp/product/ASIN, /gp/aw/d/ASIN, /d/ASIN, /exec/obidos/ASIN/ASIN,
    // anche con /ref=… dopo, ?parametri o #ancora
    const asinMatch = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|d|exec\/obidos\/ASIN|o\/ASIN)\/(?:product\/)?([A-Z0-9]{10})(?=[/?#]|$)/i);
    const isDeals = /^\/(gp\/goldbox|deals)(\/|$)/.test(u.pathname) && u.searchParams.get("amzfull") !== "1" && !dealsFullRecent();
    const reviewsMatch = u.pathname.match(/\/product-reviews\/([A-Z0-9]{10})(?=[/?]|$)/i);
    const isSearch = u.pathname === "/s" || u.pathname.startsWith("/s/");
    const isHome = /^\/(ref=[^/]*)?$/.test(u.pathname) && !u.search.replace(/^\?/, "").split("&").some((x) => x && !/^(ref|ref_|pd_rd_|pf_rd_|amzfull)/.test(x));
    const kind = asinMatch ? "product"
      : reviewsMatch ? "reviews"
      : isHome ? "home"
      : isDeals ? "deals"
      : (isSearch && (u.searchParams.has("k") || u.searchParams.has("rh")) ? "search" : null);
    return { asinMatch, reviewsMatch, kind };
  }
  let url = new URL(location.href);
  let { asinMatch, reviewsMatch, kind } = classify(url);

  // Pagine che NON ricostruiamo (servono i loro script: carrello, checkout,
  // ordini, account, liste…) ma a cui diamo solo la stessa grafica.
  const p = url.pathname;
  const skinKind = kind ? null
    : /^\/(checkout|gp\/buy)(\/|$)/.test(p) ? "checkout"
    : /^\/(gp\/cart|cart)(\/|$)/.test(p) ? "cart"
    : /^\/(gp\/css|your-orders|gp\/your-account|your-account|hz\/wishlist|gp\/buyagain|gp\/history|gp\/registry|gp\/offer-listing|gp\/goldbox|deals|deal)(\/|$)/.test(p) ? "page"
    : null;
  if (!kind && !skinKind) return;

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
  };

  function fullUrl() {
    const u = new URL(location.href);
    u.searchParams.set(FULL_PARAM, "1");
    return u.toString();
  }
  function liteUrl() {
    const u = new URL(location.href);
    u.searchParams.delete(FULL_PARAM);
    return u.toString();
  }

  // Sulla pagina originale: un piccolo pulsante per tornare alla versione essenziale.
  function addReturnPill(label, onClick) {
    const add = () => {
      const b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:8px 14px;border-radius:20px;border:0;background:#232f3e;color:#fff;font:600 13px -apple-system,system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer";
      b.addEventListener("click", onClick);
      document.body.appendChild(b);
    };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add, { once: true });
  }

  if (skinKind) {
    if (ls.get(LS_OFF) !== "1") applySkin(skinKind);
    return;
  }

  if (url.searchParams.get(FULL_PARAM) === "1") {
    // se ci siamo arrivati per un errore, il pulsante dice perché (diagnostica)
    let why = null;
    try { why = sessionStorage.getItem("amazonEssenziale.why"); sessionStorage.removeItem("amazonEssenziale.why"); } catch {}
    addReturnPill(why ? `⚡ v${VERSION} · ${t("non riuscito")}: ${why}` : t("⚡ Versione essenziale"), () => location.assign(liteUrl()));
    return;
  }
  if (ls.get(LS_OFF) === "1") {
    addReturnPill(t("⚡ Riattiva la versione essenziale"), () => { ls.set(LS_OFF, null); location.reload(); });
    return;
  }

  // ---------- grafica uniforme per le pagine non ricostruite ----------
  // Solo CSS e la nostra barra in alto: la pagina di Amazon e i suoi script
  // restano intatti, quindi carrello, checkout e account funzionano come sempre.
  function applySkin(which) {
    const FONT = '-apple-system,BlinkMacSystemFont,"Helvetica Neue",system-ui,sans-serif';
    const BASE = `
html body, html body *:not(svg):not(path){font-family:${FONT}!important}
.a-button,.a-button-inner,.a-button-text,.a-button-input{border-radius:20px!important}
.a-box,.a-cardui,.a-box-inner{border-radius:10px!important}
[id*="rufus" i]{display:none!important}`;
    const NAV = `
#navbar,#navbar-main,#nav-belt,#nav-main,#nav-subnav,#navFooter,.navLeftFooter,#rhf,#rhf-container,#skiplink,#shortcut-menu{display:none!important}
#ae-header{position:sticky;top:0;z-index:2147483000;background:#232f3e;color:#fff;display:flex;gap:16px;align-items:center;padding:10px 20px;font-size:15px;line-height:1.45}
#ae-header .ae-logo{color:#fff!important;font-weight:700;font-size:18px;text-decoration:none!important;white-space:nowrap}
#ae-header form{flex:1;display:flex;max-width:720px;margin:0;position:relative}
#ae-header input{flex:1;padding:8px 12px;border:0;border-radius:6px 0 0 6px;font-size:15px;background:#fff;color:#111;height:auto;box-shadow:none;outline:none}
#ae-header button{border:0;background:#febd69;color:#111;padding:0 16px;border-radius:0 6px 6px 0;font-weight:600;cursor:pointer;font-size:14px}
#ae-header nav{display:flex;gap:16px;white-space:nowrap}#ae-header nav a{color:#fff!important;text-decoration:none!important}
#ae-header .sug{position:absolute;top:100%;left:0;right:0;z-index:30;background:#fff;color:#111;border:1px solid #e3e6e6;border-radius:0 0 8px 8px;box-shadow:0 8px 20px rgba(0,0,0,.18);overflow:hidden;text-align:left}
#ae-header .sug[hidden]{display:none}
#ae-header .si{padding:8px 14px;cursor:pointer;font-size:15px}#ae-header .si.on,#ae-header .si:hover{background:#f3f4f4}#ae-header .si b{font-weight:600}
@media (max-width:700px){#ae-header{flex-wrap:wrap;gap:8px 14px;padding:8px 12px}#ae-header form{order:3;flex-basis:100%;max-width:none}#ae-header nav{margin-left:auto}#ae-header input{font-size:16px}}`;
    // suggerimenti e pubblicità del carrello
    const CART = `
#sc-rec-right,#sc-rec-bottom,#sc-new-upsell,#bottom,[id^="sc-rec-"],[cel_widget_id^="sc-rec"],[data-cel-widget^="sc-rec"],[cel_widget_id*="sc-upsell"],[data-cel-widget*="sc-upsell"],#sc-saved-cart-recommendations,#sp_detail,#sp_detail2{display:none!important}`;

    const css = BASE + (which === "checkout" ? "" : NAV) + (which === "cart" ? CART : "");
    const st = document.createElement("style");
    st.id = "ae-skin";
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
    if (which === "checkout") return; // nel checkout teniamo l'intestazione di Amazon

    const ready = () => {
      const n = (document.querySelector("#nav-cart-count")?.textContent || "").trim();
      const input = h("input", { name: "k", type: "search", placeholder: t("Cerca su Amazon") });
      document.body.prepend(h("header", { id: "ae-header" },
        h("a", { class: "ae-logo", href: "/" }, "amazon"),
        h("form", { action: "/s", method: "get", role: "search" }, input, h("button", { type: "submit", text: t("Cerca") })),
        h("nav", null,
          h("a", { href: "/gp/css/order-history", text: t("Ordini") }),
          h("a", { href: "/gp/cart/view.html" }, t("Carrello"), n && n !== "0" ? ` (${n})` : ""))));
      attachSuggest(input);
    };
    if (document.body) ready(); else document.addEventListener("DOMContentLoaded", ready, { once: true });
  }

  // ---- Da qui: versione essenziale ----
  window.stop();

  let timing = { kind };
  window.__amazonEssenziale = timing;

  // ---------- utilità DOM (solo textContent: niente HTML di Amazon nella pagina) ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false || kid === "") continue;
      el.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid);
    }
    return el;
  }
  const clean = (s) => (s || "").replace(/[‎‏‪-‮]/g, "").replace(/\s+/g, " ").trim();
  const textOf = (root, sel) => { const e = root.querySelector(sel); return e ? clean(e.textContent) : ""; };
  const firstText = (root, sels) => { for (const s of sels) { const t = textOf(root, s); if (t) return t; } return ""; };

  function safeHref(href) {
    if (!href) return null;
    try {
      const u = new URL(href, ORIGIN);
      if (u.origin !== ORIGIN) return null;
      return u.pathname + u.search + u.hash;
    } catch { return null; }
  }
  function safeImg(src) {
    if (!src || !/^https:\/\/(m\.media-amazon\.com|images-[a-z]+\.ssl-images-amazon\.com)\//.test(src)) return null;
    return src;
  }
  // Ridimensiona un'immagine Amazon cambiando il suffisso (._AC_SX300_.jpg → ._AC_SL<size>_.jpg)
  function resizeImg(src, size) {
    return src.replace(/\._[^/]*_\.(jpe?g|png|webp|gif)$/i, `._AC_SL${size}_.$1`);
  }
  const starsLabel = (s) => { const m = (s || "").match(/([0-9]+[.,][0-9])/); return m ? "★ " + m[1] : ""; };

  // ---------- scheletro della pagina ----------
  const CSS = `
:root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#5f6b76;--line:#e3e6e6;--card:#fafafa;--acc:#007185;--hdr:#232f3e;--btn:#ffd814;--btnfg:#0f1111;--price:#b12704}
@media (prefers-color-scheme:dark){:root{--bg:#141618;--fg:#e8eaed;--mut:#9aa4ad;--line:#2b3036;--card:#1c1f22;--acc:#5ec4d6;--price:#ff8a65}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Helvetica Neue",system-ui,sans-serif}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
header{position:sticky;top:0;z-index:5;background:var(--hdr);color:#fff;display:flex;gap:16px;align-items:center;padding:10px 20px}
header .logo{color:#fff;font-weight:700;font-size:18px;white-space:nowrap}header .logo span{color:#febd69;font-weight:500;margin-left:4px;font-size:14px}
header form{flex:1;display:flex;max-width:720px}header input{flex:1;padding:8px 12px;border:0;border-radius:6px 0 0 6px;font-size:15px;background:#fff;color:#111}
header button{border:0;background:#febd69;color:#111;padding:0 16px;border-radius:0 6px 6px 0;font-weight:600;cursor:pointer}
header nav{display:flex;gap:16px;white-space:nowrap}header nav a{color:#fff}
main{max-width:1150px;margin:0 auto;padding:20px}
.bar{display:flex;justify-content:space-between;align-items:center;gap:12px;color:var(--mut);font-size:13px;margin-bottom:14px;flex-wrap:wrap}
.bar label{cursor:pointer}.bar a,.bar button.link{color:var(--mut);background:none;border:0;font:inherit;cursor:pointer;padding:0;text-decoration:underline}
.res{display:flex;gap:18px;padding:14px 0;border-bottom:1px solid var(--line)}
.res .img{width:150px;height:150px;flex:none;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:8px;overflow:hidden}
.res .img img{max-width:100%;max-height:100%;object-fit:contain}
.res h2{font-size:16px;font-weight:500;margin:0 0 6px}.res h2 a{color:var(--fg)}
.meta{color:var(--mut);font-size:13px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.price{color:var(--price);font-size:20px;font-weight:600}.old{color:var(--mut);text-decoration:line-through;font-size:13px;margin-left:6px}
.tag{font-size:11px;padding:1px 6px;border-radius:4px;background:#00a8e1;color:#fff;font-weight:700}.tag.ad{background:var(--mut)}
.pager{display:flex;gap:16px;justify-content:center;padding:24px 0}
.prod{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) 290px;gap:28px;align-items:start}
@media (max-width:980px){.prod{grid-template-columns:1fr}}
.gallery .main{background:#fff;border-radius:10px;display:flex;align-items:center;justify-content:center;aspect-ratio:1;overflow:hidden}
.gallery .main img{width:100%;height:100%;object-fit:contain}
.feat{margin-top:12px;font-size:13px}.feat div{margin:3px 0}.feat span{color:var(--mut);margin-right:4px}
.thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.thumbs img{width:54px;height:54px;object-fit:contain;background:#fff;border:2px solid var(--line);border-radius:6px;cursor:pointer}.thumbs img.on{border-color:var(--acc)}
h1{font-size:22px;font-weight:500;margin:0 0 6px;line-height:1.3}
.box{border:1px solid var(--line);border-radius:10px;padding:16px;background:var(--card)}
.box .price{font-size:26px}.box p{margin:8px 0}.avail{color:#067d62;font-weight:600}
.box select{padding:6px;border-radius:6px;margin:6px 0 10px}
.cta{width:100%;padding:10px;border:0;border-radius:20px;background:var(--btn);color:var(--btnfg);font-weight:600;font-size:15px;cursor:pointer}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px}.chips a{border:1px solid var(--line);border-radius:6px;padding:4px 10px;color:var(--fg);font-size:13px}.chips a.on{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
ul.bul{padding-left:18px}ul.bul li{margin:6px 0}
table.spec{border-collapse:collapse;width:100%;font-size:14px}table.spec td{border-top:1px solid var(--line);padding:6px 8px;vertical-align:top}table.spec td:first-child{color:var(--mut);width:40%}
h3{font-size:17px;margin:26px 0 8px}
.revs{max-width:820px}.rev{padding:16px 0;border-bottom:1px solid var(--line)}
.rev .rh{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.st{color:#f0a500;letter-spacing:1px;white-space:nowrap}
.rev .meta{margin:4px 0}.rb{white-space:pre-line;margin:8px 0}.rb.clamp{display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer;position:relative}
.rb.clamp::after{content:"${t("… leggi tutto")}";position:absolute;right:0;bottom:0;background:var(--bg);color:var(--acc);padding-left:6px}
.ri{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.ri img{width:72px;height:72px;object-fit:cover;border-radius:6px;background:#fff}
.hist{display:grid;gap:6px;max-width:420px;margin:10px 0 6px}.hist a{display:grid;grid-template-columns:44px 1fr 40px;gap:10px;align-items:center;color:var(--fg);font-size:13px}
.barbg{height:10px;background:var(--line);border-radius:5px;overflow:hidden}.hbar{display:block;height:100%;background:#f0a500}
.rvprod{display:flex;gap:14px;align-items:center;margin-bottom:10px}.rvprod img{width:70px;height:70px;object-fit:contain;background:#fff;border-radius:6px}
.filters .chips{margin:4px 0 8px}
.hero{max-width:720px;margin:30px auto 26px}.hero form{display:flex}.hero input{flex:1;padding:14px 16px;font-size:18px;border:1px solid var(--line);border-radius:10px 0 0 10px;background:var(--bg);color:var(--fg)}
.hero button{border:0;background:#febd69;color:#111;padding:0 24px;border-radius:0 10px 10px 0;font-weight:600;font-size:16px;cursor:pointer}
.short{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-bottom:30px}.short a{border:1px solid var(--line);border-radius:20px;padding:7px 16px;color:var(--fg);background:var(--card)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:16px}
.grid a{color:var(--fg);display:block;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px}
.grid .gi{background:#fff;border-radius:6px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden;margin-bottom:8px}.grid .gi img{width:100%;height:100%;object-fit:contain}
.grid .gt{font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.grid .price{font-size:15px}
h4{font-size:15px;margin:18px 0 2px}
.sug{position:absolute;top:100%;left:0;right:0;z-index:30;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:0 0 8px 8px;box-shadow:0 8px 20px rgba(0,0,0,.18);overflow:hidden;text-align:left}
.si{padding:8px 14px;cursor:pointer;font-size:15px}.si.on,.si:hover{background:var(--card)}.si b{font-weight:600}
.row{display:flex;gap:12px;overflow-x:auto;padding:6px 0 10px}
.pc{flex:none;width:170px;color:var(--fg);display:block;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px}
.pc .gi{background:#fff;border-radius:6px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden;margin-bottom:8px}.pc .gi img{width:100%;height:100%;object-fit:contain}
.pc .gt{font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pc .price{font-size:15px}
.media{display:flex;gap:8px;overflow-x:auto;padding:8px 0 14px}
.mt{flex:none;width:112px;height:112px;padding:0;border:1px solid var(--line);border-radius:8px;overflow:hidden;position:relative;background:#000;cursor:pointer;color:#fff}
.mt img{width:100%;height:100%;object-fit:cover;display:block}
.play{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.72);color:#fff;font-size:12px;padding:2px 6px;border-radius:4px}
.lb{position:fixed;inset:0;background:rgba(0,0,0,.9);z-index:100;display:flex;align-items:center;justify-content:center}
.lbstage{max-width:92vw;max-height:84vh;overflow:auto;-webkit-overflow-scrolling:touch;border-radius:6px}
.lbstage img,.lbstage video{max-width:84vw;max-height:78vh;border-radius:6px;background:#000;display:block;cursor:zoom-in}
.lbstage img.zoom{max-width:none;max-height:none;width:auto;cursor:zoom-out}
.rimg{padding:0;border:0;background:none;cursor:zoom-in}
.lbcap{position:absolute;bottom:18px;left:0;right:0;text-align:center;color:#ddd;font-size:14px;padding:0 70px}
.lbx,.lbp,.lbn{position:absolute;background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:50%;width:44px;height:44px;font-size:22px;cursor:pointer}
.lbx{top:16px;right:16px}.lbp{left:16px;top:calc(50% - 22px)}.lbn{right:16px;top:calc(50% - 22px)}
.grid .pc{width:auto}
.loading{padding:80px 20px;text-align:center;color:var(--mut)}
@media (max-width:700px){
header{flex-wrap:wrap;gap:8px 14px;padding:8px 12px}header form{order:3;flex-basis:100%;max-width:none}header nav{margin-left:auto;gap:14px}
header input,.hero input{font-size:16px}
main{padding:12px}
.res{gap:12px;padding:12px 0}.res .img{width:96px;height:96px}.res h2{font-size:14px;line-height:1.35}.price{font-size:17px}
h1{font-size:19px}.box .price{font-size:22px}.prod{gap:16px}
.hero{margin:14px auto 18px}.short{gap:8px}.short a{padding:6px 12px;font-size:14px}.pc{width:140px}
.lbcap{padding:0 12px;bottom:10px}.lbp,.lbn{top:auto;bottom:56px}
}
.err{padding:60px 20px;text-align:center}
`;

  let root = document.documentElement;
  if (!root) { root = document.createElement("html"); document.appendChild(root); }
  while (root.firstChild) root.removeChild(root.firstChild);
  const head = h("head", null,
    h("meta", { charset: "utf-8" }),
    h("meta", { name: "viewport", content: "width=device-width,initial-scale=1" }),
    h("title", { text: "Amazon" }),
    h("style", { text: CSS }));
  const body = h("body");
  root.append(head, body);

  let q = kind === "search" ? (url.searchParams.get("k") || "") : "";
  const cartCount = h("span");
  const searchInput = h("input", { name: "k", type: "search", placeholder: t("Cerca su Amazon"), value: q, autocomplete: "off" });
  body.append(
    h("header", null,
      h("a", { class: "logo", href: "/" }, "amazon"),
      h("form", { action: "/s", method: "get", role: "search" }, searchInput, h("button", { type: "submit", text: t("Cerca") })),
      h("nav", null,
        h("a", { href: "/gp/css/order-history", text: t("Ordini") }),
        h("a", { href: "/gp/cart/view.html" }, t("Carrello"), cartCount))));
  const main = h("main", null, h("div", { class: "loading", text: t("Caricamento…") }));
  body.append(main);
  attachSuggest(searchInput);

  // ---------- suggerimenti di ricerca (servizio di Amazon, stesso dominio) ----------
  function attachSuggest(input) {
    const box = h("div", { class: "sug", hidden: true });
    input.parentElement.style.position = "relative";
    input.parentElement.append(box);
    let timer = 0, ctrl = null, items = [], sel = -1, typed = "";
    input.setAttribute("autocomplete", "off");
    input.addEventListener("input", () => {
      clearTimeout(timer);
      typed = input.value;
      if (!typed.trim()) return hide();
      timer = setTimeout(() => load(typed), 110);
    });
    async function load(v) {
      ctrl?.abort();
      ctrl = typeof AbortController === "function" ? new AbortController() : null;
      const p = new URLSearchParams({
        limit: "10", prefix: v, "suggestion-type": "KEYWORD", "page-type": "Gateway", alias: "aps",
        "site-variant": "desktop", version: "3", event: "onkeypress", lop: SITE.lop,
        mid: SITE.mid, "plain-mid": SITE.plainMid, "client-info": "search-ui",
      });
      try {
        const j = await (await fetch("/suggestions?" + p, { credentials: "include", signal: ctrl?.signal })).json();
        if (input.value !== v) return;
        items = [...new Set((j.suggestions || []).filter((s) => s.type === "KEYWORD" && s.value).map((s) => s.value))].slice(0, 10);
        render(v);
      } catch {}
    }
    function render(v) {
      sel = -1;
      const low = v.toLowerCase();
      box.replaceChildren(...items.map((t) => h("div", { class: "si", onmousedown: (e) => { e.preventDefault(); go(t); } },
        t.toLowerCase().startsWith(low) ? [h("span", { text: t.slice(0, v.length) }), h("b", { text: t.slice(v.length) })] : t)));
      box.hidden = !items.length;
    }
    function hide() { box.hidden = true; sel = -1; }
    function go(t) { input.value = t; hide(); if (input.form.requestSubmit) input.form.requestSubmit(); else input.form.submit(); }
    input.addEventListener("keydown", (e) => {
      if (box.hidden || !items.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        // ciclo: nessuna selezione (-1) → 0 … n-1 → di nuovo nessuna selezione
        if (e.key === "ArrowDown") sel = sel + 1 >= items.length ? -1 : sel + 1;
        else sel = sel - 1 < -1 ? items.length - 1 : sel - 1;
        [...box.children].forEach((c, i) => c.classList.toggle("on", i === sel));
        input.value = sel >= 0 ? items[sel] : typed;
      } else if (e.key === "Escape") { hide(); }
    });
    input.addEventListener("blur", () => setTimeout(hide, 150));
    input.addEventListener("focus", () => { if (items.length && input.value === typed) box.hidden = false; });
  }

  function toolbar(extra) {
    return h("div", { class: "bar" },
      h("div", null, extra || "", h("span", { style: "margin-left:10px;opacity:.6", text: `v${VERSION}` })),
      h("div", null,
        h("a", { href: fullUrl(), text: t("Versione completa") }), "  ·  ",
        h("button", { class: "link", text: t("Metti in pausa"), onclick: () => { ls.set(LS_OFF, "1"); location.reload(); } })));
  }

  function fallbackToFull(reason) {
    timing.fallback = reason;
    try { sessionStorage.setItem("amazonEssenziale.why", String(reason).slice(0, 120)); } catch {}
    location.replace(fullUrl());
  }

  // ---------- caricamento e navigazione interna ----------
  // Ogni pagina si scarica una volta sola e resta in memoria per un po':
  // il download parte già quando il dito o il mouse si appoggia su un link,
  // e i clic tra pagine ricostruite non ricaricano tutta la pagina.
  const cache = new Map();
  const targetFor = (k, path) => (k === "home" ? "/gp/history" : path);

  function startLoad(path, k) {
    const key = targetFor(k, path);
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < 3 * 60 * 1000) return hit;
    const L = streamDoc(key, k === "product");
    cache.set(key, L);
    while (cache.size > 6) cache.delete(cache.keys().next().value);
    return L;
  }

  // Scarica la pagina a pezzi. Per i prodotti, appena sono arrivati titolo,
  // prezzo, carrello e punti elenco (circa a metà del file) rende disponibile
  // una versione parziale, così la parte alta si vede prima.
  function streamDoc(path, wantPartial) {
    const L = { t: Date.now(), done: false };
    let resolvePartial;
    L.partial = new Promise((r) => { resolvePartial = r; });
    L.full = (async () => {
      const res = await fetch(path, { credentials: "include", headers: { Accept: "text/html" } });
      let html = "";
      if (wantPartial && res.body && res.body.getReader && typeof TextDecoder === "function") {
        const rd = res.body.getReader();
        const dec = new TextDecoder();
        let fired = false;
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          html += dec.decode(value, { stream: true });
          if (!fired) {
            const b = html.search(/id="feature-bullets"|id="productFactsDesktopExpander"/);
            if (b >= 0 && html.length > b + 30000 && /id="(productTitle|title)"/.test(html) && /id="add-to-cart-button"|id="availability"/.test(html)) {
              fired = true;
              try { resolvePartial(new DOMParser().parseFromString(html, "text/html")); } catch { resolvePartial(null); }
            }
          }
        }
        html += dec.decode();
      } else {
        html = await res.text();
      }
      const doc = new DOMParser().parseFromString(html, "text/html");
      L.done = true;
      resolvePartial(null);
      return doc;
    })();
    L.full.catch(() => resolvePartial(null));
    return L;
  }

  let navSeq = 0;
  async function route(href, push, restoreY) {
    const u = new URL(href, ORIGIN);
    const c = classify(u);
    if (!c.kind || u.searchParams.get(FULL_PARAM) === "1") { location.assign(u.href); return; }
    if (push) {
      try { history.replaceState({ ...(history.state || {}), ae: 1, y: window.scrollY }, ""); } catch {}
      history.pushState({ ae: 1 }, "", u.pathname + u.search + u.hash);
    }
    url = u;
    ({ asinMatch, reviewsMatch, kind } = c);
    q = kind === "search" ? (u.searchParams.get("k") || "") : "";
    searchInput.value = q;
    const hdrForm = document.querySelector("header form");
    if (hdrForm) hdrForm.style.visibility = "";
    const nav = ++navSeq;
    const t0 = performance.now();
    timing = { kind };
    window.__amazonEssenziale = timing;
    const L = startLoad(u.pathname + u.search, kind);
    if (push) window.scrollTo(0, 0);
    if (!L.done) main.replaceChildren(h("div", { class: "loading", text: t("Caricamento…") }));

    // versione parziale (solo prodotti)
    if (kind === "product" && !L.done) {
      const pd = await L.partial;
      if (nav !== navSeq) return;
      if (pd && !L.done) {
        try { if (renderProduct(pd, true)) timing.partialMs = Math.round(performance.now() - t0); } catch {}
      }
    }

    let doc;
    try { doc = await L.full; }
    catch (e) { if (nav === navSeq) fallbackToFull("fetch: " + e.message); return; }
    if (nav !== navSeq) return;
    timing.fetchMs = Math.round(performance.now() - t0);
    if (doc.querySelector('form[action*="validateCaptcha"]')) { cache.clear(); return fallbackToFull("captcha"); }

    const n = textOf(doc, "#nav-cart-count");
    cartCount.textContent = n && n !== "0" ? ` (${n})` : "";

    const y = window.scrollY;
    let ok = false;
    try {
      ok = kind === "search" ? renderSearch(doc)
        : kind === "product" ? renderProduct(doc, false)
        : kind === "reviews" ? renderReviewsPage(doc)
        : kind === "deals" ? renderDeals(doc)
        : renderHome(doc);
    }
    catch (e) { timing.error = String(e && e.stack || e); ok = false; }
    // offerte caricate solo dallo script di Amazon: pagina di Amazon con la nostra grafica, senza messaggi d'errore
    if (ok === "full") { location.replace(fullUrl()); return; }
    if (!ok) { cache.delete(targetFor(kind, u.pathname + u.search)); return fallbackToFull(timing.error || t("layout non riconosciuto")); }
    if (typeof restoreY === "number") window.scrollTo(0, restoreY);
    else if (timing.partialMs) window.scrollTo(0, y); // il passaggio parziale → completo non fa saltare la pagina
    timing.totalMs = Math.round(performance.now() - t0);
  }

  // clic sui link verso pagine ricostruite: niente ricarica completa
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    let u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch { return; }
    if (u.origin !== ORIGIN) return;
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
    if (!classify(u).kind || u.searchParams.get(FULL_PARAM) === "1") return;
    e.preventDefault();
    route(u.href, true);
  });
  // ricerche dai nostri moduli (barra in alto e home)
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!f || (f.getAttribute("method") || "get").toLowerCase() !== "get" || f.getAttribute("action") !== "/s") return;
    const k = (f.querySelector("[name=k]")?.value || "").trim();
    if (!k) { e.preventDefault(); return; }
    e.preventDefault();
    route("/s?k=" + encodeURIComponent(k), true);
  });
  window.addEventListener("popstate", (e) => route(location.href, false, e.state && typeof e.state.y === "number" ? e.state.y : undefined));

  // download anticipato quando il dito o il mouse si appoggia su un prodotto
  function prefetchLink(a) {
    try {
      const u = new URL(a.getAttribute("href"), location.href);
      if (u.origin !== ORIGIN || u.searchParams.get(FULL_PARAM) === "1") return;
      const c = classify(u);
      if (c.kind === "product" || c.kind === "reviews" || c.kind === "search") startLoad(u.pathname + u.search, c.kind);
    } catch {}
  }
  document.addEventListener("touchstart", (e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a) prefetchLink(a); }, { passive: true, capture: true });
  let hoverT = 0;
  document.addEventListener("mouseover", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    clearTimeout(hoverT);
    if (a) hoverT = setTimeout(() => prefetchLink(a), 70);
  });

  route(location.href, false);

  // ---------- ricerca ----------
  function renderSearch(doc) {
    const items = [...doc.querySelectorAll('div[data-component-type="s-search-result"][data-asin]')]
      .filter((it) => it.dataset.asin);
    if (!items.length) {
      // nessun risultato vero o layout diverso: se Amazon dice "nessun risultato" mostriamolo
      if (/nessun risultato|no results for/i.test(textOf(doc, ".s-no-outline, .s-desktop-content, body").slice(0, 3000))) {
        main.replaceChildren(toolbar(), h("p", { class: "err", text: `${t("Nessun risultato per")} “${q}”.` }));
        document.title = `${q} – Amazon`;
        return true;
      }
      return false;
    }
    const showAds = ls.get(LS_ADS) === "1";
    const isAd = (it) => !!it.querySelector(".puis-sponsored-label-text, .s-sponsored-label-text, [data-component-type='sp-sponsored-result']") || /AdHolder/.test(it.className);

    const list = h("div");
    let shown = 0, hidden = 0;
    for (const it of items) {
      const ad = isAd(it);
      if (ad && !showAds) { hidden++; continue; }
      const asin = it.dataset.asin;
      const title = clean(it.querySelector("h2")?.getAttribute("aria-label") || it.querySelector("h2")?.textContent);
      if (!title) continue;
      const href = `/dp/${asin}`;
      // Su mobile il primo img.s-image può essere l'icona "Altri simili" (svg, lazy):
      // serve quella del prodotto.
      const imgs = [...it.querySelectorAll("img.s-image")];
      const pimg = it.querySelector('img.s-image[data-image-latency="s-product-image"]')
        || imgs.find((i) => !/\.svg|x-locale|transparent-pixel/.test(i.getAttribute("src") || "") && i.getAttribute("width") !== "24px")
        || imgs[0];
      const img = safeImg(pimg?.getAttribute("src")) || safeImg(pimg?.getAttribute("data-src"));
      const price = textOf(it, ".a-price:not(.a-text-price) .a-offscreen");
      const old = textOf(it, '.a-price.a-text-price[data-a-strike="true"] .a-offscreen');
      const rating = starsLabel(textOf(it, ".a-icon-alt"));
      const revEl = it.querySelector('a[href*="customerReviews"]');
      const reviews = revEl ? clean(revEl.getAttribute("aria-label") || revEl.textContent).replace(/[^0-9.]/g, "") : "";
      const prime = !!it.querySelector(".a-icon-prime, [aria-label='Amazon Prime']");
      const delivery = clean(it.querySelector('[data-cy="delivery-recipe"]')?.textContent).replace(/^(Oggi|Domani|Today|Tomorrow)(?=[A-Z])/, "");
      const badge = textOf(it, ".a-badge-text");
      shown++;
      list.append(h("div", { class: "res" },
        h("a", { class: "img", href }, img ? h("img", { src: img, alt: "", loading: shown > 6 ? "lazy" : null }) : ""),
        h("div", null,
          h("h2", null, h("a", { href, text: title })),
          h("div", { class: "meta" },
            ad ? h("span", { class: "tag ad", text: t("Sponsorizzato") }) : "",
            badge ? h("span", { class: "tag", text: badge }) : "",
            rating ? h("span", { text: rating + (reviews ? ` (${reviews})` : "") }) : "",
            prime ? h("span", { class: "tag", text: t("prime") }) : ""),
          price ? h("div", null, h("span", { class: "price", text: price }), old ? h("span", { class: "old", text: old }) : "") : h("div", { class: "meta", text: t("Prezzo non disponibile") }),
          delivery ? h("div", { class: "meta", text: delivery }) : "")));
    }

    const adsToggle = h("label", null,
      h("input", { type: "checkbox", checked: showAds, onchange: (e) => { ls.set(LS_ADS, e.target.checked ? "1" : null); location.reload(); } }),
      ` ${t("Mostra sponsorizzati")}${hidden ? ` (${hidden} ${t("nascosti")})` : ""}`);

    const pager = h("div", { class: "pager" });
    const prev = safeHref(doc.querySelector("a.s-pagination-previous")?.getAttribute("href"));
    const next = safeHref(doc.querySelector("a.s-pagination-next")?.getAttribute("href"));
    const cur = textOf(doc, ".s-pagination-selected");
    if (prev) pager.append(h("a", { href: prev, text: "← " + t("Precedente") }));
    if (cur) pager.append(h("span", { text: t("Pagina") + " " + cur }));
    if (next) pager.append(h("a", { href: next, text: t("Successiva") + " →" }));

    main.replaceChildren(toolbar(adsToggle), list, pager);
    document.title = `${q} – Amazon`;
    timing.results = shown; timing.hiddenAds = hidden;
    return shown > 0 || hidden > 0;
  }

  // ---------- pagina prodotto ----------
  function renderProduct(doc, partial) {
    const asin = asinMatch[1].toUpperCase();
    // desktop: #productTitle — mobile: #title
    const title = textOf(doc, "#productTitle") || textOf(doc, "#title");
    if (!title) return false;
    const mobile = !doc.querySelector("#productTitle");

    // immagini
    const imgs = [];
    const landing = doc.querySelector("#landingImage, #imgBlkFront, #ebooksImgBlkFront, #main-image");
    const mainSrc = safeImg(landing?.getAttribute("data-old-hires")) || safeImg(landing?.getAttribute("src"));
    if (mainSrc) imgs.push(mobile ? resizeImg(mainSrc, 1000) : mainSrc);
    for (const im of doc.querySelectorAll('#altImages li.imageThumbnail img, #altImages li.item:not(.videoThumbnail) img, [id^="image-block-product-image-"] img')) {
      const s = safeImg(im.getAttribute("src"));
      if (s && !/play-icon|video/i.test(s)) imgs.push(resizeImg(s, 1000));
    }
    // mobile: le altre foto sono in data-a-hires di div caricati a mano dallo script
    for (const el of doc.querySelectorAll('[id^="image-block-product-image-"] [data-a-hires]')) {
      const s = safeImg(el.getAttribute("data-a-hires"));
      if (s) imgs.push(resizeImg(s, 1000));
    }
    const uniq = [...new Set(imgs)];
    let current = 0;
    const viewerItems = uniq.map((s) => ({ type: "img", src: resizeImg(s, 1500), thumb: s, title }));
    const big = h("img", { src: uniq[0] || "", alt: title, title: t("Clic per ingrandire"), style: "cursor:zoom-in",
      onclick: () => openViewer(viewerItems, current) });
    const thumbs = h("div", { class: "thumbs" });
    uniq.forEach((s, i) => {
      const t = h("img", { src: resizeImg(s, 120), alt: "", class: i === 0 ? "on" : null, loading: "lazy",
        onmouseenter: () => select(), onclick: () => select() });
      function select() { current = i; big.src = s; thumbs.querySelectorAll("img").forEach((x) => x.classList.toggle("on", x === t)); }
      thumbs.append(t);
    });
    const gallery = h("div", { class: "gallery" }, h("div", { class: "main" }, big), uniq.length > 1 ? thumbs : "");

    // info
    const byline = doc.querySelector("#bylineInfo");
    const rating = textOf(doc, "#acrPopover .a-icon-alt");
    const reviews = (textOf(doc, "#acrCustomerReviewText") || textOf(doc, '[data-hook="total-rating-count"]')).replace(/[()]/g, "").replace(/\s*(valutazioni|global ratings?|ratings?)\b.*$/i, "");
    const price = firstText(doc, [
      "#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen",
      "#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen",
      "#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen",
      "#apex_desktop .a-price:not(.a-text-price) .a-offscreen",
      "#kindle-price", "#price", ".a-price .a-offscreen"]);
    const oldPrice = firstText(doc, ["#corePriceDisplay_desktop_feature_div .basisPrice .a-offscreen", "#corePrice_feature_div .a-text-price .a-offscreen",
      "#corePriceDisplay_mobile_feature_div .a-text-price .a-offscreen"]);
    const saving = firstText(doc, ["#corePriceDisplay_desktop_feature_div .savingsPercentage", "#corePriceDisplay_mobile_feature_div .savingsPercentage"]);

    // varianti
    const variantBlocks = [];
    for (const row of doc.querySelectorAll('#twister .a-section[id^="variation_"], [id^="inline-twister-row-"]')) {
      const label = clean(row.querySelector(".a-form-label, .inline-twister-dim-title, [id^='inline-twister-expanded-dimension-text']")?.textContent || "").replace(/:$/, "");
      const chips = h("div", { class: "chips" });
      const seen = new Set();
      for (const li of row.querySelectorAll("li")) {
        const va = (li.getAttribute("data-asin") || li.getAttribute("data-defaultasin") || li.getAttribute("data-csa-c-item-id") || "").replace(/^.*:/, "");
        if (!/^[A-Z0-9]{10}$/i.test(va) || seen.has(va)) continue;
        seen.add(va);
        const name = clean(li.getAttribute("title")?.replace(/^(Fai clic per selezionare|Click to select)\s*/i, "") || li.querySelector("img")?.getAttribute("alt") || li.querySelector(".swatch-title-text-display, .a-button-text")?.textContent || li.textContent);
        if (!name) continue;
        chips.append(h("a", { href: `/dp/${va}`, class: va === asin ? "on" : null, text: name }));
      }
      if (chips.childNodes.length > 1) variantBlocks.push(h("div", null, label ? h("div", { class: "meta", text: label }) : "", chips));
    }
    // Mobile: le varianti non hanno l'ASIN nell'HTML (le cambia uno script di
    // Amazon). Mostriamo la variante scelta e un link alla versione completa.
    if (!variantBlocks.length) {
      const current = [...doc.querySelectorAll('[id^="inline-twister-row-"]')].map((row) => {
        const dim = row.id.replace("inline-twister-row-", "");
        const name = clean(row.querySelector(".dimension-text span, .inline-twister-mini-right-padding")?.textContent).replace(/:$/, "");
        const val = clean(doc.getElementById("inline-twister-expanded-dimension-text-" + dim)?.textContent);
        return name && val ? `${name}: ${val}` : "";
      }).filter(Boolean);
      if (current.length) variantBlocks.push(h("div", { class: "meta", style: "margin:4px 0 12px" },
        h("span", { text: current.join(" · ") }), h("a", { href: fullUrl(), text: t("Altre varianti") })));
    }

    // punti elenco
    const bullets = [...doc.querySelectorAll("#feature-bullets li span.a-list-item, #productFactsDesktopExpander ul li span.a-list-item")]
      .map((e) => clean(e.textContent)).filter((t) => t && t.length > 3);
    const uniqBullets = [...new Set(bullets)].slice(0, 10);

    // dettagli tecnici
    const spec = new Map();
    for (const tr of doc.querySelectorAll("#productDetails_techSpec_section_1 tr, #productDetails_detailBullets_sections1 tr, #technicalSpecifications_section_1 tr, table.prodDetTable tr")) {
      const k = clean(tr.querySelector("th")?.textContent), v = clean(tr.querySelector("td")?.textContent);
      if (k && v && !/recensioni|classifica/i.test(k) && v.length < 300) spec.set(k, v);
    }
    for (const li of doc.querySelectorAll("#detailBullets_feature_div li")) {
      const parts = clean(li.textContent).split(/\s*:\s*/);
      if (parts.length >= 2) { const k = parts.shift(), v = parts.join(": "); if (k && v && !/recensioni|classifica/i.test(k) && v.length < 300) spec.set(k, v); }
    }
    const specTable = spec.size ? h("table", { class: "spec" }, ...[...spec].slice(0, 30).map(([k, v]) => h("tr", null, h("td", { text: k }), h("td", { text: v })))) : null;
    const description = textOf(doc, "#productDescription");

    // box d'acquisto
    const avail = clean(doc.querySelector("#availability span")?.textContent || doc.querySelector("#availability")?.childNodes[0]?.textContent).replace(/\s*\{.*$/, "");
    const deliveryLines = [...doc.querySelectorAll("#mir-layout-DELIVERY_BLOCK [data-csa-c-delivery-price], #mir-layout-DELIVERY_BLOCK > div")]
      .map((e) => clean(e.textContent)).filter(Boolean);
    const delivery = [...new Set(deliveryLines)].slice(0, 2);
    const features = [];
    const FEATURE_LABELS = [["fulfiller", t("Spedito da")], ["merchant", t("Venduto da")], ["return", t("Resi")], ["payment", t("Pagamento")]];
    for (const el of doc.querySelectorAll("#offer-display-features .offer-display-feature-text")) {
      const fname = el.closest("[offer-display-feature-name]")?.getAttribute("offer-display-feature-name") || "";
      const label = FEATURE_LABELS.find(([k]) => fname.includes(k))?.[1];
      let val = clean((el.querySelector(".offer-display-feature-text-message") || el).textContent);
      const w = val.split(" ");
      for (let k = 1; k <= w.length / 2; k++) if (w.slice(0, k).join(" ") === w.slice(k, 2 * k).join(" ")) { val = w.slice(0, k).join(" "); break; }
      if (label && val && val.length < 80 && !features.some((f) => f[0] === label)) features.push([label, val]);
    }

    const box = h("div", { class: "box" });
    if (price) box.append(h("div", null, h("span", { class: "price", text: price }), oldPrice ? h("span", { class: "old", text: oldPrice }) : "", saving ? h("span", { class: "tag", style: "margin-left:8px", text: saving }) : ""));
    for (const d of delivery) box.append(h("p", { class: "meta", text: d }));
    if (avail) box.append(h("p", { class: "avail", text: avail }));

    // La pagina contiene più copie di #addToCart: serve quella che contiene il
    // pulsante. Il pulsante ha un suo formaction (/cart/add-to-cart/…) diverso
    // dall'action del form (/gp/product/handle-buy-box/…): va usato quello.
    const atcBtn = doc.querySelector("#add-to-cart-button");
    const form = atcBtn?.closest("form");
    if (form && atcBtn) {
      const action = safeHref(atcBtn.getAttribute("formaction") || form.getAttribute("action"));
      if (action) {
        const f = h("form", { method: "post", action });
        for (const inp of form.querySelectorAll("input[type=hidden][name]")) f.append(h("input", { type: "hidden", name: inp.name, value: inp.value }));
        const qSel = form.querySelector("select[name=quantity]");
        const maxQ = Math.max(1, Math.min(30, qSel?.options.length || 10));
        const qty = h("select", { name: "quantity" }, ...Array.from({ length: maxQ }, (_, i) => h("option", { value: String(i + 1), text: `${t("Quantità")}: ${i + 1}` })));
        if (!form.querySelector("input[name=quantity]")) f.append(qty);
        f.append(h("button", { class: "cta", type: "submit", name: atcBtn.getAttribute("name") || "submit.add-to-cart", value: atcBtn.getAttribute("value") || "Aggiungi al carrello", text: t("Aggiungi al carrello") }));
        box.append(f);
      }
    } else {
      box.append(h("p", null, h("a", { href: `/gp/offer-listing/${asin}`, text: t("Vedi le offerte disponibili") })));
    }
    if (features.length) box.append(h("div", { class: "feat" }, ...features.map(([k, v]) => h("div", null, h("span", { text: k }), v))));

    const info = h("div", null,
      h("h1", { text: title }),
      byline ? h("div", { class: "meta" }, h("a", { href: safeHref(byline.getAttribute("href")) || "#", text: clean(byline.textContent) })) : "",
      rating ? h("div", { class: "meta", style: "margin:6px 0 14px" }, h("span", { text: starsLabel(rating) + " " + t("su 5") }), reviews ? h("a", { href: `/product-reviews/${asin}`, text: `${reviews}` }) : "") : "",
      ...variantBlocks,
      uniqBullets.length ? h("ul", { class: "bul" }, ...uniqBullets.map((b) => h("li", { text: b }))) : "");

    const below = h("div");
    if (partial) {
      below.append(h("p", { class: "meta", style: "padding:24px 0", text: t("Caricamento di dettagli e recensioni…") }));
      main.replaceChildren(toolbar(), h("div", { class: "prod" }, gallery, info, box), below);
      document.title = `${title} – Amazon`;
      return true;
    }
    if (description) below.append(h("h3", { text: t("Descrizione") }), h("p", { text: description }));
    if (specTable) below.append(h("h3", { text: t("Dettagli") }), specTable);

    // recensioni
    const revs = parseReviews(doc);
    const hist = histogram(doc, asin);
    if (revs.length || hist) {
      below.append(h("h3", { id: "recensioni", text: t("Recensioni") }));
      if (rating) below.append(h("div", { class: "meta" }, h("span", { text: starsLabel(rating) + " " + t("su 5") }), reviews ? h("span", { text: `${reviews} ${t("valutazioni")}` }) : ""));
      if (hist) below.append(hist);
      const strip = mediaStrip(mediaItems(doc, revs));
      if (strip) below.append(strip);
      below.append(h("div", { class: "revs" }, ...revs.slice(0, 8).map(reviewEl)));
      below.append(h("p", null, h("a", { href: `/product-reviews/${asin}`, text: t("Tutte le recensioni, con i filtri →") })));
    }
    timing.reviews = revs.length;

    main.replaceChildren(toolbar(), h("div", { class: "prod" }, gallery, info, box), below);
    document.title = `${title} – Amazon`;
    timing.images = uniq.length; timing.variants = variantBlocks.length; timing.addToCart = !!(form && atcBtn);
    return true;
  }

  // ---------- recensioni (condivise da pagina prodotto e pagina recensioni) ----------
  function richText(el) {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
    c.querySelectorAll("p, div, li").forEach((p) => p.append("\n"));
    return c.textContent.replace(/[‎‏]/g, "").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function parseReviews(doc) {
    const seen = new Set(), out = [];
    // desktop: [data-hook="review"] con id — mobile: [data-hook="reviewContainer"] senza id
    for (const r of doc.querySelectorAll('[data-hook="review"], [data-hook="reviewContainer"]')) {
      if (r.parentElement?.closest('[data-hook="review"], [data-hook="reviewContainer"]')) continue;
      const key = r.id || (textOf(r, ".a-profile-name") + "|" + textOf(r, '[data-hook="reviewTitle"], [data-hook="review-title"]') + "|" + textOf(r, '[data-hook="review-date"]'));
      if (!key || key === "||" || seen.has(key)) continue;
      seen.add(key);
      const starsTxt = textOf(r, '[data-hook="review-star-rating"] .a-icon-alt, [data-hook="cmps-review-star-rating"] .a-icon-alt');
      const stars = parseFloat(((starsTxt.match(/^([0-9]+(?:[.,][0-9])?)/) || [])[1] || "0").replace(",", "."));
      const title = textOf(r, '[data-hook="reviewTitle"], [data-hook="review-title"]').replace(/^[0-9](?:[.,][0-9])? (su 5 stelle|out of 5 stars)\s*/, "");
      const body = richText(r.querySelector('[data-hook="reviewRichContentContainer"]') || r.querySelector('[data-hook="review-body"]'));
      if (!body && !title) continue;
      const fs = r.querySelector('[data-hook="format-strip"], [data-hook="format-strip-linkless"]');
      const variant = fs ? [...fs.childNodes].map((n) => clean(n.textContent)).filter((t) => t && t !== "|").join(" · ") : "";
      const imgs = [...new Set([...r.querySelectorAll('img[data-hook="review-image-tile"], img[data-hook="single-review-image-thumbnail"]')].map((i) => safeImg(i.getAttribute("src"))).filter(Boolean))].slice(0, 6);
      out.push({
        stars, title, body, variant, imgs,
        author: textOf(r, ".a-profile-name"),
        date: textOf(r, '[data-hook="review-date"]').replace(/^(Recensito in Italia il|Reviewed in the United States on|Reviewed in the United Kingdom on) /, "").replace(/^(Recensito in|Reviewed in) /, ""),
        verified: !!r.querySelector('[data-hook="avp-badge"], [data-hook="avp-badge-linkless"]'),
        helpful: textOf(r, '[data-hook="helpful-vote-statement"]'),
      });
    }
    return out;
  }

  function reviewEl(rv) {
    const n = Math.max(0, Math.min(5, Math.round(rv.stars)));
    return h("div", { class: "rev" },
      h("div", { class: "rh" }, h("span", { class: "st", text: "★".repeat(n) + "☆".repeat(5 - n) }), h("strong", { text: rv.title })),
      h("div", { class: "meta" },
        h("span", { text: [rv.author, rv.date].filter(Boolean).join(" · ") }),
        rv.verified ? h("span", { class: "tag", text: t("Acquisto verificato") }) : "",
        rv.variant ? h("span", { text: rv.variant }) : ""),
      rv.body.length > 600
        ? h("p", { class: "rb clamp", title: t("Clic per leggere tutto"), text: rv.body, onclick: (e) => e.currentTarget.classList.toggle("clamp") })
        : h("p", { class: "rb", text: rv.body }),
      rv.imgs.length ? h("div", { class: "ri" }, ...rv.imgs.map((s, i, all) =>
        h("button", { type: "button", class: "rimg", title: t("Clic per ingrandire"),
          onclick: () => openViewer(all.map((x) => ({ type: "img", src: x.replace(/\._[^/]*_\.(jpe?g|png|webp)$/i, ".$1"), thumb: x, who: rv.author, title: rv.title })), i) },
          h("img", { src: s, alt: "", loading: "lazy" })))) : "",
      rv.helpful ? h("div", { class: "meta", text: rv.helpful }) : "");
  }

  // ---------- foto e video dei clienti ----------
  // I video stanno nel JSON di #video-items-metadata, con creatorType
  // Customer / Influencer / Seller: teniamo solo i primi due. Le foto sono quelle
  // allegate alle recensioni presenti nella pagina.
  function customerVideos(doc) {
    const el = doc.querySelector("[data-video-items]");
    if (!el) return [];
    let arr;
    try { arr = JSON.parse(el.getAttribute("data-video-items")); } catch { return []; }
    if (!Array.isArray(arr)) return [];
    const out = [], seen = new Set();
    for (const v of arr) {
      if (!/^(customer|influencer)$/i.test(v.creatorType || "")) continue;
      const src = v.videoURL || "";
      if (!/^https:\/\/m\.media-amazon\.com\//.test(src) || seen.has(src)) continue;
      seen.add(src);
      out.push({
        type: "video", src,
        thumb: safeImg(v.videoImageUrl || v.hiResVideoImageUrl),
        title: clean(v.title), who: clean(v.publicName || v.vendorName).replace(/^[⭐️\s]+/u, ""),
        dur: v.formattedDuration || "",
      });
    }
    return out;
  }

  function mediaItems(doc, revs) {
    const photos = [];
    const seen = new Set();
    for (const rv of revs) for (const s of rv.imgs) {
      const full = s.replace(/\._[^/]*_\.(jpe?g|png|webp)$/i, ".$1");
      if (seen.has(full)) continue;
      seen.add(full);
      photos.push({ type: "img", thumb: s, src: full, title: rv.title, who: rv.author });
    }
    return [...customerVideos(doc), ...photos];
  }

  function mediaStrip(items) {
    if (!items.length) return null;
    const nv = items.filter((i) => i.type === "video").length, np = items.length - nv;
    return h("div", null,
      h("h4", { text: t("Foto e video dei clienti") }),
      h("div", { class: "meta", text: [nv ? `${nv} video` : "", np ? `${np} ${t("foto")}` : ""].filter(Boolean).join(" · ") }),
      h("div", { class: "media" }, ...items.map((it, i) =>
        h("button", { class: "mt", type: "button", title: [it.who, it.title].filter(Boolean).join(" — "), onclick: () => openViewer(items, i) },
          it.thumb ? h("img", { src: it.thumb, alt: "", loading: "lazy" }) : h("span", { text: "▶" }),
          it.type === "video" ? h("span", { class: "play", text: "▶" + (it.dur ? " " + it.dur : "") }) : ""))));
  }

  function openViewer(items, start) {
    let idx = start;
    const stage = h("div", { class: "lbstage" });
    const cap = h("div", { class: "lbcap" });
    const ov = h("div", { class: "lb", onclick: (e) => { if (e.target === ov) close(); } },
      h("button", { class: "lbx", type: "button", text: "✕", title: t("Chiudi (Esc)"), onclick: () => close() }),
      items.length > 1 ? h("button", { class: "lbp", type: "button", text: "‹", onclick: () => show(idx - 1) }) : "",
      stage,
      items.length > 1 ? h("button", { class: "lbn", type: "button", text: "›", onclick: () => show(idx + 1) }) : "",
      cap);
    function show(n) {
      idx = (n + items.length) % items.length;
      const it = items[idx];
      stage.scrollTo?.(0, 0);
      stage.replaceChildren(it.type === "video"
        ? h("video", { src: it.src, controls: true, autoplay: true, playsinline: true, poster: it.thumb || null })
        : h("img", { src: it.src, alt: "", title: t("Clic per lo zoom"), onclick: (e) => { e.stopPropagation(); e.currentTarget.classList.toggle("zoom"); } }));
      cap.textContent = [`${idx + 1}/${items.length}`, it.who, it.title].filter(Boolean).join(" — ");
    }
    function key(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") show(idx + 1);
      else if (e.key === "ArrowLeft") show(idx - 1);
    }
    function close() { document.removeEventListener("keydown", key); ov.remove(); document.documentElement.style.overflow = ""; }
    // scorrimento col dito: sinistra/destra per cambiare foto (non quando c'è lo zoom)
    let sx = null, sy = null;
    ov.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    ov.addEventListener("touchend", (e) => {
      if (sx === null || stage.querySelector("img.zoom")) { sx = null; return; }
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    document.body.append(ov);
    show(idx);
  }

  const STAR_FILTER = { 5: "five_star", 4: "four_star", 3: "three_star", 2: "two_star", 1: "one_star" };
  function histogram(doc, asin) {
    const rows = [];
    for (const e of doc.querySelectorAll('[aria-label*="%"]')) {
      // "5 stelle rappresentano il 77%…" / "5 stars represent 77%…" / "77 percent of reviews have 5 stars"
      const lab = e.getAttribute("aria-label") || "";
      const st = lab.match(/([1-5])\s*(?:stell[ae]|stars?)\b/i), pc = lab.match(/([0-9]{1,3})\s*(?:%|percent)/i);
      if (st && pc && !/video|riprodurre|play/i.test(lab) && !rows.some((r) => r[0] === st[1])) rows.push([st[1], +pc[1]]);
    }
    if (!rows.length) return null;
    rows.sort((a, b) => b[0] - a[0]);
    return h("div", { class: "hist" }, ...rows.map(([s, p]) =>
      h("a", { href: `/product-reviews/${asin}?filterByStar=${STAR_FILTER[s]}` },
        h("span", { text: s + " ★" }), h("span", { class: "barbg" }, h("span", { class: "hbar", style: `width:${p}%` })), h("span", { text: p + "%" }))));
  }

  // ---------- pagina recensioni ----------
  function renderReviewsPage(doc) {
    const asin = reviewsMatch[1].toUpperCase();
    const revs = parseReviews(doc);
    const ptitle = textOf(doc, '[data-hook="product-link"]');
    if (!revs.length && !ptitle) return false;
    const pimg = safeImg(doc.querySelector('[data-hook="cr-product-image"] img')?.getAttribute("src"));
    const count = textOf(doc, '[data-hook="cr-filter-info-review-rating-count"]');
    const overall = textOf(doc, '[data-hook="rating-out-of-text"]');

    const cur = Object.fromEntries(url.searchParams);
    delete cur[FULL_PARAM]; delete cur.pageNumber;
    const chip = (params, label, active) => {
      const p = { ...cur, ...params };
      const u = new URL(`/product-reviews/${asin}`, ORIGIN);
      for (const [k, v] of Object.entries(p)) if (v) u.searchParams.set(k, v);
      return h("a", { href: u.pathname + u.search, class: active ? "on" : null, text: label });
    };
    const sort = cur.sortBy || "helpful", star = cur.filterByStar || "all_stars", avp = cur.reviewerType === "avp_only_reviews";
    const filters = h("div", { class: "filters" },
      h("div", { class: "chips" },
        chip({ sortBy: "helpful" }, t("Più utili"), sort === "helpful"),
        chip({ sortBy: "recent" }, t("Più recenti"), sort === "recent"),
        chip({ reviewerType: avp ? "all_reviews" : "avp_only_reviews" }, t("Solo acquisti verificati"), avp)),
      h("div", { class: "chips" },
        chip({ filterByStar: "all_stars" }, t("Tutte"), star === "all_stars"),
        ...[5, 4, 3, 2, 1].map((s) => chip({ filterByStar: STAR_FILTER[s] }, s + " ★", star === STAR_FILTER[s])),
        chip({ filterByStar: "positive" }, t("Positive"), star === "positive"),
        chip({ filterByStar: "critical" }, t("Critiche"), star === "critical")));

    main.replaceChildren(
      toolbar(),
      h("div", { class: "rvprod" },
        pimg ? h("a", { href: `/dp/${asin}` }, h("img", { src: pimg, alt: "" })) : "",
        h("div", null,
          h("a", { href: `/dp/${asin}`, style: "color:var(--fg);font-weight:600", text: ptitle || t("Torna al prodotto") }),
          h("div", { class: "meta", text: [overall, count].filter(Boolean).join(" · ") }))),
      histogram(doc, asin) || "",
      mediaStrip(mediaItems(doc, revs)) || "",
      filters,
      revs.length ? h("div", { class: "revs" }, ...revs.map(reviewEl)) : h("p", { class: "meta", text: t("Nessuna recensione con questi filtri.") }),
      h("p", { class: "meta" }, t("Amazon mostra 10 recensioni per volta. Per leggerne altre apri la "), h("a", { href: fullUrl(), text: t("versione completa") }), "."));
    document.title = `${t("Recensioni")}: ${ptitle || asin} – Amazon`;
    timing.reviews = revs.length;
    return true;
  }

  // ---------- offerte ----------
  function renderDeals(doc) {
    const list = extractProducts(doc).slice(0, 80);
    timing.deals = list.length;
    if (list.length < 6) {
      try { localStorage.setItem(DEALS_FULL, String(Date.now())); } catch {}
      return "full";
    }
    const title = clean(doc.querySelector("h1")?.textContent) || t("Offerte");
    main.replaceChildren(toolbar(), h("h3", { text: title }), h("div", { class: "grid" }, ...list.map(productCard)));
    document.title = `${title} – Amazon`;
    return true;
  }

  // ---------- home ----------
  // Prodotti (ASIN, immagine, titolo, prezzo) dentro un pezzo di HTML di Amazon.
  function extractProducts(root, exclude) {
    const items = new Map();
    for (const a of root.querySelectorAll('a[href*="/dp/"]')) {
      const m = (a.getAttribute("href") || "").match(/\/dp\/([A-Z0-9]{10})/i);
      if (!m) continue;
      const k = m[1].toUpperCase();
      if (exclude?.has(k)) continue;
      const it = items.get(k) || { asin: k };
      const im = a.querySelector("img");
      if (im && !it.img) { it.img = safeImg(im.getAttribute("src")); if (!it.title) it.title = clean(im.getAttribute("alt")); }
      const t = clean(a.getAttribute("aria-label") || a.textContent);
      if (t) {
        if (/[€$£]/.test(t) && t.length < 20) it.price = it.price || t;
        else if (!/^[0-9.,\s()]+$/.test(t) && (!it.title || it.title.length < t.length) && t.length < 250) it.title = t;
      }
      if (!it.price) {
        const box = a.closest("li, [data-asin], .a-carousel-card, .p13n-sc-uncoverable-faceout");
        const p = box ? textOf(box, ".a-price:not(.a-text-price) .a-offscreen, .p13n-sc-price, ._cDEzb_p13n-sc-price_3mJ9Z") : "";
        if (p) it.price = p;
      }
      items.set(k, it);
    }
    return [...items.values()].filter((i) => i.title && i.img);
  }

  const productCard = (it) => h("a", { class: "pc", href: `/dp/${it.asin}`, title: it.title },
    h("div", { class: "gi" }, h("img", { src: it.img, alt: "", loading: "lazy" })),
    h("div", { class: "gt", text: it.title }),
    it.price ? h("div", { class: "price", text: it.price }) : "");

  function headingOf(el) {
    const hd = el.querySelector("h2") || el.querySelector("h3");
    if (!hd) return "";
    const parts = [];
    const w = hd.ownerDocument.createTreeWalker(hd, 4 /* NodeFilter.SHOW_TEXT */);
    while (w.nextNode()) { const t = clean(w.currentNode.textContent); if (t && !parts.includes(t)) parts.push(t); }
    return parts.join(" – ").slice(0, 90);
  }

  async function getDoc(path, json) {
    const r = await fetch(path, { credentials: "include", headers: { Accept: json ? "application/json" : "text/html" } });
    if (!r.ok) throw new Error(r.status);
    const text = json ? ((await r.json()).html || "") : await r.text();
    return new DOMParser().parseFromString(text, "text/html");
  }

  function renderHome(doc) {
    const recent = extractProducts(doc).slice(0, 24);
    const shown = new Set(recent.map((i) => i.asin));

    const heroInput = h("input", { name: "k", type: "search", placeholder: t("Cerca su Amazon"), autocomplete: "off", autofocus: true });
    const shortcuts = [
      [t("Ordini"), "/gp/css/order-history"], [t("Acquista di nuovo"), "/gp/buyagain"], [t("Liste dei desideri"), "/hz/wishlist/ls"],
      [t("Offerte"), "/deals"], [t("Bestseller"), "/gp/bestsellers"], [t("Cronologia"), "/gp/history"], [t("Account"), "/gp/css/homepage.html"],
    ];
    const more = h("div");
    main.replaceChildren(
      toolbar(),
      h("div", { class: "hero" }, h("form", { action: "/s", method: "get", role: "search" }, heroInput, h("button", { type: "submit", text: t("Cerca") }))),
      h("div", { class: "short" }, ...shortcuts.map(([label, u]) => h("a", { href: u, text: label }))),
      recent.length ? h("h3", { text: t("Visti di recente") }) : "",
      recent.length ? h("div", { class: "row" }, ...recent.map(productCard)) : "",
      more);
    attachSuggest(heroInput);
    document.title = "Amazon";
    const hdrForm = document.querySelector("header form");
    if (hdrForm) hdrForm.style.visibility = "hidden";
    setTimeout(() => heroInput.focus(), 0);
    timing.recent = recent.length;

    // Dopo il primo disegno: prodotti delle schede della home vera e consigli
    // basati sulla cronologia. Non rallentano la pagina: arrivano quando arrivano.
    const homeSlot = h("div"), rhfSlot = h("div");
    more.append(homeSlot, rhfSlot);
    const section = (title, list) => [h("h3", { text: title }), h("div", { class: "row" }, ...list.map(productCard))];

    getDoc("/").then((home) => {
      const seenCards = new Set();
      const singles = [];
      let n = 0;
      for (const card of home.querySelectorAll("[data-card-metrics-id]")) {
        const id = card.getAttribute("data-card-metrics-id").replace(/_[0-9]+$/, "") + "|" + headingOf(card);
        if (seenCards.has(id) || card.parentElement?.closest("[data-card-metrics-id]")) continue;
        seenCards.add(id);
        const list = extractProducts(card, shown).slice(0, 12);
        if (!list.length) continue;
        list.forEach((i) => shown.add(i.asin));
        // schede con un solo prodotto: raccolte in un'unica sezione alla fine
        if (list.length === 1) { singles.push(list[0]); continue; }
        if (n < 8) { homeSlot.append(...section(headingOf(card) || t("Dalla home di Amazon"), list)); n++; }
      }
      if (singles.length) homeSlot.append(...section("Dalla home di Amazon", singles.slice(0, 15)));
      timing.homeCards = n; timing.homeSingles = singles.length;
    }).catch((e) => { timing.homeError = String(e); });

    getDoc("/hz/rhf?currentPageType=Gateway&currentSubPageType=desktop&cardJSPresent=true", true).then((rhf) => {
      for (const block of rhf.querySelectorAll(".a-carousel-container, [data-a-carousel-options], .celwidget")) {
        const list = extractProducts(block, shown).slice(0, 15);
        if (list.length < 2) continue;
        list.forEach((i) => shown.add(i.asin));
        rhfSlot.append(...section(headingOf(block) || t("Consigliati per te"), list));
      }
      timing.rhf = rhfSlot.childElementCount / 2;
    }).catch((e) => { timing.rhfError = String(e); });
    return true;
  }
})();
