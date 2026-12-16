# İndirim Dedektifi

**Bu indirim gerçek mi?** Trendyol, Amazon.com.tr, Hepsiburada ve n11 ürünlerinin fiyatını takip eden, ilan edilen indirimi yasal kurala göre (indirimden önceki **son 10 günün en düşük fiyatı**; 1 Ağustos 2026 öncesinde 30 gündü) denetleyen ve sahte indirimleri yakalayan bir web uygulaması.

**Canlı site:** https://indirimdedektifi.vercel.app

> Yapay Zekâ Destekli Kodlama dersi dönem sonu projesi. Ekip: **Hatice ERBAŞ** ve **Arzu ALCA** (Büyük Veri Analistliği).

## Özellikler

| Özellik | Açıklama |
|---|---|
| Fiyat takibi | Bağlantıyı yapıştırın; fiyat her 3 saatte bir kaydedilir |
| **Sahte indirim tespiti** | İddia edilen indirim, indirimden önceki son 10 günün en düşük fiyatıyla karşılaştırılır: *gerçek / şişirilmiş / sahte* |
| "Önce bindirim sonra indirim" | İndirimden önce yapılan zam ve hiç uygulanmamış liste fiyatı ayrıca işaretlenir |
| Şimdi al mı, bekle mi? | Fiyatın geçmişteki konumu, eğilim ve kampanya takvimine dayalı açıklanabilir tahmin |
| Bildirimler | Hedef fiyat, %3+ düşüş, yanıltıcı indirim, stok bitti / geri geldi, ürün bulunamıyor; eklenti mağazalarında 3 gündür fiyat gelmezse "güncel fiyat alınamıyor". Ekibe e-postayla, diğer kullanıcılara panelde |
| İki giriş yolu | Herkes e-posta vermeden yalnızca **şifre** belirleyerek hesap açar; kullanıcı adını site üretir (renk + meyve, ör. `pembemuz`), böylece kişisel bilgi girilemez. Şifre değiştirme sayfası var. Ekip e-postaya gelen bağlantıyla girer |
| Hesabımı sil | Panelden tek tıkla kalıcı silme (KVKK m.11); takipler ve bildirimler de silinir |
| Yapay zekâ notu | Gemini, sayısal analizi sade Türkçeyle açıklar |
| Şikâyet dilekçesi | Ticaret Bakanlığı'na iletilebilecek taslak, fiyat kanıtıyla |
| Mağazalar arası eşleştirme | Aynı ürünün diğer mağazadaki fiyatı |
| Sahte İndirim Endeksi | Mağaza ve kategori bazında yanıltıcı indirim oranları |
| Tarayıcı eklentisi | Ürün sayfasında "Gerçek indirim: %3" rozeti ([indir](https://indirimdedektifi.vercel.app/eklenti)) |
| Topluluk katkısı | Sunucu isteklerini engelleyen Amazon, Hepsiburada ve n11'de fiyat, kullanıcının kendi ziyaretinde eklentiyle kaydedilir |
| Paylaşım kartı | Ürün bağlantısı paylaşıldığında "İddia %50, gerçek %3" görseli |
| Kısa bağlantılar | Telefondaki Trendyol uygulamasından paylaşılan `ty.gl` bağlantıları çözülür |

## Mimari

```
Tarayıcı ──► Next.js (Vercel) ──► Supabase Postgres (RLS)
                │                       ▲
                ├─ Gemini API           │
                └─ Resend (e-posta)     │
GitHub Actions (her 3 saat) ──► /api/cron/collect (Vercel, Frankfurt) ──┘
   └─ Trendyol ürün sayfalarını Türkiye'ye yakın sunucudan okur, analiz eder, bildirim yollar
```

- `src/lib/detector.ts`: sahte indirim motoru (deterministik, test edilmiş)
- `src/lib/forecast.ts`: al/bekle modeli
- `src/lib/scrapers/`: Trendyol ve Amazon fiyat okuyucuları
- `src/lib/collector.ts`: toplama, kaydetme, bildirim
- `src/lib/ai.ts`: Gemini entegrasyonu (anahtar yoksa şablon metne düşer)
- `supabase/schema.sql`: tablolar ve satır düzeyi güvenlik kuralları
- `extension/`: Chrome eklentisi
- `test/`: birim testleri (`npm test`)

## Hızlı başlangıç (demo modu)

```bash
npm install
npm run dev
```

http://localhost:3000 adresini açın. Supabase bilgisi girilmediği için site **demo modunda**, örnek verilerle çalışır.

## Gerçek kurulum (yaklaşık 20 dakika, hepsi ücretsiz)

### 1. Supabase (veritabanı ve giriş)
1. https://supabase.com adresinde yeni proje açın (bölge: Frankfurt).
2. **SQL Editor** > **New query**: `supabase/schema.sql` dosyasının tamamını yapıştırıp **Run**'a basın.
3. **Authentication** > **URL Configuration**: *Site URL* alanına sitenin adresini (önce `http://localhost:3000`, yayına alınca Vercel adresi) yazın. *Redirect URLs* alanına `http://localhost:3000/**` ve `https://<vercel-adresiniz>/**` ekleyin.
4. **Project Settings** > **API**: URL, anon ve service_role anahtarlarını kopyalayın.

> Daha önce `schema.sql`'i çalıştırdıysanız, yeni sürüm için `supabase/migrations/` klasöründeki dosyaları (002, 003) sırayla bir kez çalıştırın.
>
> Kullanıcı adıyla kayıt için **Authentication** > **Sign In / Providers** > **Email** altında *Confirm email* kapalı, *Allow new users to sign up* açık olmalı.

### 2. Ortam değişkenleri
`.env.example` dosyasını `.env.local` adıyla kopyalayıp doldurun. Gemini anahtarını https://aistudio.google.com/apikey adresinden, Resend anahtarını https://resend.com adresinden alabilirsiniz. İkisi de isteğe bağlıdır.

### 3. Vercel'e yayınlama
1. https://vercel.com adresinde GitHub ile giriş yapın > **Add New Project** > bu repoyu seçin.
2. **Environment Variables** bölümüne `.env.local` içindeki değerleri girin (`NEXT_PUBLIC_SITE_URL` = Vercel adresiniz).
3. **Deploy**. Yayın adresini Supabase'deki Site URL alanına da yazın.

### 4. Zamanlanmış toplayıcı
Trendyol, GitHub'ın ABD'deki sunucularından gelen istekleri 403 ile reddediyor. Bu yüzden iş akışı fiyatları kendisi okumaz; Vercel'deki (Frankfurt) `/api/cron/collect` uç noktasını tetikler.

1. Uzun, rastgele bir metin üretin ve Vercel'e `CRON_SECRET` adıyla ekleyin, ardından **Redeploy** yapın.
2. GitHub reposunda **Settings** > **Secrets and variables** > **Actions** > **Repository secrets** altına iki değer ekleyin:
   - `NEXT_PUBLIC_SITE_URL`: Vercel adresiniz (sonunda `/` olmadan)
   - `CRON_SECRET`: Vercel'dekiyle birebir aynı değer
3. **Actions** sekmesinden "Fiyat toplayıcı" iş akışını **Run workflow** ile bir kez elle çalıştırın. Sonraki çalıştırmalar her 3 saatte bir kendiliğinden yapılır.

GitHub'ın zamanlanmış görevleri düzensiz çalışabildiği için iki yedek tetikleyici daha var:
- **Vercel Cron:** `vercel.json` içinde tanımlı, her sabah 08:30'da (TR) çalışır. Vercel, `CRON_SECRET`'ı isteğe kendisi ekler.
- **cron-job.org (önerilen, her 3 saatte bir):** Ücretsiz bir görev oluşturup adres olarak `https://<site>/api/cron/collect?anahtar=<CRON_SECRET>` girin. cron-job.org özel başlıkları iletmediği için değer adreste gönderilir. Değer servis geçmişinde görünebilir; sızarsa `CRON_SECRET`'ı her yerde yenileyin.

Uç nokta gizli değeri üç yoldan kabul eder: `Authorization: Bearer <değer>`, `X-Cron-Secret: <değer>` başlığı ya da `?anahtar=<değer>`. Yetki hatasında yanıttaki `sebep` alanı sorunun ne olduğunu söyler.

GitHub iş akışının her çalıştırması en fazla 8 tur × 8 ürün = 64 ürün kontrol eder. Hiçbir ürün güncellenemezse iş akışı kırmızı biter; ana sayfadaki "Son fiyat kontrolü" saatinden de toplayıcının çalıştığı görülebilir.

> Vercel de engellenirse toplayıcıyı kendi bilgisayarınızda `npm run collect` ile çalıştırabilirsiniz (bunun için `.env.local` dosyasında Supabase anahtarları gerekir; Windows Görev Zamanlayıcı ile otomatikleştirilebilir).

### 5. Tarayıcı eklentisi
1. `extension/config.js` içindeki adresi Vercel adresinizle değiştirin.
2. Chrome'da `chrome://extensions` > **Geliştirici modu** > **Paketlenmemiş öğe yükle** > `extension` klasörünü seçin.
3. Bir Trendyol veya Amazon ürün sayfası açın; sağ altta rozet görünür.

## Komutlar

| Komut | İş |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm test` | Birim testleri (tespit motoru, okuyucular, bildirim kuralları) |
| `npm run build` | Üretim derlemesi |
| `npm run collect` | Toplayıcıyı elle çalıştırır |
| `npm run typecheck` | TypeScript tip kontrolü |

## Fiyat okuyucu bozulursa
Mağazalar sayfa yapısını değiştirebilir. Ürün sayfasını tarayıcıda açıp **Farklı kaydet** ile `test/fixtures/` klasörüne kaydedin, `test/scrapers.test.ts` dosyasına bir test ekleyin ve `src/lib/scrapers/` altındaki seçicileri test geçene kadar güncelleyin.

## Lisans ve sorumluluk
Eğitim amaçlı bir projedir. Hukuki tavsiye vermez; kararlar yalnızca uygulamanın kaydettiği fiyat geçmişine dayanır.
