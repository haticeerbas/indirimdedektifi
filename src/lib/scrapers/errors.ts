/** Sayfa indi ama içinden ürün bilgisi çıkarılamadı (site yapısı değişmiş olabilir). */
export class ParseError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "ParseError";
  }
}

/** Site isteği bot korumasıyla (CAPTCHA, 403, 429 vb.) reddetti. */
export class BlockedError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "BlockedError";
  }
}

/** Bu mağaza sunucu isteklerini engelliyor; fiyatlar yalnızca tarayıcı eklentisiyle toplanır. */
export class ExtensionOnlyError extends Error {
  constructor(storeLabel: string) {
    super(
      `${storeLabel}, sunucumuzdan gelen otomatik istekleri kabul etmiyor. Bu mağazanın ürünlerini eklemek için ürün sayfasını İndirim Dedektifi eklentisi yüklü tarayıcınızda açın; fiyat eklenti üzerinden kaydedilir.`,
    );
    this.name = "ExtensionOnlyError";
  }
}

/** Ürün sayfası artık yok (HTTP 404/410 ya da ürün dışı bir sayfaya yönlendirme): ürün kaldırılmış olabilir. */
export class NotFoundError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "NotFoundError";
  }
}
