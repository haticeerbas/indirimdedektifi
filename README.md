# İndirim Dedektifi

> Yapay Zekâ Destekli Kodlama dersi dönem sonu projesi. Ekip: **Hatice ERBAŞ** ve **Arzu ALCA** (Büyük Veri Analistliği).

Bu README, projeyi hiç görmemiş birinin kendi bilgisayarında çalıştırabilmesi için yazıldı. En hızlı yol: **Node.js 22 kurun → `npm install` → `npm run dev` → http://localhost:3000**. Hiçbir anahtar girmeden site örnek verilerle (demo modu) açılır.

## 1. Proje özeti

**Bu indirim gerçek mi?** İndirim Dedektifi; Trendyol, Amazon.com.tr, Hepsiburada ve n11 ürünlerinin fiyatını kaydeden ve mağazanın ilan ettiği indirimi Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği m.14/3'e göre denetleyen bir web uygulaması ve tarayıcı eklentisidir. Yasal referans, indirimden önceki **son 10 günün en düşük fiyatıdır** (1 Ağustos 2026 öncesinde 30 gündü). Sonuç *gerçek / şişirilmiş / sahte* olarak gösterilir; yanıltıcı indirimde Ticaret Bakanlığı'na iletilebilecek bir şikâyet dilekçesi taslağı hazırlanır.

**Canlı adres:** https://indirimdedektifi.vercel.app

### Özellikler

| Özellik | Açıklama |
|---|---|
| Fiyat takibi | Bağlantıyı yapıştırın; fiyat her 3 saatte bir kaydedilir |
| **Sahte indirim tespiti** | İddia edilen indirim, indirimden önceki son 10 günün en düşük fiyatıyla karşılaştırılır: *gerçek / şişirilmiş / sahte* |
| "Önce bindirim sonra indirim" | İndirimden önce yapılan zam ve hiç uygulanmamış liste fiyatı ayrıca işaretlenir |
| Şimdi al mı, bekle mi? | Fiyatın geçmişteki konumu, eğilim ve kampanya takvimine dayalı açıklanabilir tahmin |
| Bildirimler | Hedef fiyat, %3+ düşüş, yanıltıcı indirim, stok bitti / geri geldi, ürün bulunamıyor; eklenti mağazalarında 3 gündür fiyat gelmezse "güncel fiyat alınamıyor". Herkese panelde; ücretsiz e-posta planı nedeniyle e-posta yalnızca doğrulanmış tek adrese gider |
| İki giriş yolu | Herkes e-posta vermeden yalnızca **şifre** belirleyerek hesap açar; kullanıcı adını site üretir (renk + meyve, ör. `pembemuz`), böylece kişisel bilgi girilemez. Şifre değiştirme sayfası var. Ekip e-postaya gelen bağlantıyla girer |
| Hesabımı sil | Panelden tek tıkla kalıcı silme (KVKK m.11); takipler ve bildirimler de silinir |
| Yapay zekâ notu | Gemini, sayısal analizi sade Türkçeyle açıklar (kararı vermez; anahtar yoksa ya da geç kalırsa şablon metin) |
| Şikâyet dilekçesi | Ticaret Bakanlığı'na iletilebilecek taslak, fiyat kanıtıyla |
| Mağazalar arası eşleştirme | Aynı ürünün diğer mağazadaki fiyatı |
| Sahte İndirim Endeksi | Mağaza ve kategori bazında yanıltıcı indirim oranları |
| Tarayıcı eklentisi | Ürün sayfasında "Gerçek indirim: %3" rozeti ([indir](https://indirimdedektifi.vercel.app/eklenti)) |
| Topluluk katkısı | Sunucu isteklerini engelleyen Amazon, Hepsiburada ve n11'de fiyat, kullanıcının kendi ziyaretinde eklentiyle kaydedilir |
| Paylaşım kartı | Ürün bağlantısı paylaşıldığında "İddia %50, gerçek %3" görseli |
| Kısa bağlantılar | Telefondaki Trendyol uygulamasından paylaşılan `ty.gl` bağlantıları çözülür |


## 2. Teknoloji yığını

| Katman | Kullanılan |
|---|---|
| Dil | TypeScript (site, betikler, testler), JavaScript (tarayıcı eklentisi), SQL (şema) |
| Ön yüz ve arka yüz | Next.js 16.5 (App Router, sunucu bileşenleri, API route'ları), React 19, Tailwind CSS 4, Recharts (grafik) |
| Veritabanı ve kimlik doğrulama | Supabase: PostgreSQL + satır düzeyi güvenlik (RLS) + Supabase Auth |
| Fiyat okuma | cheerio (Trendyol sayfası), Chrome eklentisi Manifest V3 (Amazon, Hepsiburada, n11) |
| Yapay zekâ | Google Gemini API, `gemini-3.5-flash-lite` (`@google/genai`): açıklama notu, dilekçe, ürün eşleştirme |
| E-posta | Resend API |
| Doğrulama | zod |
| Test | Vitest, jsdom |
| Barındırma ve zamanlama | Vercel (Frankfurt bölgesi), GitHub Actions, cron-job.org, Vercel Cron |

### Mimari

```
Tarayıcı / eklenti ──► Next.js (Vercel, Frankfurt) ──► Supabase Postgres (RLS)
                          │
                          ├─ Gemini API (not, dilekçe)
                          └─ Resend (e-posta)
cron-job.org (3 saatte bir) ─┐
GitHub Actions (yedek)       ├─► /api/cron/collect ──► Trendyol sayfalarını okur, analiz eder, bildirim yollar
Vercel Cron (her sabah)      ┘
```

| Klasör / dosya | İçerik |
|---|---|
| `src/app/` | Sayfalar ve API uç noktaları |
| `src/lib/detector.ts` | Sahte indirim motoru (deterministik, test edilmiş) |
| `src/lib/forecast.ts` | "Şimdi al mı, bekle mi?" puan modeli |
| `src/lib/scrapers/` | Trendyol ve Amazon fiyat okuyucuları |
| `src/lib/collector.ts` | Toplama, kaydetme, bildirim |
| `src/lib/ai.ts` | Gemini entegrasyonu ve sistem talimatları |
| `src/lib/repo/` | Veri erişimi: `supabase.ts` (gerçek), `demo.ts` (örnek veri) |
| `supabase/` | Şema ve migration dosyaları |
| `extension/` | Chrome eklentisi |
| `scripts/` | Toplayıcı ve eklenti paketleme betikleri |
| `test/` | Birim testleri ve örnek mağaza sayfaları (`test/fixtures/`) |
| `AGENTS.md` | Kodlama ajanı için kural dosyası |
| `docs/GELISTIRME-GUNLUGU.md` | Geliştirme süreci, YZ kullanımı ve karşılaşılan sorunlar |

## 3. Gereksinimler

| Araç | Sürüm | Not |
|---|---|---|
| Node.js | 22 LTS (en az 20.9) | CI'da Node 22 kullanılıyor |
| npm | 10 veya üstü | Node.js ile birlikte gelir |
| Git | Herhangi güncel sürüm | Depoyu klonlamak için |
| Tarayıcı | Chrome, Edge, Brave veya Opera | Eklenti için |
| Supabase hesabı | Ücretsiz plan | Yalnızca gerçek kurulum için; PostgreSQL sürümünü Supabase yönetir |
| Gemini, Resend, Vercel hesapları | Ücretsiz planlar | İsteğe bağlı |

## 4. Kurulum adımları

```bash
git clone https://github.com/haticeerbas/indirimdedektifi.git
cd indirimdedektifi
npm install
```

Zip dosyasından açıyorsanız `git clone` adımını atlayın, klasöre girip `npm install` çalıştırın.

## 5. Ortam değişkenleri

`.env.example` dosyasını `.env.local` adıyla kopyalayın (`cp .env.example .env.local`, Windows'ta `copy .env.example .env.local`) ve doldurun. **Hiçbiri doldurulmazsa site demo modunda çalışır.** `.env.local` git'e eklenmez; gerçek anahtarları asla paylaşmayın.

| Değişken | Ne işe yarar | Nereden alınır |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase projesinin adresi | Supabase > Project Settings > API > Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tarayıcıdan veritabanına erişim (RLS ile sınırlı) | Aynı sayfa: *anon public* ya da *publishable* anahtar |
| `SUPABASE_SERVICE_ROLE_KEY` | Sunucunun toplayıcı ve yönetim işlemleri (**gizli**) | Aynı sayfa: *service_role* ya da *secret* anahtar |
| `NEXT_PUBLIC_SITE_URL` | E-postalardaki ve giriş yönlendirmelerindeki adres | Yerelde `http://localhost:3000`, yayında Vercel adresi |
| `GEMINI_API_KEY` | Yapay zekâ notu, dilekçe, ürün eşleştirme (isteğe bağlı) | https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Kullanılacak Gemini modeli (boşsa `gemini-3.5-flash-lite`) | Değiştirmeniz gerekmez |
| `RESEND_API_KEY` | Bildirim e-postaları (isteğe bağlı) | https://resend.com/api-keys |
| `ALERT_FROM_EMAIL` | E-postaların gönderen adı ve adresi | Alan adınız yoksa `onboarding@resend.dev` kalabilir |
| `CRON_SECRET` | `/api/cron/collect` uç noktasını korur | Kendiniz üretin: uzun, rastgele bir metin |

İsteğe bağlı ileri ayarlar: `COLLECT_LIMIT` (`npm run collect` en fazla kaç ürüne bakar; varsayılan 60), `SCRAPER_USER_AGENT` (fiyat okuyucunun tarayıcı kimliği). Supabase'in yeni anahtar adları da kabul edilir: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.

## 6. Veritabanı kurulumu

1. https://supabase.com adresinde yeni proje açın (bölge: Frankfurt önerilir).
2. **SQL Editor** > **New query**: `supabase/schema.sql` dosyasının tamamını yapıştırıp **Run**'a basın. Bu dosya tüm tabloları, indeksleri ve RLS kurallarını kurar; yeni kurulumda migration çalıştırmanız gerekmez.
3. Eski bir kurulumu güncelliyorsanız `supabase/migrations/` klasöründeki dosyaları numara sırasıyla (002, 003) bir kez çalıştırın.
4. **Authentication** > **URL Configuration**: *Site URL* alanına sitenin adresini, *Redirect URLs* alanına `http://localhost:3000/**` ve `https://<vercel-adresiniz>/**` yazın.
5. Kullanıcı adıyla kayıt için **Authentication** > **Sign In / Providers** > **Email** altında *Confirm email* kapalı, *Allow new users to sign up* açık olmalı.

**Örnek veri:** Ayrı bir seed dosyası yoktur. Supabase bilgisi girilmeden çalıştırıldığında site `src/lib/repo/demo.ts` içindeki örnek ürün ve fiyat geçmişleriyle açılır (gerçek, şişirilmiş ve sahte indirim örnekleri dahil). Gerçek veritabanında veri, ürün takibe alındıkça ve toplayıcı çalıştıkça oluşur.

## 7. Çalıştırma

```bash
npm run dev
```

Uygulama **http://localhost:3000** adresinde açılır. `.env.local` yoksa demo modunda, varsa gerçek Supabase verisiyle çalışır.

Toplayıcıyı (fiyat kontrolü) elle çalıştırmak için: `npm run collect` (`.env.local` içinde Supabase anahtarları gerekir).

**Tarayıcı eklentisi:**
1. `extension/config.js` içindeki adresi kullandığınız siteyle değiştirin (yerelde `http://localhost:3000`).
2. Chrome'da `chrome://extensions` > **Geliştirici modu** > **Paketlenmemiş öğe yükle** > `extension` klasörünü seçin.
3. Trendyol, Amazon.com.tr, Hepsiburada ya da n11'de bir ürün açın; sağ altta rozet görünür. Hazır paket canlı sitede: https://indirimdedektifi.vercel.app/eklenti

## 8. Build / derleme

```bash
npm run build   # üretim derlemesi (önce eklenti zip'i public/ altına paketlenir)
npm start       # derlenmiş sürümü http://localhost:3000 adresinde çalıştırır
```

Ek kontroller: `npm run typecheck` (TypeScript), `npm run lint` (ESLint).

## 9. Deploy

Proje **Vercel**'de yayında (Frankfurt bölgesi; Trendyol yurt dışı sunuculara farklı sayfa döndürdüğü için): https://indirimdedektifi.vercel.app

1. https://vercel.com adresinde GitHub ile giriş yapın > **Add New Project** > bu repoyu seçin.
2. **Environment Variables** bölümüne 5. adımdaki değerleri girin (`NEXT_PUBLIC_SITE_URL` = Vercel adresiniz).
3. **Deploy**. `main` dalına her birleştirmede site kendiliğinden yeniden yayınlanır. Yayın adresini Supabase'deki *Site URL* alanına da yazın.

### Zamanlanmış toplayıcı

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

## 10. Test

```bash
npm test
```

Vitest ile 98 birim testi çalışır (10 test dosyası): Türkçe fiyat biçimleri, bağlantı temizleme ve kısa bağlantılar, mağaza okuyucuları (`test/fixtures/` içindeki kayıtlı sayfalarla), sahte indirim algoritması ve 10 günlük yasal pencere, tahmin, bildirim kuralları, eklenti, kullanıcı adı, eski veri uyarısı ve şikâyet dilekçesi. Her PR'da GitHub Actions testleri ve derlemeyi otomatik çalıştırır (`.github/workflows/ci.yml`).

### Fiyat okuyucu bozulursa
Mağazalar sayfa yapısını değiştirebilir. Ürün sayfasını tarayıcıda açıp **Farklı kaydet** ile `test/fixtures/` klasörüne kaydedin, `test/scrapers.test.ts` dosyasına bir test ekleyin ve `src/lib/scrapers/` altındaki seçicileri test geçene kadar güncelleyin.

## 11. Bilinen sorunlar ve kısıtlar

- **Fiyatı yalnızca kontrol ettiğimiz anlarda görürüz.** Trendyol 3 saatte bir kontrol edilir; birkaç saat süren bir fiyat değişikliği kaçabilir.
- **Yeni üründe ilk 7 gün karar yok.** Takibe alınmadan önceki fiyatları bilmediğimiz için karar, indirimden önce en az 7 günlük kayıt gerektirir. Takibe alındığında zaten indirimde olan ürün o indirim boyunca karar almaz.
- **Amazon, Hepsiburada ve n11 sunucu isteklerini engelliyor.** Bot korumasını aşmıyoruz; bu mağazalarda fiyat yalnızca eklentili ziyaretlerde kaydedilir. Ziyaret seyrekse geçmişte boşluk olur; 3 gün fiyat gelmezse uyarı gösterilir.
- **Telefonda eklenti yok.** Mobil tarayıcılar eklenti desteklemediği için telefondan yalnızca Trendyol ürünü eklenebilir.
- **E-posta tek adrese gider.** Resend'in ücretsiz planı alan adı doğrulanmadan yalnızca hesap sahibine gönderir; diğer kullanıcılar bildirimleri panelde görür.
- **Kullanıcı adı hesaplarında şifre sıfırlanamaz.** E-posta bağlı olmadığı için şifreyi unutan yeni hesap açar.
- **Gemini ücretsiz kotası dolabilir.** Kota dolunca 10 dakika şablon metin kullanılır; kararlar etkilenmez.
- **Topluluk verisi kötüye kullanılabilir.** Gelen fiyatlar doğrulanır (tekrar ve aşırı sapma reddedilir) ama sahte gönderim tamamen engellenemez; ürün sayfasında eklentiden gelen kayıtlar belirtilir.
- **Kuponlar ve kişiye özel fiyatlar görünmez.** Yalnızca herkese gösterilen fiyat kaydedilir.
- **Mağaza kullanım koşulları** otomatik veri toplamayı kısıtlayabilir; yalnızca herkese açık fiyat, düşük sıklıkta okunur.
- **Mağazalar sayfa yapısını değiştirirse** fiyat okuma geçici olarak bozulabilir (yukarıdaki "Fiyat okuyucu bozulursa" bölümü).

## 12. Ekip ve iş bölümü

| Üye | Rol | Üstlendiği görevler |
|---|---|---|
| **Hatice ERBAŞ** (Büyük Veri Analistliği) | Veri toplama ve tespit motoru | Trendyol ve Amazon fiyat okuyucuları; sahte indirim algoritması ve testleri; zamanlanmış toplayıcı (cron-job.org, Vercel Cron, GitHub Actions) ve veritabanı |
| **Arzu ALCA** (Büyük Veri Analistliği) | Analiz, endeks ve arayüz | Sahte İndirim Endeksi ve veri görselleştirme; "Şimdi al mı, bekle mi?" tahmin modeli; arayüz, e-posta bildirimleri ve tarayıcı eklentisi |

Kod, yapay zekâ kodlama ajanıyla (Claude) yazıldı; her değişiklik ayrı dalda PR olarak açıldı, otomatik testlerden geçti ve ekip onayıyla birleştirildi. Ajanın uyduğu kurallar `AGENTS.md`'de, ürün içindeki Gemini sistem talimatları `src/lib/ai.ts`'de, süreç ve YZ hataları `docs/GELISTIRME-GUNLUGU.md`'de.

## Lisans ve sorumluluk

Eğitim amaçlı bir projedir. Hukuki tavsiye vermez; kararlar yalnızca uygulamanın kaydettiği fiyat geçmişine dayanır.
