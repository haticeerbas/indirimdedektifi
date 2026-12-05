import type { CheerioAPI } from "cheerio";
import { parsePrice } from "../price";

export interface JsonLdProduct {
  name?: string;
  brand?: string;
  image?: string;
  category?: string;
  price?: number | null;
  listPrice?: number | null;
  currency?: string;
  inStock?: boolean;
}

type Json = Record<string, unknown>;

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function isProduct(node: Json): boolean {
  return asArray(node["@type"] as string | string[]).some((t) => String(t).toLowerCase() === "product");
}

/** Sayfadaki tüm JSON-LD bloklarını tarar, ilk "Product" düğümünü döndürür. */
export function findJsonLdProduct($: CheerioAPI): JsonLdProduct | null {
  const nodes: Json[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = $(el).contents().text();
    try {
      const data = JSON.parse(text);
      for (const item of asArray(data)) {
        nodes.push(item as Json);
        for (const g of asArray((item as Json)["@graph"] as Json[])) nodes.push(g);
      }
    } catch {
      /* bozuk JSON-LD: yok say */
    }
  });

  const p = nodes.find(isProduct);
  if (!p) return null;

  const offers = asArray(p.offers as Json | Json[]);
  // AggregateOffer ise lowPrice, değilse price
  const offer = offers[0] ?? {};
  const price = parsePrice(offer.price ?? offer.lowPrice);
  // Bazı siteler üstü çizili fiyatı priceSpecification içinde verir
  let listPrice: number | null = null;
  for (const spec of asArray(offer.priceSpecification as Json | Json[])) {
    const type = String(spec.priceType ?? "");
    if (/ListPrice|StrikethroughPrice/i.test(type)) listPrice = parsePrice(spec.price);
  }
  if (!listPrice && offer.highPrice && offers.length === 1 && offer["@type"] !== "AggregateOffer") {
    listPrice = parsePrice(offer.highPrice);
  }

  const brand = p.brand as Json | string | undefined;
  const image = asArray(p.image as string | Json | (string | Json)[])[0];
  return {
    name: typeof p.name === "string" ? p.name : undefined,
    brand: typeof brand === "string" ? brand : (brand?.name as string | undefined),
    image: typeof image === "string" ? image : (image?.url as string | undefined),
    category: typeof p.category === "string" ? p.category : undefined,
    price,
    listPrice,
    currency: (offer.priceCurrency as string) ?? "TRY",
    inStock: offer.availability ? /InStock|LimitedAvailability/i.test(String(offer.availability)) : undefined,
  };
}
