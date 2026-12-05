import { validateProductUrl } from "../validators/ownerValidators.js";
import { isAllowedHost, previewProduct } from "../services/productPreview.js";

// TODO: replace with the domains of ACTIVE supported stores once the store model is merged
const TEMP_ALLOWED_DOMAINS = ["amazon.sa", "noon.com", "jarir.com", "extra.com", "ikea.com", "namshi.com", "farfetch.com", "salla.sa"];

const MANUAL_ENTRY_MESSAGE = "We can't auto-fill from this store yet. Enter the details manually.";
const FETCH_FAILED_MESSAGE = "We couldn't read this product page. Enter the details manually.";

// POST /api/products/preview  (FR-O2)
export async function previewProductLink(req, res) {
  const { value, errors } = validateProductUrl(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      data: null,
      message: "Please check the highlighted fields.",
      errors,
    });
  }

  const productUrl = value.url;
  const allowedDomains = TEMP_ALLOWED_DOMAINS;

  if (!isAllowedHost(new URL(productUrl).hostname, allowedDomains)) {
    return res.status(200).json({
      success: true,
      data: { fetched: false, reason: "unsupported", productUrl },
      message: MANUAL_ENTRY_MESSAGE,
    });
  }

  const product = await previewProduct(productUrl, allowedDomains);

  if (product === null) {
    return res.status(200).json({
      success: true,
      data: { fetched: false, reason: "failed", productUrl },
      message: FETCH_FAILED_MESSAGE,
    });
  }

  return res.status(200).json({
    success: true,
    data: { fetched: true, ...product },
    message: "Product details found.",
  });
}
