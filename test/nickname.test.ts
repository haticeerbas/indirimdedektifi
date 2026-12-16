import { describe, expect, it } from "vitest";
import { displayName, isNicknameEmail, NICK_DOMAIN, nicknameToEmail, normalizeNickname, passwordChangeError, looksPersonal, randomNickname, COLORS, FRUITS, NICK_MAX } from "@/lib/nickname";

describe("kullanıcı adıyla giriş", () => {
  it("kullanıcı adını küçük harfe ve Türkçe karakterleri İngilizce karşılığına çevirir", () => {
    expect(normalizeNickname("  Şükrü.Öz ")).toBe("sukru.oz");
    expect(normalizeNickname("IŞIL_2026")).toBe("isil_2026");
  });

  it("geçersiz kullanıcı adlarını reddeder", () => {
    expect(normalizeNickname("ab")).toBeNull(); // çok kısa
    expect(normalizeNickname("a".repeat(21))).toBeNull(); // çok uzun
    expect(normalizeNickname("ali veli")).toBeNull(); // boşluk
    expect(normalizeNickname("ali@veli")).toBeNull(); // e-posta işareti
    expect(normalizeNickname(".ali")).toBeNull(); // noktayla başlıyor
    expect(normalizeNickname("ali..veli")).toBeNull(); // art arda işaret
  });

  it("kullanıcı adını projenin alt alan adında bir adrese çevirir ve geri tanır", () => {
    const email = nicknameToEmail("arzu");
    expect(email).toBe(`arzu@${NICK_DOMAIN}`);
    expect(isNicknameEmail(email)).toBe(true);
    expect(isNicknameEmail("hatice_erbas@anadolu.edu.tr")).toBe(false);
    expect(isNicknameEmail(null)).toBe(false);
  });

  it("panelde kullanıcı adı hesabında adı, diğerlerinde e-postayı gösterir", () => {
    expect(displayName(nicknameToEmail("hoca"))).toBe("hoca");
    expect(displayName("hatice_erbas@anadolu.edu.tr")).toBe("hatice_erbas@anadolu.edu.tr");
  });

  it("şifre değiştirme formunu denetler", () => {
    expect(passwordChangeError("eskisifre1", "yenisifre1", "yenisifre1")).toBeNull();
    expect(passwordChangeError("", "yenisifre1", "yenisifre1")).toBe("eksik");
    expect(passwordChangeError("eskisifre1", "kisa", "kisa")).toBe("kisa");
    expect(passwordChangeError("eskisifre1", "yenisifre1", "yenisifre2")).toBe("eslesmiyor");
    expect(passwordChangeError("aynisifre1", "aynisifre1", "aynisifre1")).toBe("ayni");
  });

  it("telefon ya da kimlik numarası gibi görünen kullanıcı adlarını yakalar", () => {
    expect(looksPersonal("05321234567")).toBe(true);
    expect(looksPersonal("ali12345678901")).toBe(true);
    expect(looksPersonal("kirmizikalem42")).toBe(false);
    expect(looksPersonal("ogrenci2026")).toBe(false);
  });

  it("rastgele kullanıcı adı: önce renk + meyve, alınmışsa sonuna 4 haneli sayı", () => {
    const pick = (...values: number[]) => () => values.shift() ?? 0;
    expect(randomNickname(pick(0, 0), 0)).toBe(`${COLORS[0]}${FRUITS[0]}`); // "pembemuz"
    expect(randomNickname(pick(0, 0, 3821), 1)).toBe(`${COLORS[0]}${FRUITS[0]}4821`);
  });

  it("üretilebilecek her ad geçerli, en fazla 20 karakter ve kişisel bilgiye benzemiyor", () => {
    for (let c = 0; c < COLORS.length; c++) {
      for (let f = 0; f < FRUITS.length; f++) {
        for (const attempt of [0, 1]) {
          const nick = randomNickname(((n: number) => (n === COLORS.length ? c : n === FRUITS.length ? f : 8999)) as (n: number) => number, attempt);
          expect(nick.length).toBeLessThanOrEqual(NICK_MAX);
          expect(normalizeNickname(nick)).toBe(nick);
          expect(looksPersonal(nick)).toBe(false);
        }
      }
    }
  });
});
