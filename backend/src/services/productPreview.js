import * as cheerio from "cheerio";

const FETCH_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;

// many stores serve a bot-check page to clients that don't look like a browser
const FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-SA,en;q=0.9,ar;q=0.8",
};

// isAllowedHost(hostname, allowedDomains)
//   true if hostname equals an allowed domain or is a subdomain of it
//   ("www.amazon.sa" matches "amazon.sa"; "evilamazon.sa" must NOT match)
export function isAllowedHost(hostname, allowedDomains) {
  if (typeof hostname !== "string" || !Array.isArray(allowedDomains)) return false;
  const host = hostname.toLowerCase();
  return allowedDomains.some((domain) => {
    const allowed = String(domain).toLowerCase();
    return host === allowed || host.endsWith("." + allowed);
  });
}

// true for an https URL on an allowed domain
function isAllowedUrl(url, allowedDomains) {
  return url.protocol === "https:" && isAllowedHost(url.hostname, allowedDomains);
}

// fetchPage(url, allowedDomains)
//   checks the starting URL, follows up to MAX_REDIRECTS redirects by hand,
//   checking every hop, and gives up after FETCH_TIMEOUT_MS;
//   returns { html, finalUrl } or null
async function fetchPage(url, allowedDomains) {
  let current;
  try {
    current = new URL(url);
  } catch {
    return null;
  }
  if (!isAllowedUrl(current, allowedDomains)) return null;

  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await fetch(current.href, {
        redirect: "manual",
        signal,
        headers: FETCH_HEADERS,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) return null;

        let next;
        try {
          next = new URL(location, current);
        } catch {
          return null;
        }
        if (!isAllowedUrl(next, allowedDomains)) return null;

        current = next;
        continue;
      }

      if (!res.ok) return null;
      return { html: await res.text(), finalUrl: current.href };
    }

    // more than MAX_REDIRECTS hops
    return null;
  } catch {
    // network error or timeout
    return null;
  }
}

// readJsonLd($)
//   finds the Product in any <script type="application/ld+json">
//   and returns { name, imageUrl, price } or null
function readJsonLd($) {
  const scripts = $('script[type="application/ld+json"]').toArray();

  for (const script of scripts) {
    let data;
    try {
      data = JSON.parse($(script).text());
    } catch {
      continue; // broken JSON is common
    }

    const product = findProduct(data);
    if (!product) continue;

    return {
      name: product.name ?? null,
      imageUrl: pickImage(product.image),
      price: pickPrice(product.offers),
    };
  }

  return null;
}

// the product can be the object itself, inside an array, or inside "@graph"
function findProduct(data) {
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findProduct(item);
      if (found) return found;
    }
    return null;
  }

  if (!data || typeof data !== "object") return null;

  const types = Array.isArray(data["@type"]) ? data["@type"] : [data["@type"]];
  if (types.includes("Product")) return data;

  if (data["@graph"]) return findProduct(data["@graph"]);

  return null;
}

// image can be a string, an array, or an object with url
function pickImage(image) {
  if (!image) return null;
  if (typeof image === "string") return image;
  if (Array.isArray(image)) return pickImage(image[0]);
  if (typeof image === "object") return pickImage(image.url);
  return null;
}

// price lives in offers.price (offers can be an array)
function pickPrice(offers) {
  const offer = Array.isArray(offers) ? offers[0] : offers;
  if (!offer || typeof offer !== "object") return null;
  if (!isSar(offer.priceCurrency)) return null;
  return offer.price ?? null;
}

// prices are shown to the owner as SAR, so a price in any other currency is
// dropped; a missing currency is assumed to be the store's own (SAR)
function isSar(currency) {
  if (currency === undefined || currency === null || currency === "") return true;
  return String(currency).trim().toUpperCase() === "SAR";
}

// readOpenGraph($)
//   og:title, og:image, product:price:amount → { name, imageUrl, price } or null
function readOpenGraph($) {
  const name = $('meta[property="og:title"]').attr("content") ?? null;
  const imageUrl = $('meta[property="og:image"]').attr("content") ?? null;
  const currency = $('meta[property="product:price:currency"]').attr("content");
  const price = isSar(currency)
    ? $('meta[property="product:price:amount"]').attr("content") ?? null
    : null;

  if (name === null && imageUrl === null && price === null) return null;
  return { name, imageUrl, price };
}

// nameFromUrl(url)
//   Amazon-style paths: /Some-Product-Name/dp/B0XXXX → "Some Product Name"
//   returns null when the pattern is not there
function nameFromUrl(url) {
  let pathname;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }

  const match = pathname.match(/\/([^/]+)\/dp\//);
  if (!match) return null;

  let slug = match[1];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // keep the raw slug
  }

  const name = slug.replace(/-+/g, " ").trim();
  return name || null;
}

// keep only a positive number with at most 2 decimals, otherwise null
function cleanPrice(price) {
  if (price === null || price === undefined) return null;
  const text = String(price).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

// only an https URL, otherwise null; protocol-relative ("//cdn...") and
// relative URLs are resolved against the page URL
function cleanImageUrl(imageUrl, pageUrl) {
  if (typeof imageUrl !== "string" || !imageUrl.trim()) return null;
  try {
    const parsed = new URL(imageUrl.trim(), pageUrl);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function cleanName(name) {
  if (typeof name !== "string") return null;
  const trimmed = name.trim();
  return trimmed || null;
}

// a title that is just the store's domain ("Amazon.sa", "www.noon.com")
// is what bot-check / captcha pages show
function isStoreDomainName(name, pageUrl, allowedDomains) {
  const text = name.toLowerCase().replace(/^www\./, "");
  let host = "";
  try {
    host = new URL(pageUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    // ignore
  }
  return text === host || allowedDomains.some((d) => text === String(d).toLowerCase());
}

// previewProduct(url, allowedDomains)
//   returns { name, imageUrl, price, productUrl } or null
//   (null → caller falls back to manual entry)
//   the starting URL must be https on an allowed domain, or this returns null
export async function previewProduct(url, allowedDomains) {
  const page = await fetchPage(url, allowedDomains);
  if (page === null) return null;
  const { html, finalUrl } = page;

  const $ = cheerio.load(html);

  // JSON-LD first, then Open Graph, then the URL (name only)
  const jsonLd = readJsonLd($);
  const openGraph = readOpenGraph($);

  const ogName = cleanName(openGraph?.name);
  const ogImageUrl = cleanImageUrl(openGraph?.imageUrl, finalUrl);
  const ogPrice = cleanPrice(openGraph?.price);

  // a title that is just the store's domain → bot-check page (FR-O2)
  if (!jsonLd && ogName && isStoreDomainName(ogName, finalUrl, allowedDomains)) {
    return null;
  }

  // without JSON-LD, an Open Graph title alone is not enough to call it a product
  const ogIsProduct = ogName !== null && (ogImageUrl !== null || ogPrice !== null);

  const name =
    cleanName(jsonLd?.name) ??
    (ogIsProduct ? ogName : null) ??
    cleanName(nameFromUrl(url));

  // no name at all → bot-check / failed page
  if (!name) return null;

  const price = cleanPrice(jsonLd?.price) ?? ogPrice;
  const imageUrl = cleanImageUrl(jsonLd?.imageUrl, finalUrl) ?? ogImageUrl;

  return { name, imageUrl, price, productUrl: url };
}
