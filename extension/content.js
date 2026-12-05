// Ürün sayfasının sağ alt köşesine indirim kararını gösteren küçük bir rozet ekler.
(function () {
  const API = window.INDIRIM_DEDEKTIFI_API;
  const isProduct = /-p-\d+/.test(location.pathname) || /\/(dp|gp\/product)\/[A-Z0-9]{10}/i.test(location.pathname);
  if (!API || !isProduct) return;

  const COLORS = {
    fake: ["#B42318", "#FDECEA"],
    inflated: ["#A35F00", "#FFF4E0"],
    genuine: ["#1E6B43", "#E7F4EC"],
    insufficient_data: ["#5B6478", "#ECEFF4"],
    no_claim: ["#5B6478", "#ECEFF4"],
  };
  const pct = (x) => "%" + Math.round(Math.max(0, x || 0) * 100);

  function render(html, href, colors) {
    const box = document.createElement("a");
    box.href = href;
    box.target = "_blank";
    box.rel = "noopener";
    box.innerHTML = html;
    Object.assign(box.style, {
      position: "fixed",
      right: "18px",
      bottom: "18px",
      zIndex: 2147483647,
      maxWidth: "300px",
      padding: "12px 14px",
      borderRadius: "12px",
      font: "14px/1.4 system-ui, -apple-system, Segoe UI, sans-serif",
      textDecoration: "none",
      color: colors[0],
      background: colors[1],
      border: "2px solid " + colors[0],
      boxShadow: "0 6px 20px rgba(20,33,61,.18)",
    });
    document.body.appendChild(box);
  }

  fetch(API + "/api/check?url=" + encodeURIComponent(location.href))
    .then((r) => r.json())
    .then((d) => {
      if (!d.supported) return;
      if (!d.known) {
        render(
          "<strong>İndirim Dedektifi</strong><br>Bu ürünün fiyat geçmişi henüz yok. Takibe almak için tıklayın.",
          d.trackUrl,
          ["#14213D", "#FFC93C"],
        );
        return;
      }
      const c = COLORS[d.verdict] || COLORS.no_claim;
      const body =
        d.claimedPct != null && (d.verdict === "fake" || d.verdict === "inflated" || d.verdict === "genuine")
          ? "İddia " + pct(d.claimedPct) + " · <strong>Gerçek " + pct(d.realPct) + "</strong>"
          : d.summary;
      render("<strong>" + d.label + "</strong><br>" + body, d.detailUrl, c);
    })
    .catch(() => {});
})();
