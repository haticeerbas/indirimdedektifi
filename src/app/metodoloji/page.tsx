import type { Metadata } from "next";
import { FAKE_TOLERANCE, INFLATION_GAP, LEGAL_WINDOW_DAYS, MIN_COVERAGE_DAYS } from "@/lib/detector";

export const metadata: Metadata = { title: "Nasıl çalışır" };

export default function MethodPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-12 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-14 [&_h2]:mb-4 [&_p]:text-ink-2 [&_p]:mt-4 [&_li]:text-ink-2">
      <h1 className="text-4xl sm:text-5xl font-extrabold">Nasıl çalışır</h1>
      <p className="text-lg">
        İndirim Dedektifi bir ürünün fiyatını düzenli olarak kaydeder ve mağaza indirim ilan ettiğinde bu iddiayı yasal kurala göre
        kontrol eder. Aşağıda kuralı, algoritmayı ve bilinen sınırlarımızı anlatıyoruz.
      </p>

      <h2>Yasal kural</h2>
      <p>
        Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği&apos;nin 14/3 maddesine göre, indirimli satışta &quot;indirimden önceki
        fiyat&quot;, indirimin başlangıç tarihinden önceki son {LEGAL_WINDOW_DAYS} gün içinde uygulanan en düşük fiyattır. Yani bir ürünün
        fiyatını önce artırıp sonra &quot;indirim&quot; diye eski fiyatına döndürmek, indirim sayılmaz. Bu süre 2022&apos;den beri 30 gündü;
        1 Temmuz 2026 tarihli Resmî Gazete&apos;de yayımlanan ve 1 Ağustos 2026&apos;da yürürlüğe giren değişiklikle 10 güne indi. Biz
        güncel kuralı uyguluyoruz.
      </p>

      <h2>Sahte indirim algoritması</h2>
      <ol className="list-decimal pl-5 space-y-3 mt-4">
        <li>
          <strong className="text-ink">İndirimin başlangıcını buluruz.</strong> Aynı üstü çizili fiyatın kesintisiz göründüğü ilk kayıt,
          indirimin başladığı andır.
        </li>
        <li>
          <strong className="text-ink">Yasal pencereyi çıkarırız.</strong> Başlangıçtan önceki {LEGAL_WINDOW_DAYS} günün kayıtlarını alırız.
          Pencere başlamadan önceki son fiyat da pencerenin ilk gününde geçerli olduğu için hesaba katılır.
        </li>
        <li>
          <strong className="text-ink">Referans fiyatı hesaplarız.</strong> Penceredeki en düşük fiyat, yasal referanstır. Gerçek indirim =
          (referans − güncel fiyat) ÷ referans.
        </li>
        <li>
          <strong className="text-ink">Karar veririz.</strong> Kurallar bu sırayla denenir ve ilk uyan kural kararı verir:
          <ol className="list-[lower-alpha] pl-5 mt-2 space-y-1">
            <li>
              İndirimden önce {MIN_COVERAGE_DAYS} günden az kaydımız varsa <em>karar vermeyiz</em>.
            </li>
            <li>
              Gerçek indirim %{FAKE_TOLERANCE * 100} veya altındaysa <em>sahte</em>.
            </li>
            <li>
              Aşağıdaki iki koşuldan <strong>herhangi biri</strong> sağlanıyorsa <em>şişirilmiş</em>: gerçek indirim, iddianın en az{" "}
              {INFLATION_GAP * 100} puan altında (ör. iddia %50, gerçek %38) ya da iddianın yarısından az (ör. iddia %15, gerçek %6).
              İkinci koşul, küçük indirimlerde 10 puanlık fark hiç oluşmadığı için vardır.
            </li>
            <li>
              Hiçbiri değilse <em>gerçek</em>.
            </li>
          </ol>
        </li>
        <li>
          <strong className="text-ink">Ek kanıt toplarız.</strong> İndirimden kısa süre önce en az %15&apos;lik bir zam yapıldıysa (&quot;önce
          bindirim sonra indirim&quot;) ve üstü çizili fiyat pencerede hiç uygulanmadıysa bunu ayrıca gösteririz.
        </li>
      </ol>
      <p>Algoritma deterministiktir ve birim testleriyle doğrulanır; aynı fiyat geçmişi her zaman aynı kararı verir.</p>

      <h2>&quot;Şimdi al mı, bekle mi?&quot; modeli</h2>
      <p>
        Açıklanabilir, puan tabanlı bir istatistik modeli kullanıyoruz. Fiyatın kayıtlı geçmişteki yüzdelik konumu, son iki haftanın eğilimi
        (doğrusal regresyon eğimi), yaklaşan büyük kampanya dönemleri (11.11, Efsane Cuma, yılbaşı, Prime Day…) ve indirimin yanıltıcı olup
        olmadığı artı veya eksi puan üretir. Her öneri gerekçeleriyle ve bir güven puanıyla birlikte gösterilir; veri azsa model nötr kalır.
      </p>

      <h3 className="text-lg font-bold mt-8">Puanlar</h3>
      <div className="overflow-x-auto mt-3">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-2 pr-4 font-semibold">Durum</th>
              <th className="py-2 font-semibold text-right">Puan</th>
            </tr>
          </thead>
          <tbody className="text-ink-2 [&_td]:py-2 [&_tr]:border-b [&_tr]:border-line">
            <tr><td className="pr-4">Fiyat, son 90 günün en ucuz %15&apos;lik bölgesinde</td><td className="text-right font-semibold text-genuine">+2</td></tr>
            <tr><td className="pr-4">Fiyat, geçmişin ortanca (medyan) değerinin altında</td><td className="text-right font-semibold text-genuine">+1</td></tr>
            <tr><td className="pr-4">Fiyat, geçmişin pahalı tarafında (aralığın üst %40&apos;ı)</td><td className="text-right font-semibold text-fake">−2</td></tr>
            <tr><td className="pr-4">Fiyat haftada %1&apos;den fazla yükseliyor (daha da artmadan almak mantıklı)</td><td className="text-right font-semibold text-genuine">+1</td></tr>
            <tr><td className="pr-4">Fiyat haftada %1&apos;den fazla düşüyor (biraz daha beklemek mantıklı)</td><td className="text-right font-semibold text-fake">−1</td></tr>
            <tr><td className="pr-4">21 gün içinde büyük bir kampanya dönemi var</td><td className="text-right font-semibold text-fake">−1</td></tr>
            <tr><td className="pr-4">Gösterilen indirim yanıltıcı (şişirilmiş ya da sahte)</td><td className="text-right font-semibold text-fake">−1</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Toplam puan <strong className="text-ink">+2 ve üstüyse</strong> &quot;Şimdi almak mantıklı&quot;, <strong className="text-ink">−2 ve altıysa</strong>{" "}
        &quot;Beklemek daha iyi&quot;, arada kalırsa &quot;Net bir sinyal yok&quot; denir. Fiyat zaten en ucuz bölgedeyse düşüş eğilimi ve
        yaklaşan kampanya puan düşürmez.
      </p>

      <h3 className="text-lg font-bold mt-8">Güven puanı</h3>
      <p>
        Güven, iki şeyin çarpımıdır: <strong className="text-ink">sinyalin gücü</strong> (|puan| ÷ 4 + 0,2; en fazla 1) ve{" "}
        <strong className="text-ink">verinin süresi</strong> (kayıtlı gün ÷ 30; 30 günde tam değer). 5&apos;ten az kayıt ya da 7 günden kısa
        geçmiş varsa öneri verilmez ve güven 15/100&apos;de kalır. Bu bir olasılık değildir; kaç kuralın aynı yönü gösterdiğini ve ne kadar
        veriye dayandığını özetler.
      </p>
      <p>
        <strong className="text-ink">Örnek:</strong> Fiyat pahalı tarafta (−2), yükseliyor (+1) ve kampanyaya 17 gün var (−1). Toplam −2, yani
        &quot;Beklemek daha iyi&quot;. Sinyal gücü 2 ÷ 4 + 0,2 = 0,70; 9 günlük veri için 9 ÷ 30 = 0,30. Güven: 0,70 × 0,30 ≈{" "}
        <strong className="text-ink">21/100</strong>. Aynı durum 30 günlük veride 70/100 olur.
      </p>

      <h2>Yapay zekânın rolü</h2>
      <p>
        Kararı yapay zekâ vermez. Google Gemini; sayısal analizi sade bir dille açıklamak, şikâyet dilekçesi taslağı yazmak ve farklı
        mağazalardaki ürün adlarının aynı ürüne ait olup olmadığını doğrulamak için kullanılır. Böylece olası bir yapay zekâ hatası bir fiyat
        kararını değiştiremez. Yapay zekâ çıktıları önbelleğe alınır; fiyat değişmedikçe yeniden üretilmez.
      </p>

      <h2>Veri toplama</h2>
      <p>
        <strong className="text-ink">Trendyol:</strong> takip edilen ürünler her 3 saatte bir, istekler arasında birkaç saniye beklenerek
        sırayla kontrol edilir. Fiyat değişmediyse günde bir kayıt yazılır.
      </p>
      <p>
        <strong className="text-ink">Amazon.com.tr, Hepsiburada ve n11:</strong> bu mağazalar bulut sunucularından gelen otomatik istekleri
        bot korumasıyla reddediyor. Bu korumaları aşmaya çalışmıyoruz. Bunun yerine bir kullanıcı ürün sayfasını tarayıcı eklentisi yüklü
        tarayıcısında kendisi açtığında, eklenti o sayfadaki fiyatı bize bildirir (topluluk katkısı). Gelen fiyat kaydedilmeden önce
        doğrulanır: fiyat, liste fiyatı ve stok durumu son kayıtla tamamen aynıysa ve son kayıttan bu yana 30 dakika geçmediyse yeni kayıt yazılmaz (aynı sayfayı yenilemek kayıt sayısını şişirmez); son kayıttan %80’den fazla sapan fiyatlar ise doğrulanamadığı için reddedilir.
      </p>

      <h2>Bilinen sınırlar</h2>
      <ul className="list-disc pl-5 space-y-2 mt-4">
        <li>Fiyatı yalnızca kontrol ettiğimiz anlarda görürüz; birkaç saat süren bir fiyat değişikliğini kaçırabiliriz.</li>
        <li>Bir ürün takibe alınmadan önceki fiyatlarını bilmeyiz; bu yüzden yeni eklenen ürünler için ilk günlerde karar veremeyiz.</li>
        <li>Mağazalar sayfa yapısını değiştirdiğinde fiyat okuma geçici olarak bozulabilir.</li>
        <li>Amazon, Hepsiburada ve n11’de fiyat yalnızca biri ürün sayfasını eklentiyle ziyaret ettiğinde kaydedilir; ziyaret seyrekse geçmişte boşluklar olur.</li>
        <li>Topluluk verisi doğrulansa da kötü niyetli sahte gönderimler tamamen engellenemez; bu yüzden ürün sayfasında hangi kayıtların eklentiden geldiği gösterilir.</li>
        <li>Sepette uygulanan kuponlar ve kişiye özel fiyatlar görünmez; yalnızca herkese gösterilen fiyatı kaydederiz.</li>
        <li>Endeks, kullanıcıların takibe aldığı ürünlerden oluşur; mağazanın tüm kataloğunu temsil etmez.</li>
        <li>
          Mağazaların kullanım koşulları otomatik veri toplamayı kısıtlayabilir. Bu riski azaltmak için yalnızca herkese açık fiyat bilgisini,
          yalnızca kullanıcıların takip ettiği ürünler için ve düşük sıklıkta (3 saatte bir, istekler arasında bekleyerek) okuruz; kişisel veri
          toplamayız ve bot korumalarını aşmaya çalışmayız. Engellenen mağazalarda yalnızca kullanıcının kendi ziyaretini kullanırız.
        </li>
        <li>
          E-posta bildirimleri ücretsiz planla gönderildiği için şu an yalnızca doğrulanmış tek bir adrese ulaşır; herkese açılması için
          kendi alan adımızın doğrulanması gerekir. Fiyat takibi ve kararlar bundan etkilenmez.
        </li>
        <li>Bu site hukuki tavsiye vermez. Kararlar bir şikâyete dayanak olabilecek kayıtlardır, kesin hüküm değildir.</li>
      </ul>
    </article>
  );
}
