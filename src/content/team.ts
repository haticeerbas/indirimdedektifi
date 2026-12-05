// "Ekibimiz" sayfasının içeriği. Rolleri ve fotoğrafları buradan düzenleyebilirsiniz.
// Fotoğraf eklemek için görseli public/ekip/ klasörüne koyup `photo: "/ekip/dosya.jpg"` yazın.

export interface Member {
  name: string;
  department: string;
  role: string;
  responsibilities: string[];
  photo?: string;
}

export const COURSE = "Yapay Zekâ Destekli Kodlama — Dönem Sonu Projesi";

export const TEAM: Member[] = [
  {
    name: "Hatice ERBAŞ",
    department: "Büyük Veri Analistliği",
    role: "Veri toplama ve tespit motoru",
    responsibilities: [
      "Trendyol ve Amazon fiyat okuyucuları",
      "Sahte indirim algoritması ve testleri",
      "Zamanlanmış toplayıcı (GitHub Actions) ve veritabanı",
    ],
  },
  {
    name: "Arzu ALCA",
    department: "Büyük Veri Analistliği",
    role: "Analiz, endeks ve arayüz",
    responsibilities: [
      "Sahte İndirim Endeksi ve veri görselleştirme",
      "\"Şimdi al mı, bekle mi?\" tahmin modeli",
      "Arayüz, e-posta bildirimleri ve tarayıcı eklentisi",
    ],
  },
];
