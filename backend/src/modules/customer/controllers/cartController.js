import asyncHandler from "../../../middleware/asyncHandler.js";
import Cart from "../../../models/Cart.js";
import Product from "../../../models/Product.js";
import { attachDeals } from "../../../services/offerPricing.js";
import { findColorVariant } from "../../../services/pricingHelper.js";

const withDeals = async (cart) => {
  const plain = cart.toObject();
  const products = await attachDeals(
    plain.items.map((item) => item.product).filter(Boolean)
  );
  const byId = new Map(products.map((p) => [String(p._id), p]));
  plain.items = plain.items
    .filter((item) => item.product)
    .map((item) => ({
      ...item,
      variantColorName: item.variantColorName || "",
      product: byId.get(String(item.product._id)),
    }));
  return plain;
};

const resolveStockLimit = (product, variantColorName = "") => {
  const variant = findColorVariant(product, variantColorName);
  if (variant && variant.countInStock !== undefined && variant.countInStock !== null) {
    return Number(variant.countInStock) || 0;
  }
  return Number(product.countInStock) || 0;
};

const matchesCartItem = (item, itemId, variantColorName) => {
  if (item._id && item._id.toString() === itemId) return true;
  if (item.product.toString() !== itemId) return false;
  if (variantColorName !== undefined) {
    return (
      String(item.variantColorName || "").trim().toLowerCase() ===
      String(variantColorName || "").trim().toLowerCase()
    );
  }
  return true;
};

// @desc    Get current user's cart
// @route   GET /api/customer/cart
// @access  Private
export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
  if (!cart) {
    return res.json({ items: [] });
  }
  res.json(await withDeals(cart));
});

// @desc    Add item to cart
// @route   POST /api/customer/cart
// @access  Private
export const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1, variantColorName = "" } = req.body;
  const qtyNum = Math.max(1, Math.floor(Number(quantity) || 1));

  const product = await Product.findById(productId);
  if (!product || product.status === "Draft") {
    res.status(404);
    throw new Error("Product not found");
  }

  const normalizedVariant = String(variantColorName || "").trim();
  const maxStock = resolveStockLimit(product, normalizedVariant);

  let cart = await Cart.findOne({ user: req.user._id });

  if (cart) {
    const itemIndex = cart.items.findIndex(
      (item) =>
        item.product.toString() === productId &&
        String(item.variantColorName || "").trim().toLowerCase() ===
          normalizedVariant.toLowerCase()
    );

    const currentQtyInCart = itemIndex > -1 ? cart.items[itemIndex].quantity : 0;
    const totalRequestedQty = currentQtyInCart + qtyNum;

    if (totalRequestedQty > maxStock) {
      res.status(400);
      throw new Error(
        `Only ${maxStock} items in stock. You already have ${currentQtyInCart} in cart.`
      );
    }

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity = totalRequestedQty;
    } else {
      cart.items.push({
        product: productId,
        variantColorName: normalizedVariant,
        quantity: qtyNum,
      });
    }
  } else {
    if (qtyNum > maxStock) {
      res.status(400);
      throw new Error(`Only ${maxStock} items in stock.`);
    }
    cart = new Cart({
      user: req.user._id,
      items: [
        {
          product: productId,
          variantColorName: normalizedVariant,
          quantity: qtyNum,
        },
      ],
    });
  }

  await cart.save();
  await cart.populate("items.product");
  res.status(201).json(await withDeals(cart));
});

// @desc    Update cart item quantity
// @route   PUT /api/customer/cart/:itemId
// @access  Private
export const updateCartItem = asyncHandler(async (req, res) => {
  const { quantity, variantColorName } = req.body;
  const { itemId } = req.params;

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    res.status(404);
    throw new Error("Cart not found");
  }

  const itemIndex = cart.items.findIndex((item) =>
    matchesCartItem(item, itemId, variantColorName)
  );

  if (itemIndex === -1) {
    res.status(404);
    throw new Error("Item not found in cart");
  }

  const qtyNum = Math.floor(Number(quantity) || 0);
  if (qtyNum > 0) {
    const targetItem = cart.items[itemIndex];
    const product = await Product.findById(targetItem.product);
    if (product) {
      const maxStock = resolveStockLimit(product, targetItem.variantColorName);
      if (qtyNum > maxStock) {
        res.status(400);
        throw new Error(`Only ${maxStock} items in stock`);
      }
    }
    cart.items[itemIndex].quantity = qtyNum;
  } else {
    cart.items.splice(itemIndex, 1);
  }

  await cart.save();
  await cart.populate("items.product");
  res.json(await withDeals(cart));
});

// @desc    Remove item from cart
// @route   DELETE /api/customer/cart/:itemId
// @access  Private
export const removeCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const variantColorName = req.query.variantColorName;

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    res.status(404);
    throw new Error("Cart not found");
  }

  cart.items = cart.items.filter(
    (item) => !matchesCartItem(item, itemId, variantColorName)
  );

  await cart.save();
  await cart.populate("items.product");
  res.json(await withDeals(cart));
});

// @desc    Clear cart
// @route   DELETE /api/customer/cart
// @access  Private
export const clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (cart) {
    cart.items = [];
    await cart.save();
  }
  res.json({ message: "Cart cleared" });
});
