# Geliştirme günlüğü: yapay zekâ metodolojisi

Bu belge, sunumdaki **"Yapay zekâ geliştirme metodolojisi ve teknik yönlendirme"** başlığının kaynağıdır. Kendi çalışmalarınızı (hangi istemi yazdınız, neyi değiştirdiniz, neyi reddettiniz) bu belgeye eklemeye devam edin.

## Kullanılan araçlar
| Amaç | Araç |
|---|---|
| Kod üretimi, mimari, test yazımı | Claude (Anthropic), ajan tabanlı kodlama oturumu |
| Ürün içindeki yapay zekâ | Google Gemini (`gemini-2.5-flash`): açıklama, dilekçe, ürün eşleştirme |

**Neden Gemini?** Ücretsiz katmanı öğrenci bütçesine uygun, Türkçe çıktısı iyi ve kısa metin işleri için hızlı. Model adı `GEMINI_MODEL` değişkeniyle değiştirilebilir.

## Yapay zekânın yönlendirdiği kritik kararlar

1. **Kararı yapay zekâya verdirmemek.** İlk fikir, "bu indirim sahte mi?" sorusunu doğrudan LLM'e sormaktı. Bunun yerine sayısal kararı deterministik bir algoritmaya (`detector.ts`) verdik, LLM'i yalnızca açıklama için kullandık. Gerekçe: LLM sayıları yanlış okuyabilir ya da uydurabilir. Yanlış bir "sahte" etiketi bir mağazaya haksızlık olur ve test edilemez.
2. **Yasal pencerenin doğru tanımı.** Referans, *bugünden* değil *indirimin başladığı günden* önceki 30 gündür. İndirim 10 gündür sürüyorsa bugünden geriye 30 güne bakmak, indirimli günleri de pencereye katıp sonucu bozar. Bu hata ayıklama sırasında test yazılarak yakalandı (`indirim başlangıcı...` testi).
3. **Pencere başındaki fiyatı taşımak.** Fiyat yalnızca değiştiğinde kaydedildiği için, 30 günlük pencerenin başında geçerli olan fiyat pencereden önceki son kayıttır. Bu kayıt hesaba katılmazsa referans fiyat eksik çıkar.
4. **Veri tasarrufu.** Fiyat değişmediyse her 3 saatte bir kayıt atmak yerine değişimleri ve günde bir "kalp atışı" kaydını tutuyoruz.
5. **Ölçülü dil.** LLM'e sistem talimatıyla "dolandırıcı", "hile" gibi kelimeler yasaklandı. Bunun yerine "ilan edilen indirim kayıtlı geçmişimizle uyuşmuyor" ifadesi kullanılıyor.
6. **Demo modu.** Supabase bağlantısı olmadan da sitenin incelenebilmesi için, açıkça etiketlenmiş deterministik örnek veri üreten bir veri kaynağı eklendi.
7. **Bot korumasını aşmamak.** Amazon, Hepsiburada ve n11 sunucu isteklerini reddetti (503/403). Korumayı atlatmak yerine, kullanıcının kendi ziyaret ettiği sayfadaki fiyatı eklentiyle toplayan "topluluk katkısı" modeli seçildi. Gelen veri doğrulanıyor ve ürün sayfasında kaynağı gösteriliyor.
8. **Bölge sorunu gerçek testle bulundu.** Trendyol yurt dışı sunuculara farklı sayfa döndürüyordu. Tarayıcıdaki bölge çerezleri karşılaştırılarak sorun bulundu; sunucu Frankfurt'a taşındı ve Türkiye bölge çerezleri eklendi.
9. **Kendi sunucumuzda yazı tipi.** Google Fonts'a istek atmak yerine yazı tipleri npm paketinden sunuluyor (gizlilik ve derleme güvenilirliği).

## Çıktıların nasıl test edildiği
- **Birim testleri (Vitest):** `npm test`. Toplam 54 test:
  - Türkçe fiyat biçimleri (`1.299,99 TL`, `₺849`, `1.299`)
  - Bağlantı normalleştirme (takip parametreleri, ASIN)
  - Trendyol ve Amazon okuyucuları (örnek HTML dosyalarıyla, yedek kaynaklara düşme dahil)
  - Tespit motoru: bindirimli sahte indirim, gerçek indirim, şişirilmiş indirim, yetersiz veri, 30 gün sınırı
  - Tahmin modeli ve kampanya takvimi
  - Bildirim kuralları (tekrar gönderim engeli, %3 eşiği)
  - Topluluk verisi doğrulaması (tekrar engeli, aşırı sapma reddi, güvensiz görsel adresi)
  - Eklentinin Hepsiburada, n11 ve Amazon sayfalarından fiyat okuması (jsdom ile)
- **CI:** Her `push`ta GitHub Actions testleri ve derlemeyi çalıştırır (`.github/workflows/ci.yml`).
- **Görsel kontrol:** Sayfalar masaüstü (1360 px) ve mobil (390 px) genişlikte ekran görüntüsüyle incelendi. Bu sırada mobil menünün taşması ve bağlantı renklerinin CSS katman önceliği yüzünden ezilmesi yakalanıp düzeltildi.
- **Grafik renkleri:** Renk körlüğü ayrımı ve kontrast bir doğrulama betiğiyle ölçüldü. Kararlar hiçbir yerde yalnızca renkle gösterilmiyor; her zaman simge ve yazı da var.
- **Gerçek kullanıcı testi:** *(siz ekleyin)* Siteyi bir hafta boyunca gerçek ürünlerle kullanın ve karşılaştığınız sorunları buraya yazın.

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

## Çözülemeyen kısıtlar (sunumda dürüstçe anlatılacak)
- Fiyat yalnızca kontrol anlarında görülür; birkaç saatlik değişiklikler kaçabilir.
- Ürün takibe alınmadan önceki fiyat geçmişi bilinmez; yeni ürünlerde ilk 7 gün karar verilmez.
- Mağazaların bot koruması bulut sunucularından gelen istekleri engelleyebilir.
- Sepet kuponları ve kişiye özel fiyatlar görünmez.
- Amazon, Hepsiburada ve n11'de fiyat yalnızca eklentili ziyaretlerde kaydediliyor; ziyaret seyrekse geçmişte boşluk olur.
- Topluluk verisi doğrulansa da kötü niyetli gönderimler tamamen engellenemez.
