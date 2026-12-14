// Ürün sayfasından fiyat bilgisini okur. Kullanıcının kendi açtığı sayfada çalışır;
// hiçbir isteği otomatik tekrarlamaz, başka sayfa açmaz.
// Hem tarayıcıda (window.IDExtract) hem testlerde (module.exports) kullanılır.
(function (root) {
  function parsePrice(text) {
    if (text === null || text === undefined) return null;
    if (typeof text === "number") return text > 0 ? Math.round(text * 100) / 100 : null;
    var s = String(text).replace(/\s| |TL|TRY|₺/gi, "").replace(/[^\d.,]/g, "");
    if (!s) return null;
    var c = s.lastIndexOf(","), d = s.lastIndexOf(".");
    if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (c > -1) s = s.replace(/,/g, ".");
    else if (d > -1) {
      var parts = s.split(".");
      if (parts.length > 2 || parts[parts.length - 1].length === 3) s = s.replace(/\./g, "");
    }
    var n = parseFloat(s);
    return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  }

  function text(doc, sel) {
    var el = doc.querySelector(sel);
    return el ? el.textContent.replace(/\s+/g, " ").trim() : null;
  }

  function jsonLdProduct(doc) {
    var nodes = [];
    doc.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) {
      try {
        var data = JSON.parse(s.textContent);
        (Array.isArray(data) ? data : [data]).forEach(function (x) {
          nodes.push(x);
          (x && x["@graph"] ? x["@graph"] : []).forEach(function (g) { nodes.push(g); });
        });
      } catch (err) { void err; /* bozuk blok: yok say */ }
    });
    var p = nodes.find(function (x) { return x && String(x["@type"]).indexOf("Product") > -1; });
    if (!p) return null;
    var offer = Array.isArray(p.offers) ? p.offers[0] : p.offers || {};
    var img = Array.isArray(p.image) ? p.image[0] : p.image;
    if (img && typeof img === "object") img = img.url || (Array.isArray(img.contentUrl) ? img.contentUrl[0] : img.contentUrl);
    return {
      name: p.name,
      brand: p.brand && (p.brand.name || p.brand),
      image: typeof img === "string" ? img : null,
      price: parsePrice(offer.price != null ? offer.price : offer.lowPrice),
      inStock: offer.availability ? /InStock|LimitedAvailability/i.test(offer.availability) : true,
    };
  }

  function storeOf(host) {
    host = host.replace(/^www\.|^m\./, "");
    if (host === "trendyol.com") return "trendyol";
    if (host === "amazon.com.tr") return "amazon";
    if (host === "hepsiburada.com") return "hepsiburada";
    if (host === "n11.com") return "n11";
    return null;
  }

  function isProductPage(store, path) {
    if (store === "trendyol") return /-p-\d+\/?$/.test(path);
    if (store === "amazon") return /\/(dp|gp\/product)\/[A-Z0-9]{10}/i.test(path);
    if (store === "hepsiburada") return /-pm?-[A-Za-z0-9-]+\/?$/.test(path) && path.indexOf("/ara") !== 0;
    if (store === "n11") return /^\/urun\/.+-\d+\/?$/.test(path);
    return false;
  }

  /** Sayfadaki ürün bilgisini döndürür; ürün sayfası değilse ya da fiyat bulunamazsa null. */
  function extract(doc, loc) {
    var store = storeOf(loc.hostname);
    if (!store || !isProductPage(store, loc.pathname)) return null;
    var ld = jsonLdProduct(doc) || {};
    var price = null, listPrice = null, title = ld.name || null, inStock = ld.inStock !== false;

    if (store === "amazon") {
      price =
        parsePrice(text(doc, "#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen")) ||
        parsePrice(text(doc, "#corePrice_feature_div .a-price .a-offscreen")) ||
        parsePrice(text(doc, ".priceToPay .a-offscreen")) ||
        ld.price;
      listPrice =
        parsePrice(text(doc, ".basisPrice .a-price.a-text-price .a-offscreen")) ||
        parsePrice(text(doc, 'span.a-price.a-text-price[data-a-strike="true"] .a-offscreen'));
      title = text(doc, "#productTitle") || title;
      var av = (text(doc, "#availability") || "").toLowerCase();
      if (av) inStock = !/stokta yok|şu anda mevcut değil|currently unavailable/.test(av);
    } else if (store === "hepsiburada") {
      price = ld.price || parsePrice(text(doc, '[data-test-id="price-current-price"]'));
      listPrice = parsePrice(text(doc, '[data-test-id="prev-price"]'));
      title = title || text(doc, "h1");
    } else if (store === "n11") {
      price = ld.price || parsePrice(text(doc, ".newPrice ins")) || parsePrice(text(doc, ".newPrice"));
      listPrice = parsePrice(text(doc, ".oldPrice"));
      title = title || text(doc, "h1");
    } else {
      // Trendyol fiyatları sunucu tarafından toplanır; eklenti yalnızca kararı gösterir.
      return { store: store, url: loc.href, serverCollected: true };
    }

    if (!price || !title) {
      // Tükenen üründe mağaza fiyatı kaldırabiliyor: o zaman yalnızca "stokta yok" bilgisini gönder
      var soldOut = ld.inStock === false || /stokta yok|tükendi|satışta değil|şu anda mevcut değil/i.test(text(doc, "main") || text(doc, "body") || "");
      if (title && soldOut) return { store: store, url: loc.href, title: title, price: null, listPrice: null, inStock: false };
      return { store: store, url: loc.href, price: null };
    }
    if (!listPrice || listPrice <= price || listPrice > price * 10) listPrice = null;
    return {
      store: store,
      url: loc.href,
      title: title,
      brand: typeof ld.brand === "string" ? ld.brand : null,
      image: ld.image && /^https:\/\//.test(ld.image) ? ld.image : null,
      price: price,
      listPrice: listPrice,
      inStock: inStock,
    };
  }

  var api = { extract: extract, parsePrice: parsePrice, storeOf: storeOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IDExtract = api;
})(typeof window !== "undefined" ? window : globalThis);
