import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import axios from "axios";
import { API_ENDPOINTS } from "../../../config/api";
import { useCountryPricing } from "../../../contexts/CountryPricingContext";

export const CartContext = createContext();

const findVariant = (product, variantColorName = "") => {
  if (!product || !variantColorName || !Array.isArray(product.colorVariants)) return null;
  const target = String(variantColorName).trim().toLowerCase();
  return (
    product.colorVariants.find(
      (v) => String(v.colorName || "").trim().toLowerCase() === target
    ) || null
  );
};

// Compute exact INR unit price matching backend services/pricingHelper.js
const computeInrUnitPrice = (product, variant, quantity) => {
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const retailBase =
    variant && Number(variant.price) > 0
      ? Number(variant.price)
      : Number(product.price) || 0;

  const dealPercent = Number(product?.deal?.percent) || 0;
  const dealPrice =
    dealPercent > 0 ? Math.max(0, Math.round(retailBase * (1 - dealPercent / 100))) : null;

  const wsPrice =
    variant && Number(variant.wholesalePrice) > 0
      ? Number(variant.wholesalePrice)
      : Number(product.wholesalePrice) || 0;
  const wsMinQty =
    variant && Number(variant.wholesaleMinQty) > 0
      ? Number(variant.wholesaleMinQty)
      : Number(product.wholesaleMinQty) || 0;

  const qualifiesWholesale = wsPrice > 0 && wsMinQty > 0 && qty >= wsMinQty;

  let unitPrice = dealPrice !== null ? dealPrice : retailBase;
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

  return { unitPrice, retailBase, wholesaleApplied, wsPrice, wsMinQty };
};

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const { getPriceForCountry } = useCountryPricing();

  const getToken = () => {
    const userInfo = localStorage.getItem("userInfo");
    return userInfo ? JSON.parse(userInfo).token : null;
  };

  const getConfig = () => {
    const token = getToken();
    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const fetchCart = async () => {
    const token = getToken();
    if (!token) {
      setCartItems([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await axios.get(API_ENDPOINTS.CART, getConfig());
      const formattedItems = (data.items || [])
        .filter((item) => item.product)
        .map((item) => {
          const product = item.product;
          const variant = findVariant(product, item.variantColorName);
          const { unitPrice, retailBase, wholesaleApplied, wsPrice, wsMinQty } =
            computeInrUnitPrice(product, variant, item.quantity);

          return {
            ...product,
            cartItemId: item._id,
            variantColorName: variant?.colorName || item.variantColorName || "",
            selectedVariant: variant,
            price: unitPrice,
            originalPrice: retailBase,
            wholesaleApplied,
            effectiveWholesalePrice: wsPrice,
            effectiveWholesaleMinQty: wsMinQty,
            quantity: item.quantity,
            image:
              (variant?.images && variant.images[0]) ||
              product.image ||
              (product.images && product.images[0]) ||
              "",
          };
        });
      setCartItems(formattedItems);
    } catch (error) {
      console.error("Error fetching cart:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const addToCart = async (product, quantity = 1, variantColorName = "") => {
    const token = getToken();
    if (!token) {
      alert("Please login to add items to cart");
      return false;
    }

    try {
      await axios.post(
        API_ENDPOINTS.CART,
        {
          productId: product._id,
          quantity,
          variantColorName: variantColorName || product?.selectedVariantName || "",
        },
        getConfig()
      );
      await fetchCart();
      alert("Item added to cart!");
      return true;
    } catch (error) {
      console.error("Error adding to cart:", error);
      alert(error?.response?.data?.message || "Failed to add to cart");
      return false;
    }
  };

  const removeFromCart = async (itemIdOrProductId, variantColorName) => {
    try {
      const url = variantColorName !== undefined
        ? `${API_ENDPOINTS.CART_ITEM(itemIdOrProductId)}?variantColorName=${encodeURIComponent(variantColorName)}`
        : API_ENDPOINTS.CART_ITEM(itemIdOrProductId);
      await axios.delete(url, getConfig());
      await fetchCart();
    } catch (error) {
      console.error("Error removing from cart:", error);
    }
  };

  const updateQuantity = async (itemIdOrProductId, quantity, variantColorName) => {
    if (quantity < 1) return;
    try {
      await axios.put(
        API_ENDPOINTS.CART_ITEM(itemIdOrProductId),
        {
          quantity,
          ...(variantColorName !== undefined ? { variantColorName } : {}),
        },
        getConfig()
      );
      await fetchCart();
    } catch (error) {
      console.error("Error updating quantity:", error);
      if (error?.response?.data?.message) {
        alert(error.response.data.message);
      }
    }
  };

  const clearCart = async () => {
    try {
      await axios.delete(API_ENDPOINTS.CART, getConfig());
      await fetchCart();
    } catch (error) {
      console.error("Error clearing cart:", error);
    }
  };

  const safeCartItems = useMemo(
    () => (Array.isArray(cartItems) ? cartItems : []),
    [cartItems]
  );

  const pricedCartItems = useMemo(
    () =>
      safeCartItems.map((item) => {
        const pricing = getPriceForCountry(
          item,
          item.selectedVariant || null,
          item.quantity
        );
        return {
          ...item,
          displayPrice: pricing.price,
          displayOriginalPrice: pricing.priceBeforeDeal,
          currencySymbol: pricing.currencySymbol,
          currencyCode: pricing.currencyCode,
          wholesaleApplied: item.wholesaleApplied || pricing.wholesaleApplied,
        };
      }),
    [safeCartItems, getPriceForCountry]
  );

  const cartTotal = safeCartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = safeCartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems: pricedCartItems,
        loading,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartTotal,
        cartCount,
        fetchCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
