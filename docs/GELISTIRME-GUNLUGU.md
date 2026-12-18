# Geliştirme günlüğü: yapay zekâ metodolojisi

Bu belge, sunumdaki **"Yapay zekâ geliştirme metodolojisi ve teknik yönlendirme"** başlığının kaynağıdır. Kendi çalışmalarınızı (hangi istemi yazdınız, neyi değiştirdiniz, neyi reddettiniz) bu belgeye eklemeye devam edin.

## Kullanılan araçlar
| Amaç | Araç |
|---|---|
| Kod üretimi, mimari, test yazımı | Claude (Anthropic), ajan tabanlı kodlama oturumu |
| Ürün içindeki yapay zekâ | Google Gemini (`gemini-3.5-flash-lite`; 16 Ekim 2026’da kapatılan `gemini-2.5-flash`ın yerine önce `gemini-3.5-flash` denendi, yavaş ve kotası dar olduğu için Flash-Lite’a geçildi): açıklama, dilekçe, ürün eşleştirme |

**Neden Gemini?** Ücretsiz katmanı öğrenci bütçesine uygun, Türkçe çıktısı iyi ve kısa metin işleri için hızlı. Model adı `GEMINI_MODEL` değişkeniyle değiştirilebilir.

## Yapay zekânın yönlendirdiği kritik kararlar

1. **Kararı yapay zekâya verdirmemek.** İlk fikir, "bu indirim sahte mi?" sorusunu doğrudan LLM'e sormaktı. Bunun yerine sayısal kararı deterministik bir algoritmaya (`detector.ts`) verdik, LLM'i yalnızca açıklama için kullandık. Gerekçe: LLM sayıları yanlış okuyabilir ya da uydurabilir. Yanlış bir "sahte" etiketi bir mağazaya haksızlık olur ve test edilemez.
2. **Yasal pencerenin doğru tanımı.** Referans, *bugünden* değil *indirimin başladığı günden* önceki yasal penceredir (bugün 10 gün; 1 Ağustos 2026 öncesinde 30 gün). İndirim birkaç gündür sürüyorsa bugünden geriye bakmak, indirimli günleri de pencereye katıp sonucu bozar. Bu hata ayıklama sırasında test yazılarak yakalandı (`indirim başlangıcı...` testi).
3. **Pencere başındaki fiyatı taşımak.** Fiyat yalnızca değiştiğinde kaydedildiği için, yasal pencerenin başında geçerli olan fiyat pencereden önceki son kayıttır. Bu kayıt hesaba katılmazsa referans fiyat eksik çıkar.
4. **Veri tasarrufu.** Fiyat değişmediyse her 3 saatte bir kayıt atmak yerine değişimleri ve günde bir "kalp atışı" kaydını tutuyoruz.
5. **Ölçülü dil.** LLM'e sistem talimatıyla "dolandırıcı", "hile" gibi kelimeler yasaklandı. Bunun yerine "ilan edilen indirim kayıtlı geçmişimizle uyuşmuyor" ifadesi kullanılıyor.
6. **Demo modu.** Supabase bağlantısı olmadan da sitenin incelenebilmesi için, açıkça etiketlenmiş deterministik örnek veri üreten bir veri kaynağı eklendi.
7. **Bot korumasını aşmamak.** Amazon, Hepsiburada ve n11 sunucu isteklerini reddetti (503/403). Korumayı atlatmak yerine, kullanıcının kendi ziyaret ettiği sayfadaki fiyatı eklentiyle toplayan "topluluk katkısı" modeli seçildi. Gelen veri doğrulanıyor ve ürün sayfasında kaynağı gösteriliyor.
8. **Bölge sorunu gerçek testle bulundu.** Trendyol yurt dışı sunuculara farklı sayfa döndürüyordu. Tarayıcıdaki bölge çerezleri karşılaştırılarak sorun bulundu; sunucu Frankfurt'a taşındı ve Türkiye bölge çerezleri eklendi.
9. **Kendi sunucumuzda yazı tipi.** Google Fonts'a istek atmak yerine yazı tipleri npm paketinden sunuluyor (gizlilik ve derleme güvenilirliği).

## Çıktıların nasıl test edildiği
- **Birim testleri (Vitest):** `npm test`. Toplam 98 test (10 dosya):
  - Türkçe fiyat biçimleri (`1.299,99 TL`, `₺849`, `1.299`)
  - Bağlantı normalleştirme (takip parametreleri, ASIN)
  - Trendyol ve Amazon okuyucuları (örnek HTML dosyalarıyla, yedek kaynaklara düşme dahil)
  - Tespit motoru: bindirimli sahte indirim, gerçek indirim, şişirilmiş indirim, yetersiz veri, 10 günlük yasal pencere (zam pencerenin dışında kalınca)
  - Tahmin modeli ve kampanya takvimi
  - Bildirim kuralları (tekrar gönderim engeli, %3 eşiği)
  - Topluluk verisi doğrulaması (tekrar engeli, aşırı sapma reddi, güvensiz görsel adresi)
  - Eklentinin Hepsiburada, n11 ve Amazon sayfalarından fiyat okuması (jsdom ile)
  - Kısa bağlantılar (ty.gl, Adjust yönlendirmesi) ve Hepsiburada `-pm-` adresleri
  - Kullanıcı adı üretimi ve kişisel bilgiye benzeyen adların reddi, eski veri uyarısı, ürün adı temizleme
  - Şikâyet dilekçesi (şablon, Gemini yokken ve hata verdiğinde yedek, sahte/gerçek indirimde uç nokta yanıtı)
- **CI:** Her `push`ta GitHub Actions testleri ve derlemeyi çalıştırır (`.github/workflows/ci.yml`).
- **Görsel kontrol:** Sayfalar masaüstü (1360 px) ve mobil (390 px) genişlikte ekran görüntüsüyle incelendi. Bu sırada mobil menünün taşması ve bağlantı renklerinin CSS katman önceliği yüzünden ezilmesi yakalanıp düzeltildi.
- **Grafik renkleri:** Renk körlüğü ayrımı ve kontrast bir doğrulama betiğiyle ölçüldü. Kararlar hiçbir yerde yalnızca renkle gösterilmiyor; her zaman simge ve yazı da var.
- **Canlı ortam testi (7 Aralık 2026):** Yayındaki site son kullanıcı gözüyle baştan sona kontrol edildi:
  - Ana sayfa, Ekibimiz, Endeks, Eklenti ve Metodoloji sayfaları hatasız açılıyor; ekip üyelerinin ad, soyad ve bölümü görünüyor.
  - `/api/health` sunucunun Frankfurt'ta, gerçek modda çalıştığını ve Supabase/Gemini anahtarlarının tanımlı olduğunu doğruladı.
  - Eklenti sayfasındaki zip indirme bağlantısı çalışıyor.
  - **Bulunan hata:** Zamanlanmış toplayıcı ilk üç çalıştırmada başarısız oldu; 4 ürünün hepsinde Trendyol "HTTP 403" döndürdü. Toplayıcı Vercel uç noktası üzerinden çalışacak şekilde değiştirildikten sonra elle çalıştırma başarılı oldu ve fiyat kaydı sayısı 5'ten 8'e çıktı.
  - **Gözlem:** Endeks sayfası boş kalıyor, çünkü yeni ürünlerde ilk 7 gün karar verilmiyor. Bu bir hata değil, tasarım gereği; sunumda demo modu ile gösterilecek.
  - **Gözlem:** E-posta bildirimi için Resend anahtarı tanımlı değildi; aynı gün eklendi. Ücretsiz planda e-posta yalnızca Resend hesabının sahibine gidebiliyor.
- **Canlı ortam testi (8 Aralık 2026):** Sayfalar yeniden gezildi. Ana sayfadaki örnek etiketin gerçek sonuç gibi görünmesi, "Nasıl çalışır" adımındaki mağaza listesinin eksikliği ve Amazon bağlantısının formda reddedilmesine rağmen adımda önerilmesi düzeltildi.
- **Kullanıcı denemeleri** *(ekip üyeleri kendi deneyimlerini ekleyecek)*:
  - Hatice: …
  - Arzu: …

## Karşılaşılan sorunlar ve çözümler
| Sorun | Çözüm |
|---|---|
| Vitest, `@types/node` sürüm çakışması verdi (Vercel'de `npm install` kırılırdı) | `@types/node` 22'ye yükseltildi, `--legacy-peer-deps` gerektirmeyen temiz kurulum sağlandı |
| Derleme ortamı Google Fonts'a erişemedi | Yazı tipleri `@fontsource` paketleriyle kendi sunucumuzdan sunuluyor |
| Trendyol'un gömülü JSON'unda metin içinde `}` karakteri olabiliyor | Basit regex yerine tırnak içini dikkate alan parantez sayacı yazıldı (testle doğrulandı) |
| Demo verisinde rastgele dalgalanma, sahte indirimi "şişirilmiş" gösterdi | Senaryo fiyatları dalgalanma aralığının dışına alındı |
| Gerçek Trendyol sayfasında "fiyat bulunamadı" | Sunucu yurt dışında farklı sayfa alıyordu: Frankfurt bölgesi + Türkiye bölge çerezleri |
| Yeni Supabase projesinde "permission denied" | Şemaya tablo izinleri (GRANT) eklendi |
| Amazon, Hepsiburada, n11 sunucu isteklerini engelliyor | Eklentiyle topluluk katkısı (korumayı aşmadan) |
| GitHub Actions toplayıcısı her çalıştırmada başarısız: Trendyol, GitHub'ın ABD sunucularına HTTP 403 döndürüyor | İş akışı artık fiyatı kendisi okumuyor; `CRON_SECRET` ile korunan Vercel (Frankfurt) uç noktasını tetikliyor. Ana sayfaya "Son fiyat kontrolü" saati eklendi |
| Yeşil iş akışı, ürünlerin gerçekten güncellendiğini garanti etmiyordu | Hiçbir ürün güncellenemezse iş akışı artık kırmızı bitiyor |
| Toplayıcı 3 saatte en fazla 24 ürün kontrol edebiliyordu | Tur sayısı 8'e çıkarıldı (64 ürün) |
| Proje 2022 tarihli 30 gün kuralına göre kurulmuştu; yönetmelik 1 Ağustos 2026'da değişmiş ve süre 10 güne inmişti. Yapay zekânın bilgisi bu değişiklikten eskiydi | Sunum hazırlığında yapılan güncel kaynak araştırmasıyla 11 Aralık'ta fark edildi. Yasal pencere 10 güne indirildi; site metinleri, şikâyet dilekçesi ve testler güncellendi, "10 günden eski zam pencere dışında kalır" testi eklendi |
| GitHub'ın zamanlanmış iş akışı düzensiz çalıştı (yaklaşık 20 saatte yalnızca 1 kez) | İki yedek tetikleyici eklendi: cron-job.org (her 3 saatte bir) ve Vercel Cron (her sabah) |
| cron-job.org'dan gelen istekler 401 aldı; sebep görünmüyordu | 401 yanıtına sebep alanı eklendi (gizli değeri göstermeden). Sebep "başlık gelmedi" çıktı: cron-job.org özel başlıkları iletmiyordu. Uç nokta, gizli değeri adreste `?anahtar=` ile de kabul edecek şekilde genişletildi; başlıktaki boşluklar da artık yok sayılıyor |
| n11'den kaldırılan ürün için ne hata ne uyarı vardı: kaldırılma ve stok bildirimleri yalnızca sunucunun okuduğu Trendyol'da çalışıyordu (14 Aralık, kullanıcı testi) | Eklenti mağazalarında 3 gündür fiyat gelmezse ürün sayfasında, panelde ve bir kez e-postayla uyarı; eklenti fiyatı kaldırılmış tükenen üründe stok bilgisini gönderiyor (PR #14, eklenti 1.2.0) |
| Hoca ve arkadaşlar siteyi deneyemiyordu: giriş e-postası yalnızca ekibe gidiyordu (16 Aralık, hocanın geri bildirimi) | E-posta istemeyen kullanıcı adı + şifre girişi, şifre değiştirme, KVKK uyarısı ve kişisel bilgiye benzeyen adların reddi, giriş sayfası düzeni, "Panelde bildir" metinleri, "Hesabımı sil" (PR #15–#19, #21, #22) |
| Ürün adlarının sonunda "– Fiyatı" gibi mağaza ekleri görünüyordu (16 Aralık, kullanıcı testi) | Ortak `cleanProductTitle`; mevcut ürünler de gösterilirken temizleniyor (PR #20) |
| İlk sahte indirim yakalandığında (18 Aralık) not ve dilekçe hep şablondan geldi; sayfa "anahtar tanımlı değil" diyordu ama anahtar tanımlıydı. YZ önce sebebi "düşünme jetonları" sandı (PR #29, kayıtlara bakmadan yapılmış bir tahmin). Asıl sebep: `gemini-2.5-flash` 16 Ekim 2026’da kapatılmıştı | Google’ın resmî kullanımdan kaldırma listesi kontrol edildi; model `gemini-3.5-flash` yapıldı, şablon notunun metni doğru sebebi söyleyecek şekilde düzeltildi (PR #29, #30) |
| Gemini çalışınca notta "son 30 gün" yazdı ve algoritma "net sinyal yok" derken "beklemenizi öneririz" dedi (18 Aralık). Sebep bizim kodumuz: 10 gün değişikliğinde Gemini’ye giden veri alanının adı `son30gun` olarak kalmıştı; öneri de serbest bırakılmıştı | Alan adı düzeltildi, sistem talimatına 10 gün kuralı yazıldı, öneri algoritmanın tahminine bağlandı, eski notlar yenilensin diye önbellek anahtarı değişti (PR #31) |
| Son incelemede (18 Aralık) bulunanlar: örnek etiket "Sahte, gerçek %3" algoritmayla çelişiyordu (%3 şişirilmiş sayılır); fiyat tablosu fiyatları yuvarlıyordu; Gemini dilekçesinde "7%", İngilizce tarih biçimi, yanlış ekler ve Markdown yıldızları vardı; sunucu saatleri UTC ile 3 saat geride görünüyordu; sunum ve raporda test sayısı 90 yazıyordu, gerçekte 98 | Örnek %0 yapıldı (PR #32); fiyatlar her yerde ₺1.699,95 biçiminde (PR #33); Gemini’ye Türkçe biçimli veri, sabit hitap ve düz metin kuralı, çıktıdan Markdown temizleme (PR #32–#34); tarih ve saatler Europe/Istanbul (PR #34); sayılar CI çıktısından düzeltildi |

## Çözülemeyen kısıtlar (sunumda dürüstçe anlatılacak)
- Fiyat yalnızca kontrol anlarında görülür; birkaç saatlik değişiklikler kaçabilir.
- Ürün takibe alınmadan önceki fiyat geçmişi bilinmez; yeni ürünlerde ilk 7 gün karar verilmez.
- Mağazaların bot koruması bulut sunucularından gelen istekleri engelleyebilir.
- Sepet kuponları ve kişiye özel fiyatlar görünmez.
- Amazon, Hepsiburada ve n11'de fiyat yalnızca eklentili ziyaretlerde kaydediliyor; ziyaret seyrekse geçmişte boşluk olur.
- Topluluk verisi doğrulansa da kötü niyetli gönderimler tamamen engellenemez.
- Mağazaların kullanım koşulları otomatik veri toplamayı kısıtlayabilir. Riski düşük sıklık, yalnızca herkese açık fiyat ve bot korumasını aşmama ilkeleriyle azaltıyoruz; tamamen ortadan kaldıramıyoruz.
- Tarayıcı eklentisi henüz Chrome Web Store'da değil; geliştirici moduyla elle kuruluyor.
- E-posta bildirimleri ücretsiz planda yalnızca tek bir doğrulanmış adrese gidiyor; herkese açmak için alan adı gerekiyor.
- cron-job.org için gizli değer adreste gönderiliyor; servis geçmişinde görünebilir. Uç nokta yalnızca toplamayı tetiklediği için risk düşük, sızarsa değer yenilenir.
