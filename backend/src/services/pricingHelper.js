import { applyDealPercent, getDealForProduct } from "./offerPricing.js";

/**
 * Resolve the matching colorVariant on a product (if variantColorName is supplied).
 */
export const findColorVariant = (product, variantColorName = "") => {
  if (!product || !variantColorName) return null;
  const target = String(variantColorName).trim().toLowerCase();
  if (!target) return null;
  return (product.colorVariants || []).find(
    (v) => String(v.colorName || "").trim().toLowerCase() === target
  ) || null;
};

/**
 * Compute effective INR unit price for a product/variant at a given quantity,
 * factoring in live offer deals AND wholesale tier pricing (`wholesalePrice`
 * when `qty >= wholesaleMinQty`).
 */
export const computeItemPricing = (product, variantColorName = "", qty = 1, deal = null) => {
  const variant = findColorVariant(product, variantColorName);
  const quantity = Math.max(1, Math.floor(Number(qty) || 1));

  const retailBasePrice =
    variant && Number(variant.price) > 0
      ? Number(variant.price)
      : Number(product.price) || 0;

  const dealPrice =
    deal && Number(deal.percent) > 0
      ? applyDealPercent(retailBasePrice, deal.percent)
      : null;

  const wsPrice =
    variant && Number(variant.wholesalePrice) > 0
      ? Number(variant.wholesalePrice)
      : Number(product.wholesalePrice) || 0;

  const wsMinQty =
    variant && Number(variant.wholesaleMinQty) > 0
      ? Number(variant.wholesaleMinQty)
      : Number(product.wholesaleMinQty) || 0;

  const qualifiesWholesale = wsPrice > 0 && wsMinQty > 0 && quantity >= wsMinQty;

  let unitPrice = dealPrice !== null ? dealPrice : retailBasePrice;
  let wholesaleApplied = false;

  if (qualifiesWholesale) {
    if (dealPrice !== null) {
      if (wsPrice <= dealPrice) {
        unitPrice = wsPrice;
        wholesaleApplied = true;
      }
    } else {
      unitPrice = wsPrice;
      wholesaleApplied = true;
    }
  }

  const availableStock =
    variant && variant.countInStock !== undefined && variant.countInStock !== null
      ? Number(variant.countInStock)
      : Number(product.countInStock) || 0;

  const itemImage =
    (variant?.images && variant.images[0]) ||
    (product.images && product.images[0]) ||
    "sample.jpg";

  return {
    variant,
    retailBasePrice,
    dealPrice,
    wholesalePrice: wsPrice,
    wholesaleMinQty: wsMinQty,
    qualifiesWholesale,
    wholesaleApplied,
    unitPrice,
    availableStock,
    itemImage,
    sku: variant?.sku || product.code || "",
    variantColorName: variant?.colorName || (variantColorName ? String(variantColorName).trim() : ""),
  };
};

export const computeItemPricingWithLiveDeal = async (product, variantColorName = "", qty = 1) => {
  const deal = await getDealForProduct(product);
  const pricing = computeItemPricing(product, variantColorName, qty, deal);
  return { ...pricing, deal };
};
