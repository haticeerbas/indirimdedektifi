import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Tarayıcı eklentisi" };

export default function ExtensionPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pt-12">
      <h1 className="text-4xl sm:text-5xl font-extrabold">Tarayıcı eklentisi</h1>
      <p className="text-lg text-ink-2 mt-4 max-w-[62ch]">
        Bir ürün sayfasını açtığınızda sağ alt köşede indirimin gerçek olup olmadığını gösterir. Amazon, Hepsiburada ve n11’de ayrıca
        gördüğünüz fiyatı İndirim Dedektifi’ne bildirir: bu mağazalar sunucumuzdan gelen istekleri engellediği için fiyat geçmişi
        kullanıcıların ziyaretleriyle oluşur.
      </p>

      <a
        href="/indirim-dedektifi-eklenti.zip"
        download
        className="inline-flex mt-8 h-12 items-center rounded-xl bg-ink text-white px-6 font-semibold hover:bg-ink-2"
      >
        Eklentiyi indir (.zip)
      </a>
      <p className="text-sm text-muted mt-2">Chrome, Edge, Brave ve Opera’da çalışır.</p>

      <h2 className="text-2xl font-bold mt-14 mb-5">Kurulum</h2>
      <ol className="space-y-5">
        {[
          ["Zip dosyasını açın", "İndirdiğiniz dosyaya sağ tıklayıp “Tümünü ayıkla” deyin. İçinden indirim-dedektifi-eklenti klasörü çıkar."],
          ["Eklentiler sayfasını açın", "Adres çubuğuna chrome://extensions yazın (Edge’de edge://extensions, Brave’de brave://extensions, Opera’da opera://extensions)."],
          ["Geliştirici modunu açın", "Sağ üstteki (Edge’de soldaki) Geliştirici modu anahtarını açın."],
          ["Klasörü yükleyin", "“Paketlenmemiş öğe yükle” düğmesine basıp indirim-dedektifi-eklenti klasörünü seçin."],
          ["Bir ürün sayfası açın", "Trendyol, Amazon.com.tr, Hepsiburada ya da n11’de bir ürün açın; rozet birkaç saniye içinde sağ altta belirir."],
        ].map(([t, d], i) => (
          <li key={t} className="grid grid-cols-[auto_1fr] gap-4">
            <span className="font-display text-3xl font-extrabold text-tag-deep num leading-none">{i + 1}</span>
            <div>
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="text-ink-2 mt-1">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="text-2xl font-bold mt-14 mb-4">Eklenti neyi gönderir, neyi göndermez?</h2>
      <ul className="list-disc pl-5 space-y-2 text-ink-2 max-w-[68ch]">
        <li>Yalnızca açtığınız ürün sayfasındaki ürün adını, fiyatı, üstü çizili fiyatı ve stok durumunu gönderir.</li>
        <li>Hesap bilgileriniz, sepetiniz, çerezleriniz ya da gezinti geçmişiniz gönderilmez.</li>
        <li>Arka planda sayfa açmaz, otomatik istek yapmaz; yalnızca sizin ziyaret ettiğiniz sayfada bir kez çalışır.</li>
        <li>Gönderilen fiyatlar kaydedilmeden önce doğrulanır: aşırı sapan değerler reddedilir.</li>
      </ul>

      <p className="mt-12 text-sm text-muted">
        Kaynak kodu:{" "}
        <a href="https://github.com/haticeerbas/indirimdedektifi/tree/main/extension" className="text-link hover:underline">
          GitHub’da extension klasörü
        </a>
        . Nasıl karar verdiğimizi{" "}
        <Link href="/metodoloji" className="text-link hover:underline">
          yöntem sayfasında
        </Link>{" "}
        anlatıyoruz.
      </p>
    </div>
  );
}
