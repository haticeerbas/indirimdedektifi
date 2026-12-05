# 10 dakikalık sunum planı

Yönergedeki 8 başlığın hepsi bu akışta yer alıyor. Süre kesin uygulanıyor, o yüzden en az iki kez kronometreyle prova yapın.

| Dakika | Bölüm | Konuşan | Ne gösterilecek |
|---|---|---|---|
| 0:00–1:00 | **1. Fikir ve problem** | Hatice | "Bu %50 indirim gerçek mi?" sorusu. Yönetmeliğin 30 gün kuralı, kimsenin bunu kontrol edemediği |
| 1:00–1:45 | **2. Hedef kitle ve pazar** | Arzu | İnternetten alışveriş yapan herkes; özellikle Efsane Cuma ve 11.11 dönemi. Endeksin gazeteci ve tüketici dernekleri için değeri |
| 1:45–2:30 | **3. Benzerlerinden farkı** | Arzu | Akakçe ve Cimri fiyatı gösterir; biz iddiayı yasaya göre denetleriz. Dilekçe, eklenti ve endeks hiçbirinde yok |
| 2:30–4:30 | **CANLI DEMO** | Hatice sunar, Arzu sorar | Gerçek bir ürün sayfası, eklenti rozeti, ürün sayfası (etiket, grafik, sarı 30 gün alanı), dilekçe, endeks |
| 4:30–6:00 | **4. Yapay zekâ metodolojisi** | Hatice | "Kararı yapay zekâya verdirmedik" kararı, Gemini'nin rolü, test sayısı ve CI. Kaynak: `GELISTIRME-GUNLUGU.md` |
| 6:00–7:00 | **5. Sorunlar ve kısıtlar** | Arzu | Bot koruması, kaçırılan kısa fiyat değişimleri, 7 günlük başlangıç süresi |
| 7:00–7:45 | **6. Bütçe ve kaynaklar** | Arzu | Vercel, Supabase, GitHub Actions, Gemini ve Resend ücretsiz katmanlarıyla toplam 0 TL. Alan adı isteğe bağlı (yıllık ücretli) |
| 7:45–8:30 | **7. Görev dağılımı** | İkisi | `src/content/team.ts` içindeki roller; herkes kendi kodunu açıklayabilmeli |
| 8:30–9:30 | **8. Gelecek vizyonu** | Hatice | Hepsiburada ve n11 desteği, kampanya dönemi raporları, makine öğrenmesiyle fiyat tahmini, mobil uygulama |
| 9:30–10:00 | Kapanış | İkisi | Endeksteki gerçek oran ile tek cümlelik kapanış |

## Demo için hazırlık
- Demodan **en az 2 hafta önce** gerçek ürünleri takibe alın; Trendyol ve Amazon'da indirimli ürünler seçin. Ne kadar çok ürün takip ederseniz endeks o kadar dolu olur.
- Sunumdan bir gün önce, gerçekten yanıltıcı çıkan bir ürün seçip ekran görüntüsünü alın (canlı demo aksarsa yedek olarak kullanılır).
- Canlı demonun ekran kaydını da hazır tutun.

## Jüriden gelebilecek sorular
- **"Mağaza yasal referansı farklı hesaplıyorsa?"** Biz yalnızca kendi kayıtlarımızı kullanıyoruz, kanıtımız grafikte. Ölçülü bir dil kullanıyoruz ve kesin hüküm vermiyoruz.
- **"Scraping yasal mı?"** Herkese açık fiyat bilgisini düşük sıklıkta okuyoruz, robots.txt'ye uyuyoruz ve kişisel veri toplamıyoruz. Yine de sitelerin kullanım koşulları risk oluşturuyor; bunu kısıt olarak belirttik.
- **"Yapay zekâ yanlış açıklama yazarsa?"** Kararı yapay zekâ vermiyor; açıklama yalnızca algoritmanın çıktısını yorumluyor ve sayılar kendisine veriliyor.
- **"Tahmin modeli neden makine öğrenmesi değil?"** Henüz yeterli veri yok. Açıklanabilir bir model seçtik; veri biriktikçe ML'e geçmek gelecek planında.
- **"Kaç ürün, kaç kayıt var?"** Ana sayfadaki sayaçlar canlı. Sunumdan önce güncel sayıları not alın.
