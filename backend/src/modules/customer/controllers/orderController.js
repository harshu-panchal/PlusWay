import mongoose from "mongoose";
import crypto from "crypto";
import Order from "../../../models/Order.js";
import PendingCheckout, { CHECKOUT_TTL_MS } from "../../../models/PendingCheckout.js";
import Product from "../../../models/Product.js";
import Cart from "../../../models/Cart.js";
import Setting from "../../../models/Setting.js";
import generateInvoice, { invoiceToken, publicBaseUrl } from "../../../utils/generateInvoice.js";
import { computeItemPricingWithLiveDeal } from "../../../services/pricingHelper.js";

const TOTAL_TOLERANCE = 0.5;

const decrementOrderStock = async (orderItems) => {
  for (const item of orderItems) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    if (item.variantColorName && Array.isArray(product.colorVariants)) {
      const variant = product.colorVariants.find(
        (v) =>
          String(v.colorName || "").trim().toLowerCase() ===
          String(item.variantColorName || "").trim().toLowerCase()
      );
      if (variant) {
        variant.countInStock = Math.max(0, (Number(variant.countInStock) || 0) - item.qty);
        const totalVariantStock = product.colorVariants.reduce(
          (sum, v) => sum + (Number(v.countInStock) || 0),
          0
        );
        product.countInStock = totalVariantStock;
        await product.save();
        continue;
      }
    }

    product.countInStock = Math.max(0, (Number(product.countInStock) || 0) - item.qty);
    await product.save();
  }
};

const clearCustomerCart = async (customerId) => {
  const cart = await Cart.findOne({ user: customerId });
  if (cart) {
    cart.items = [];
    await cart.save();
  }
};

/**
 * Recompute item prices server-side (retail, live offer deal, and wholesale
 * tier discounts), validate stock, and apply shipping + tax from Setting.
 */
const buildOrderDraft = async (req) => {
  const { orderItems: requestedItems, shippingAddress, paymentMethod } = req.body;
  const fail = (status, body) => ({ error: { status, body } });

  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return fail(400, { message: "No order items" });
  }

  // Merge duplicate (productId + variantColorName) lines
  const mergedLines = new Map();
  for (const item of requestedItems) {
    const id = String(item?.product ?? "");
    const variantColorName = String(item?.variantColorName || "").trim();
    const qty = Math.floor(Number(item?.qty));
    if (!mongoose.isValidObjectId(id) || !(qty >= 1)) {
      return fail(400, { message: "Invalid order item" });
    }
    const key = `${id}::${variantColorName.toLowerCase()}`;
    const existing = mergedLines.get(key);
    if (existing) {
      existing.qty += qty;
    } else {
      mergedLines.set(key, {
        productId: id,
        variantColorName,
        qty,
        image: item.image || "",
      });
    }
  }

  const productIds = [...new Set([...mergedLines.values()].map((l) => l.productId))];
  const products = await Product.find({
    _id: { $in: productIds },
    status: { $ne: "Draft" },
  });
  const productById = new Map(products.map((p) => [String(p._id), p]));

  const orderItems = [];
  for (const line of mergedLines.values()) {
    const product = productById.get(line.productId);
    if (!product) {
      return fail(400, {
        message: "An item in your cart is no longer available. Please review your cart.",
      });
    }

    const pricing = await computeItemPricingWithLiveDeal(
      product,
      line.variantColorName,
      line.qty
    );

    if (pricing.availableStock < line.qty) {
      return fail(400, {
        message: `Insufficient stock for ${product.name}${pricing.variantColorName ? ` (${pricing.variantColorName})` : ""}. Only ${pricing.availableStock} left.`,
      });
    }

    orderItems.push({
      name: pricing.variantColorName
        ? `${product.name} (${pricing.variantColorName})`
        : product.name,
      qty: line.qty,
      image: line.image || pricing.itemImage,
      price: pricing.unitPrice,
      originalPrice: pricing.retailBasePrice,
      variantColorName: pricing.variantColorName,
      sku: pricing.sku,
      wholesaleApplied: pricing.wholesaleApplied,
      offer:
        pricing.deal && !pricing.wholesaleApplied
          ? {
              offerId: pricing.deal.offerId,
              title: pricing.deal.title,
              discountPercent: pricing.deal.percent,
            }
          : undefined,
      product: product._id,
    });
  }

  const settings = await Setting.findOne().lean();
  const shippingConfig = settings?.shipping || {};
  const standardShippingFee = Number(shippingConfig.standardShippingFee) || 0;
  const freeShippingThreshold = Number(shippingConfig.freeShippingThreshold) || 0;
  const taxPercentage = Number(shippingConfig.taxPercentage) || 0;

  const itemsPrice = orderItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingPrice =
    freeShippingThreshold > 0 && itemsPrice >= freeShippingThreshold ? 0 : standardShippingFee;
  const taxPrice = Math.round(itemsPrice * (taxPercentage / 100) * 100) / 100;
  const totalPrice = itemsPrice + shippingPrice + taxPrice;

  const clientTotal = Number(req.body.totalPrice);
  if (Number.isFinite(clientTotal) && Math.abs(clientTotal - totalPrice) > TOTAL_TOLERANCE) {
    return fail(409, {
      message: "Prices in your cart have changed. Please review the updated total and try again.",
      code: "PRICE_CHANGED",
      totalPrice,
    });
  }

  return {
    draft: {
      orderItems,
      shippingAddress,
      paymentMethod,
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice,
    },
  };
};

// @desc    Price cart & create checkout (PendingCheckout for Razorpay/PayPal, or direct Order for COD)
// @route   POST /api/customer/checkout
// @access  Private
export const createCheckout = async (req, res) => {
  const method = String(req.body.paymentMethod || "").toLowerCase();
  if (!["paypal", "razorpay", "cod"].includes(method)) {
    return res.status(400).json({ message: "Unsupported payment method" });
  }

  const { draft, error } = await buildOrderDraft({
    ...req,
    body: { ...req.body, paymentMethod: method },
  });
  if (error) {
    return res.status(error.status).json(error.body);
  }

  // Cash on Delivery creates the Order directly (unpaid until delivery)
  if (method === "cod") {
    const order = await Order.create({
      orderItems: draft.orderItems,
      customer: req.user._id,
      shippingAddress: draft.shippingAddress,
      paymentMethod: "cod",
      itemsPrice: draft.itemsPrice,
      taxPrice: draft.taxPrice,
      shippingPrice: draft.shippingPrice,
      totalPrice: draft.totalPrice,
      isPaid: false,
      status: "Pending",
    });

    await decrementOrderStock(draft.orderItems);
    await clearCustomerCart(req.user._id);

    return res.status(201).json({
      ...order.toObject(),
      isDirectOrder: true,
    });
  }

  const checkout = await PendingCheckout.create({
    ...draft,
    customer: req.user._id,
    expiresAt: new Date(Date.now() + CHECKOUT_TTL_MS),
  });

  res.status(201).json({
    _id: checkout._id,
    totalPrice: checkout.totalPrice,
    shippingAddress: checkout.shippingAddress,
  });
};

export const loadOwnCheckout = async (req, res) => {
  const checkout = mongoose.isValidObjectId(req.params.id)
    ? await PendingCheckout.findById(req.params.id)
    : null;
  if (!checkout) {
    res.status(404).json({ message: "Checkout not found or expired. Please start again." });
    return null;
  }
  if (checkout.customer.toString() !== req.user._id.toString()) {
    res.status(401).json({ message: "Not authorized for this checkout" });
    return null;
  }
  return checkout;
};

export const finalizeCheckout = async (checkout, { paymentMethod, paymentResult }) => {
  const orderId = new mongoose.Types.ObjectId();
  const claimed = await PendingCheckout.findOneAndUpdate(
    { _id: checkout._id, order: { $exists: false } },
    { $set: { order: orderId } },
    { new: true }
  );
  if (!claimed) {
    const existing = await PendingCheckout.findById(checkout._id);
    return Order.findById(existing.order);
  }

  const order = new Order({
    _id: orderId,
    orderItems: checkout.orderItems,
    customer: checkout.customer,
    shippingAddress: checkout.shippingAddress,
    paymentMethod,
    itemsPrice: checkout.itemsPrice,
    taxPrice: checkout.taxPrice,
    shippingPrice: checkout.shippingPrice,
    totalPrice: checkout.totalPrice,
    isPaid: true,
    paidAt: Date.now(),
    paymentResult,
  });

  let createdOrder;
  try {
    createdOrder = await order.save();
  } catch (err) {
    await PendingCheckout.updateOne({ _id: checkout._id }, { $unset: { order: 1 } });
    throw err;
  }

  await decrementOrderStock(checkout.orderItems);
  await clearCustomerCart(checkout.customer);

  return createdOrder;
};

// @desc    Confirm a PayPal payment and create the order
// @route   POST /api/customer/checkout/:id/paypal/complete
// @access  Private
export const completePaypalCheckout = async (req, res) => {
  const checkout = await loadOwnCheckout(req, res);
  if (!checkout) return;

  const details = req.body || {};
  if (!details.id || details.status !== "COMPLETED") {
    return res.status(400).json({ message: "PayPal payment was not completed" });
  }

  const order = await finalizeCheckout(checkout, {
    paymentMethod: "paypal",
    paymentResult: {
      id: details.id,
      status: details.status,
      update_time: details.update_time,
      email_address: details.payer?.email_address || details.email_address,
    },
  });
  if (!order) {
    return res.status(409).json({
      message: "Your order is still being created. Please check My Orders in a moment.",
    });
  }
  res.status(201).json(order);
};

// @desc    Get order by ID
// @route   GET /api/customer/orders/:id
// @access  Private
export const getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id).populate(
    "customer",
    "name email mobile"
  );

  if (order) {
    if (order.customer._id.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: "Not authorized to view this order" });
    }
    res.json(order);
  } else {
    res.status(404).json({ message: "Order not found" });
  }
};

// @desc    Download invoice (shipping label + tax invoice) for own order
// @route   GET /api/customer/orders/:id/invoice
// @access  Private
export const getOrderInvoice = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Order not found" });
  }
  const order = await Order.findById(req.params.id).populate("customer", "name email mobile");

  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }
  if (order.customer._id.toString() !== req.user._id.toString()) {
    return res.status(401).json({ message: "Not authorized to view this order" });
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename=invoice-${order._id}.pdf`);
  await generateInvoice(order, res, publicBaseUrl(req));
};

// @desc    Update order to paid
// @route   PUT /api/customer/orders/:id/pay
// @access  Private
export const updateOrderToPaid = async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (order) {
    if (order.customer.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: "Not authorized to pay this order" });
    }
    order.isPaid = true;
    order.paidAt = Date.now();
    order.paymentMethod = "paypal";
    order.paymentResult = {
      id: req.body.id,
      status: req.body.status,
      update_time: req.body.update_time,
      email_address: req.body.email_address,
    };

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } else {
    res.status(404).json({ message: "Order not found" });
  }
};

// @desc    Get logged in user orders
// @route   GET /api/customer/orders/myorders
// @access  Private
export const getMyOrders = async (req, res) => {
  const pageSize = Number(req.query.pageSize) || 10;
  const page = Number(req.query.pageNumber) || 1;

  const count = await Order.countDocuments({ customer: req.user._id });
  const orders = await Order.find({ customer: req.user._id })
    .limit(pageSize)
    .skip(pageSize * (page - 1))
    .sort({ createdAt: -1 });

  res.json({ orders, page, pages: Math.ceil(count / pageSize), total: count });
};

// @desc    Download an invoice via the signed link in its QR code
// @route   GET /api/customer/invoice/:id/:token
// @access  Public (token-gated)
export const getInvoiceByToken = async (req, res) => {
  const { id, token } = req.params;
  const expected = mongoose.isValidObjectId(id) ? invoiceToken(id) : "";
  const ok =
    expected.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
  const order = ok ? await Order.findById(id).populate("customer", "name email mobile") : null;
  if (!order) {
    return res.status(404).json({ message: "Invoice not found" });
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename=invoice-${order._id}.pdf`);
  await generateInvoice(order, res, publicBaseUrl(req));
};
