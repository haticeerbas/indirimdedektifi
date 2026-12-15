// Ürün sayfasının sağ alt köşesine indirim kararını gösteren rozet ekler.
// Amazon, Hepsiburada ve n11'de, kullanıcının gördüğü fiyatı İndirim Dedektifi'ne bildirir
// (bu mağazalar sunucu isteklerini engellediği için fiyat geçmişi böyle oluşur).
(function () {
  var API = window.INDIRIM_DEDEKTIFI_API;
  if (!API || !window.IDExtract) return;

  var COLORS = {
    fake: ["#B42318", "#FDECEA"],
    inflated: ["#A35F00", "#FFF4E0"],
    genuine: ["#1E6B43", "#E7F4EC"],
    insufficient_data: ["#14213D", "#FFF3D1"],
    no_claim: ["#14213D", "#ECEFF4"],
  };
  var pct = function (x) { return "%" + Math.round(Math.max(0, x || 0) * 100); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  function render(title, body, href, colors) {
    var old = document.getElementById("indirim-dedektifi-rozet");
    if (old) old.remove();
    var box = document.createElement("a");
    box.id = "indirim-dedektifi-rozet";
    box.href = href;
    box.target = "_blank";
    box.rel = "noopener";
    box.innerHTML = "<strong>" + esc(title) + "</strong><br>" + body;
    Object.assign(box.style, {
      position: "fixed", right: "18px", bottom: "18px", zIndex: 2147483647, maxWidth: "320px",
      padding: "12px 14px", borderRadius: "12px", font: "14px/1.4 system-ui, -apple-system, Segoe UI, sans-serif",
      textDecoration: "none", color: colors[0], background: colors[1], border: "2px solid " + colors[0],
      boxShadow: "0 6px 20px rgba(20,33,61,.18)",
    });
    document.body.appendChild(box);
  }

  function showVerdict(d, extra) {
    var c = COLORS[d.verdict] || COLORS.no_claim;
    var decided = d.verdict === "fake" || d.verdict === "inflated" || d.verdict === "genuine";
    var body = decided && d.claimedPct != null
      ? "İddia " + pct(d.claimedPct) + " · <strong>Gerçek " + pct(d.realPct) + "</strong>"
      : esc(d.summary || "");
    if (extra) body += "<br><small>" + esc(extra) + "</small>";
    render("İndirim Dedektifi · " + d.label, body, d.detailUrl, c);
  }

  function run() {
    var info = window.IDExtract.extract(document, location);
    if (!info) return;

    if (info.serverCollected) {
      fetch(API + "/api/check?url=" + encodeURIComponent(location.href))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.supported) return;
          if (!d.known) return render("İndirim Dedektifi", "Bu ürünün fiyat geçmişi henüz yok. Takibe almak için tıklayın.", d.trackUrl, ["#14213D", "#FFC93C"]);
          showVerdict(d);
        })
        .catch(function () {});
      return;
    }

    if (!info.price && info.inStock !== false) return; // fiyat da stok bilgisi de yok: sessiz kal
    fetch(API + "/api/observe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(info),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) return;
        var extra = res.d.saved ? "Fiyatı kaydettik, katkınız için teşekkürler." : null;
        showVerdict(res.d, extra);
      })
      .catch(function () {});
  }

  // Sayfa içeriği geç yüklenebilir: kısa bir bekleme sonra bir kez çalış
  setTimeout(run, 1500);
})();
