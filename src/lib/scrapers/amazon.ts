import * as cheerio from "cheerio";
import { parsePrice } from "../price";
import type { ScrapedProduct } from "../types";
import { findJsonLdProduct } from "./jsonld";
import { BlockedError, ParseError } from "./errors";

/**
 * Amazon.com.tr ürün sayfasını çözümler.
 * Amazon JSON-LD'yi genellikle vermez; fiyatlar HTML'deki .a-offscreen
 * alanlarından okunur. "Liste fiyatı" / "Önceki fiyat" üstü çizili fiyattır.
 */
export function parseAmazon(html: string, canonicalUrl: string, externalId: string): ScrapedProduct {
  if (/api-services-support@amazon\.com|captchacharacters|Robot Check/i.test(html)) {
    throw new BlockedError("Amazon doğrulama (CAPTCHA) sayfası döndürdü.");
  }
  const $ = cheerio.load(html);
  const ld = findJsonLdProduct($);

  const priceText =
    $("#corePrice_feature_div .priceToPay .a-offscreen").first().text() ||
    $("#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen").first().text() ||
    $("#corePrice_feature_div .a-price .a-offscreen").first().text() ||
    $(".priceToPay .a-offscreen").first().text() ||
    $("#priceblock_dealprice, #priceblock_ourprice").first().text() ||
    $("#apex_desktop .a-price .a-offscreen").first().text();

  const price = parsePrice(priceText) ?? ld?.price ?? null;
  if (!price) throw new ParseError("Amazon sayfasında fiyat bulunamadı (ürün stokta olmayabilir).");

  const listText =
    $(".basisPrice .a-price.a-text-price .a-offscreen").first().text() ||
    $('span.a-price.a-text-price[data-a-strike="true"] .a-offscreen').first().text() ||
    $("#listPrice, #priceblock_listprice").first().text();
  let listPrice = parsePrice(listText) ?? ld?.listPrice ?? null;
  if (listPrice !== null && listPrice <= price) listPrice = null;

  const title = $("#productTitle").text().trim() || ld?.name || $('meta[name="title"]').attr("content") || "Adsız ürün";
  const imageUrl =
    $("#landingImage").attr("data-old-hires") || $("#landingImage").attr("src") || $("#imgBlkFront").attr("src") || ld?.image || null;
  const brand =
    $("#bylineInfo")
      .text()
      .replace(/Marka:|Ziyaret edin:|Mağazasını ziyaret edin|Store/gi, "")
      .trim() ||
    ld?.brand ||
    null;
  const category =
    $("#wayfinding-breadcrumbs_feature_div li:not(.a-breadcrumb-divider) a").last().text().trim() || ld?.category || null;
  const availability = $("#availability").text().toLowerCase();
  const inStock = availability ? !/stokta yok|şu anda mevcut değil|currently unavailable/.test(availability) : true;

  return {
    store: "amazon",
    externalId,
    canonicalUrl,
    title: title.replace(/\s+/g, " ").trim(),
    brand,
    imageUrl,
    category,
    price,
    listPrice,
    currency: "TRY",
    inStock,
  };
}
