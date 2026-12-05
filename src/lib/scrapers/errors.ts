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
