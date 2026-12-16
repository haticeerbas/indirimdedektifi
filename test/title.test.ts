import { describe, expect, it } from "vitest";
import { trendPeriod } from "@/lib/forecast";
import { cleanProductTitle } from "@/lib/title";

describe("ürün adı temizleme", () => {
  it("Trendyol'un '– Fiyatı' ekini siler", () => {
    expect(cleanProductTitle("Embeauty Ultra Siyah Dolgunlaştırıcı Maskara – Hacim ve Uzunluk Etkili - Fiyatı")).toBe(
      "Embeauty Ultra Siyah Dolgunlaştırıcı Maskara – Hacim ve Uzunluk Etkili",
    );
  });

  it("art arda gelen fiyat ve mağaza eklerini siler", () => {
    expect(cleanProductTitle("Örnek Kulaklık X200 - Fiyatı, Yorumları - Trendyol")).toBe("Örnek Kulaklık X200");
    expect(cleanProductTitle("Brother Yazıcı Fiyatları ve Özellikleri")).toBe("Brother Yazıcı");
    expect(cleanProductTitle("Samsung 55 inç TV Fiyatı - n11.com")).toBe("Samsung 55 inç TV");
    expect(cleanProductTitle("Amazon.com.tr: Philips Ütü")).toBe("Philips Ütü");
  });

  it("ürün adının içindeki tireye ve sıradan sözcüklere dokunmaz", () => {
    expect(cleanProductTitle("Logitech MX Master 3S - Grafit")).toBe("Logitech MX Master 3S - Grafit");
    expect(cleanProductTitle("Fiyat Etiketi Makinesi Motex")).toBe("Fiyat Etiketi Makinesi Motex");
  });

  it("boş başlıkta 'Adsız ürün' döndürür", () => {
    expect(cleanProductTitle("")).toBe("Adsız ürün");
    expect(cleanProductTitle(undefined)).toBe("Adsız ürün");
  });
});


describe("tahmin kartındaki eğilim süresi", () => {
  it("iki haftalık veri varsa 'son iki haftadır', yoksa gerçek gün sayısını yazar", () => {
    expect(trendPeriod(14)).toBe("son iki haftadır");
    expect(trendPeriod(9.8)).toBe("son 10 gündür");
    expect(trendPeriod(0.2)).toBe("son 1 gündür");
  });
});
