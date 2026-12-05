import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { isAllowedHost, previewProduct } from "../src/services/productPreview.js";

const ALLOWED = ["amazon.sa", "noon.com"];
const realFetch = globalThis.fetch;

// Replaces fetch with fake pages: { "https://...": { status, body, headers } }.
// Any other URL fails like a network error. No real website is contacted.
function fakePages(pages) {
  globalThis.fetch = async (url) => {
    const page = pages[url];
    if (!page) throw new Error("network");
    return new Response(page.body ?? null, { status: page.status ?? 200, headers: page.headers });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

// Wraps a page's <head> content in a minimal HTML document.
function html(head) {
  return `<!DOCTYPE html><html><head>${head}</head><body></body></html>`;
}

test("isAllowedHost accepts the domain and its subdomains only", () => {
  assert.equal(isAllowedHost("amazon.sa", ALLOWED), true);
  assert.equal(isAllowedHost("www.amazon.sa", ALLOWED), true);
  assert.equal(isAllowedHost("AMAZON.SA", ALLOWED), true);

  assert.equal(isAllowedHost("evilamazon.sa", ALLOWED), false);
  assert.equal(isAllowedHost("amazon.sa.evil.com", ALLOWED), false);
  assert.equal(isAllowedHost("localhost", ALLOWED), false);
});

test("reads a product from JSON-LD", async () => {
  const url = "https://www.amazon.sa/Coffee-Machine/dp/B0TEST";
  const product = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Coffee Machine",
    image: "https://m.media-amazon.com/images/coffee.jpg",
    offers: { "@type": "Offer", price: "1299.00", priceCurrency: "SAR" },
  };
  fakePages({
    [url]: { body: html(`<script type="application/ld+json">${JSON.stringify(product)}</script>`) },
  });

  const result = await previewProduct(url, ALLOWED);

  assert.equal(result.name, "Coffee Machine");
  assert.equal(result.imageUrl, "https://m.media-amazon.com/images/coffee.jpg");
  assert.equal(result.price, 1299);
  assert.equal(result.productUrl, url);
});

test("falls back to Open Graph and fixes //cdn image links", async () => {
  const url = "https://www.noon.com/saudi-en/mug/p/N123";
  fakePages({
    [url]: {
      body: html(`
        <meta property="og:title" content="Ceramic Mug">
        <meta property="og:image" content="//cdn.noon.com/m.jpg">
        <meta property="product:price:amount" content="45">
      `),
    },
  });

  const result = await previewProduct(url, ALLOWED);

  assert.equal(result.name, "Ceramic Mug");
  assert.ok(result.imageUrl.startsWith("https://cdn.noon.com"), result.imageUrl);
  assert.equal(result.price, 45);
});

test("treats a captcha page as a failed fetch (null)", async () => {
  const url = "https://www.amazon.sa/x";
  fakePages({
    [url]: { body: html(`<meta property="og:title" content="Amazon.sa">`) },
  });

  assert.equal(await previewProduct(url, ALLOWED), null);
});

test("drops a price in another currency", async () => {
  const url = "https://www.amazon.sa/x";
  const product = {
    "@type": "Product",
    name: "Headphones",
    offers: { price: "99.00", priceCurrency: "USD" },
  };
  fakePages({
    [url]: { body: html(`<script type="application/ld+json">${JSON.stringify(product)}</script>`) },
  });

  const result = await previewProduct(url, ALLOWED);

  assert.equal(result.name, "Headphones");
  assert.equal(result.price, null);
});

test("blocks a redirect to an internal address (null)", async () => {
  const url = "https://www.amazon.sa/x";
  fakePages({
    [url]: { status: 302, headers: { location: "http://169.254.169.254/latest" } },
    // if the redirect were followed, this page would be returned
    "http://169.254.169.254/latest": { body: html(`<meta property="og:title" content="secret">`) },
  });

  assert.equal(await previewProduct(url, ALLOWED), null);
});

test("rejects a link that is not https on an allowed store (null)", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error("network");
  };

  assert.equal(await previewProduct("http://www.amazon.sa/x", ALLOWED), null);
  assert.equal(await previewProduct("https://evil.com/x", ALLOWED), null);
  assert.equal(calls, 0);
});
