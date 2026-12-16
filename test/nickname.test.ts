import { describe, expect, it } from "vitest";
import { displayName, isNicknameEmail, NICK_DOMAIN, nicknameToEmail, normalizeNickname } from "@/lib/nickname";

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
});
