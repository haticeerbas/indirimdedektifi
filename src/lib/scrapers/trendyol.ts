import * as cheerio from "cheerio";
import { parsePrice } from "../price";
import type { ScrapedProduct } from "../types";
import { findJsonLdProduct } from "./jsonld";
import { ParseError } from "./errors";

/**
 * Trendyol ürün sayfasını çözümler.
 *
 * Sırayla üç kaynağa bakar (biri değişirse diğeri devreye girer):
 *  1. Sayfaya gömülü ürün durumu (window.__PRODUCT_DETAIL_APP_INITIAL_STATE__)
 *     -> satış fiyatı + üstü çizili orijinal fiyat buradan gelir.
 *  2. schema.org JSON-LD "Product" bloğu.
 *  3. Open Graph / meta etiketleri.
 *
 * Not: Trendyol sayfa yapısını zaman zaman değiştirir. Okuma başarısız olursa
 * test/fixtures klasörüne güncel bir sayfa kaydedip testleri güncelleyin.
 */
export function parseTrendyol(html: string, canonicalUrl: string, externalId: string): ScrapedProduct {
  const $ = cheerio.load(html);
  const state = extractEmbeddedState(html);
  const ld = findJsonLdProduct($);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- sayfaya gömülü, şeması belgesiz JSON
  const sp = state?.product as Record<string, any> | undefined;
  const price =
    parsePrice(sp?.price?.sellingPrice?.value) ??
    parsePrice(sp?.price?.discountedPrice?.value) ??
    regexNumber(html, /"sellingPrice"\s*:\s*\{[^{}]*?"value"\s*:\s*([\d.]+)/) ??
    ld?.price ??
    parsePrice($('meta[property="product:price:amount"]').attr("content")) ??
    parsePrice($(".prc-dsc").first().text());

  if (!price) throw new ParseError("Trendyol sayfasında fiyat bulunamadı.");

  let listPrice =
    parsePrice(sp?.price?.originalPrice?.value) ??
    regexNumber(html, /"originalPrice"\s*:\s*\{[^{}]*?"value"\s*:\s*([\d.]+)/) ??
    ld?.listPrice ??
    parsePrice($(".prc-org").first().text());
  if (listPrice !== null && listPrice <= price) listPrice = null; // indirim iddiası yok

  const title =
    (sp?.name as string) ?? ld?.name ?? $('meta[property="og:title"]').attr("content") ?? $("h1").first().text().trim();
  const rawImage: string | undefined =
    (Array.isArray(sp?.images) ? sp.images[0] : undefined) ?? ld?.image ?? $('meta[property="og:image"]').attr("content");
  const imageUrl = rawImage ? (rawImage.startsWith("http") ? rawImage : `https://cdn.dsmcdn.com${rawImage}`) : null;

  const inStock =
    typeof sp?.hasStock === "boolean" ? sp.hasStock : typeof sp?.inStock === "boolean" ? sp.inStock : (ld?.inStock ?? true);

  return {
    store: "trendyol",
    externalId,
    canonicalUrl,
    title: cleanTitle(title),
    brand: (sp?.brand?.name as string) ?? ld?.brand ?? null,
    imageUrl,
    category: (sp?.category?.name as string) ?? ld?.category ?? null,
    price,
    listPrice,
    currency: "TRY",
    inStock,
  };
}

function cleanTitle(t: string | undefined): string {
  return (t ?? "Adsız ürün").replace(/\s*-\s*Trendyol\s*$/i, "").replace(/\s+/g, " ").trim();
}

function regexNumber(html: string, re: RegExp): number | null {
  const m = html.match(re);
  return m ? parsePrice(Number(m[1])) : null;
}

/** `window.__PRODUCT_DETAIL_APP_INITIAL_STATE__ = {...};` içindeki JSON'u süslü parantez sayarak çıkarır. */
export function extractEmbeddedState(html: string): Record<string, unknown> | null {
  const marker = "__PRODUCT_DETAIL_APP_INITIAL_STATE__";
  const at = html.indexOf(marker);
  if (at === -1) return null;
  const start = html.indexOf("{", at);
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
