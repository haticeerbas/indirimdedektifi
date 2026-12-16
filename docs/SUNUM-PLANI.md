# 10 dakikalık sunum planı

Yönergedeki 8 başlığın hepsi bu akışta yer alıyor. Süre kesin uygulanıyor, o yüzden en az iki kez kronometreyle prova yapın.

| Dakika | Bölüm | Konuşan | Ne gösterilecek |
|---|---|---|---|
| 0:00–1:00 | **1. Fikir ve problem** | Hatice | "Bu %50 indirim gerçek mi?" sorusu. Yönetmeliğin 10 gün kuralı (1 Ağustos 2026 öncesi 30 gün), kimsenin bunu kontrol edemediği |
| 1:00–1:45 | **2. Hedef kitle ve pazar** | Arzu | İnternetten alışveriş yapan herkes; özellikle Efsane Cuma ve 11.11 dönemi. Endeksin gazeteci ve tüketici dernekleri için değeri |
| 1:45–2:30 | **3. Benzerlerinden farkı** | Arzu | Akakçe ve Cimri fiyatı gösterir; biz iddiayı yasaya göre denetleriz. Dilekçe, eklenti ve endeks hiçbirinde yok |
| 2:30–4:30 | **CANLI DEMO** | Hatice sunar, Arzu sorar | Canlı sitede: ürün ekleme, ana sayfadaki canlı sayaç ve "Son fiyat kontrolü" saati, eklenti rozeti. Karar ve endeks için: yerelde demo modu ya da önceden alınmış ekran kaydı (gerçek verilerde ilk 7 gün karar verilmiyor) |
| 4:30–6:00 | **4. Yapay zekâ metodolojisi** | Hatice | "Kararı yapay zekâya verdirmedik" kararı, Gemini'nin rolü, test sayısı ve CI. Kaynak: `GELISTIRME-GUNLUGU.md` |
| 6:00–7:00 | **5. Sorunlar ve kısıtlar** | Arzu | Gerçek hikâye: GitHub toplayıcısı Trendyol'dan 403 aldı, korumayı aşmak yerine isteği Frankfurt'taki Vercel sunucusundan attık. Ardından: bot koruması, kaçırılan kısa fiyat değişimleri, 7 günlük başlangıç süresi, kullanım koşulları riski |
| 7:00–7:45 | **6. Bütçe ve kaynaklar** | Arzu | Vercel, Supabase, GitHub Actions, Gemini ve Resend ücretsiz katmanlarıyla toplam 0 TL. Büyüme maliyetleri: alan adı (e-posta için de gerekli), Chrome Web Store tek seferlik geliştirici ücreti |
| 7:45–8:30 | **7. Görev dağılımı** | İkisi | `src/content/team.ts` içindeki roller; herkes kendi kodunu açıklayabilmeli |
| 8:30–9:30 | **8. Gelecek vizyonu** | Hatice | Eklentiyi Chrome Web Store'a yayınlamak (Hepsiburada/n11/Amazon verisini çoğaltır), Telegram bildirimi, Efsane Cuma ve 11.11 raporları, endeksi CSV/açık veri olarak paylaşmak, veri biriktikçe makine öğrenmesiyle fiyat tahmini, mobil uygulama |
| 9:30–10:00 | Kapanış | İkisi | Endeksteki gerçek oran ile tek cümlelik kapanış |

## Demo için hazırlık
- **Bugün** 20–30 indirimli Trendyol ürünü takibe alın. Kararlar 7 gün sonra çıkmaya başlar; sunumda canlı sayaç ve "Son fiyat kontrolü" saati sitenin gerçekten çalıştığını gösterir.
- ~~Demo modu~~ (ekip kararıyla kullanılmıyor). 19–20 Aralık'ta endekse bakın: şişirilmiş ya da sahte karar alan ürün varsa demo ve dilekçe onunla canlı gösterilir; yoksa dilekçe sunumdaki örnek slaytla anlatılır. Eski not: `.env.local` olmadan `npm run dev` çalıştırınca site açıkça etiketlenmiş örnek verilerle açılır. Bunu jüriye açıkça söyleyin.
- Canlı sitenin ekran kaydını yedek olarak hazır tutun (internet sorunu olursa).
- Hoca ve arkadaşlar giriş sayfasının üstünden kullanıcı adıyla hesap açabilir; ekip e-posta bağlantısıyla girer.
- Sunumdan hemen önce Actions sekmesinden "Fiyat toplayıcı"yı bir kez elle çalıştırın, yeşil olduğunu görün.

## Jüriden gelebilecek sorular
- **"Mağaza yasal referansı farklı hesaplıyorsa?"** Biz yalnızca kendi kayıtlarımızı kullanıyoruz, kanıtımız grafikte. Ölçülü bir dil kullanıyoruz ve kesin hüküm vermiyoruz.
- **"Scraping yasal mı?"** Yalnızca herkese açık fiyat bilgisini, yalnızca takip edilen ürünler için ve düşük sıklıkta (3 saatte bir, istekler arasında bekleyerek) okuyoruz; kişisel veri toplamıyoruz ve bot korumalarını aşmıyoruz. Engelleyen mağazalarda yalnızca kullanıcının kendi ziyaretini kullanıyoruz. Yine de sitelerin kullanım koşulları risk oluşturuyor; bunu Metodoloji sayfasında kısıt olarak belirttik.
- **"Yapay zekâ yanlış açıklama yazarsa?"** Kararı yapay zekâ vermiyor; açıklama yalnızca algoritmanın çıktısını yorumluyor ve sayılar kendisine veriliyor.
- **"Tahmin modeli neden makine öğrenmesi değil?"** Henüz yeterli veri yok. Açıklanabilir bir model seçtik; veri biriktikçe ML'e geçmek gelecek planında.
- **"Kaç ürün, kaç kayıt var?"** Ana sayfadaki sayaçlar ve son kontrol saati canlı. Sunumdan önce güncel sayıları not alın.
- **"Commit'lerin hepsi yapay zekâ adına, siz ne yaptınız?"** Her üye `src/content/team.ts` içindeki kendi sorumluluk alanını, hangi istemleri verdiğini ve neyi reddettiğini/düzelttiğini anlatabilmeli. Örnek: toplayıcıdaki 403 sorununu teşhis edip Vercel ve GitHub ayarlarını yapmak.
- **"Endeks neden boş?"** Yasal referans indirimden önceki 10 günlük geçmişi gerektiriyor; 7 günden az veriyle karar vermek yanıltıcı olurdu. Bilinçli bir tasarım kararı.
