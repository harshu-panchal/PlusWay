import React, { createContext, useContext, useEffect, useState } from "react";
import { API_ENDPOINTS } from "../config/api";

const CountryPricingContext = createContext(null);

const INDIA_DEFAULT = {
  countryCode: "IN",
  countryName: "India",
  currencyCode: "INR",
  currencySymbol: "₹",
};

const SESSION_KEY_COUNTRY = "pw_countryInfo";
const SESSION_KEY_RATES = "pw_exchangeRates";
const SESSION_KEY_EXPIRES = "pw_sessionExpires";
const SESSION_TTL_MS = 60 * 60 * 1000;

export const CountryPricingProvider = ({ children }) => {
  const [countryInfo, setCountryInfo] = useState(INDIA_DEFAULT);
  const [exchangeRates, setExchangeRates] = useState({ INR: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initPricing = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const urlCountry = urlParams.get("country");

      try {
        const cachedCountry = sessionStorage.getItem(SESSION_KEY_COUNTRY);
        const cachedRates = sessionStorage.getItem(SESSION_KEY_RATES);
        const expires = Number(sessionStorage.getItem(SESSION_KEY_EXPIRES) || 0);

        if (urlCountry) {
          const [ratesRes, geoRes] = await Promise.all([
            fetch(API_ENDPOINTS.EXCHANGE_RATES),
            fetch(`${API_ENDPOINTS.GEO_COUNTRY}?country=${encodeURIComponent(urlCountry)}`),
          ]);
          const rData = ratesRes.ok ? await ratesRes.json() : { rates: { INR: 1 } };
          const geo = geoRes.ok ? await geoRes.json() : INDIA_DEFAULT;
          const rates = rData.rates || { INR: 1 };

          setCountryInfo(geo);
          setExchangeRates(rates);
          sessionStorage.setItem(SESSION_KEY_COUNTRY, JSON.stringify(geo));
          sessionStorage.setItem(SESSION_KEY_RATES, JSON.stringify(rates));
          sessionStorage.setItem(SESSION_KEY_EXPIRES, String(Date.now() + SESSION_TTL_MS));
          setLoading(false);
          return;
        }

        if (cachedCountry && cachedRates && Date.now() < expires) {
          setCountryInfo(JSON.parse(cachedCountry));
          setExchangeRates(JSON.parse(cachedRates));
          setLoading(false);
          return;
        }
      } catch (_) {}

      try {
        const [geoRes, ratesRes] = await Promise.all([
          fetch(API_ENDPOINTS.GEO_COUNTRY),
          fetch(API_ENDPOINTS.EXCHANGE_RATES),
        ]);

        const geo = geoRes.ok ? await geoRes.json() : INDIA_DEFAULT;
        const rData = ratesRes.ok ? await ratesRes.json() : { rates: { INR: 1 } };
        const rates = rData.rates || { INR: 1 };

        setCountryInfo(geo);
        setExchangeRates(rates);

        try {
          sessionStorage.setItem(SESSION_KEY_COUNTRY, JSON.stringify(geo));
          sessionStorage.setItem(SESSION_KEY_RATES, JSON.stringify(rates));
          sessionStorage.setItem(SESSION_KEY_EXPIRES, String(Date.now() + SESSION_TTL_MS));
        } catch (_) {}
      } catch (err) {
        console.warn("[CountryPricing] Failed to fetch geo/rates, using India default:", err.message);
      } finally {
        setLoading(false);
      }
    };

    initPricing();
  }, []);

  const convertFromINR = (inrAmount) => {
    if (!inrAmount) return 0;
    const rate = exchangeRates[countryInfo.currencyCode] || 1;
    return parseFloat((inrAmount * rate).toFixed(2));
  };

  const formatPrice = (amount) => {
    if (amount === undefined || amount === null) return "0";
    const value = Number(amount);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    });
  };

  const getBasePriceForCountry = (product, variant = null) => {
    const code = countryInfo?.countryCode || "IN";
    const sym = countryInfo?.currencySymbol || "₹";
    const cur = countryInfo?.currencyCode || "INR";
    const name = countryInfo?.countryName || "India";
    const isIndia = cur === "INR";

    if (variant && Array.isArray(variant.countryPricing) && variant.countryPricing.length > 0) {
      const vOverride = variant.countryPricing.find(
        (cp) => cp.countryCode?.toUpperCase() === code.toUpperCase()
      );
      if (vOverride) {
        return {
          price: vOverride.price ?? 0,
          mrp: vOverride.mrp ?? 0,
          wholesalePrice: vOverride.wholesalePrice ?? 0,
          wholesaleMinQty: vOverride.wholesaleMinQty ?? (variant.wholesaleMinQty || product?.wholesaleMinQty || 10),
          currencySymbol: vOverride.currencySymbol || sym,
          currencyCode: vOverride.currencyCode || cur,
          countryName: name,
          isConverted: false,
          isOverride: true,
        };
      }
    }

    if (product && Array.isArray(product.countryPricing) && product.countryPricing.length > 0) {
      const pOverride = product.countryPricing.find(
        (cp) => cp.countryCode?.toUpperCase() === code.toUpperCase()
      );
      if (pOverride) {
        return {
          price: pOverride.price ?? 0,
          mrp: pOverride.mrp ?? 0,
          wholesalePrice: pOverride.wholesalePrice ?? 0,
          wholesaleMinQty: pOverride.wholesaleMinQty ?? (product.wholesaleMinQty || 10),
          currencySymbol: pOverride.currencySymbol || sym,
          currencyCode: pOverride.currencyCode || cur,
          countryName: name,
          isConverted: false,
          isOverride: true,
        };
      }
    }

    const source = variant || product || {};
    const basePrice = (source.price != null ? source.price : product?.price) ?? 0;
    const baseMrp = (source.mrp != null ? source.mrp : product?.mrp) ?? 0;
    const baseWsPrice =
      (variant && Number(variant.wholesalePrice) > 0
        ? variant.wholesalePrice
        : product?.wholesalePrice) || 0;
    const baseWsMinQty =
      (variant && Number(variant.wholesaleMinQty) > 0
        ? variant.wholesaleMinQty
        : product?.wholesaleMinQty) || 10;

    if (isIndia) {
      return {
        price: basePrice,
        mrp: baseMrp,
        wholesalePrice: baseWsPrice,
        wholesaleMinQty: baseWsMinQty,
        currencySymbol: "₹",
        currencyCode: "INR",
        countryName: "India",
        isConverted: false,
        isOverride: false,
      };
    }

    return {
      price: convertFromINR(basePrice),
      mrp: convertFromINR(baseMrp),
      wholesalePrice: convertFromINR(baseWsPrice),
      wholesaleMinQty: baseWsMinQty,
      currencySymbol: sym,
      currencyCode: cur,
      countryName: name,
      isConverted: true,
      isOverride: false,
    };
  };

  /**
   * Effective pricing for display & cart/checkout, combining:
   *  - Variant / Product country override or INR conversion
   *  - Live offer deal percentage
   *  - Active wholesale tier pricing when quantity >= wholesaleMinQty
   */
  const getPriceForCountry = (product, variant = null, quantity = 1) => {
    const base = getBasePriceForCountry(product, variant);
    const deal = product?.deal;
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));

    const dealPrice =
      deal && deal.percent > 0
        ? base.currencyCode === "INR"
          ? Math.round(base.price * (1 - deal.percent / 100))
          : parseFloat((base.price * (1 - deal.percent / 100)).toFixed(2))
        : null;

    const qualifiesWholesale =
      base.wholesalePrice > 0 && base.wholesaleMinQty > 0 && qty >= base.wholesaleMinQty;

    let price = dealPrice !== null ? dealPrice : base.price;
    let wholesaleApplied = false;

    if (qualifiesWholesale) {
      if (dealPrice !== null) {
        if (base.wholesalePrice <= dealPrice) {
          price = base.wholesalePrice;
          wholesaleApplied = true;
        }
      } else {
        price = base.wholesalePrice;
        wholesaleApplied = true;
      }
    }

    return {
      ...base,
      price,
      retailPrice: base.price,
      priceBeforeDeal: base.price,
      mrp: Math.max(base.mrp || 0, base.price),
      deal: deal && deal.percent > 0 ? deal : null,
      wholesaleApplied,
      qualifiesWholesale,
    };
  };

  return (
    <CountryPricingContext.Provider
      value={{
        countryInfo,
        exchangeRates,
        loading,
        getPriceForCountry,
        convertFromINR,
        formatPrice,
      }}
    >
      {children}
    </CountryPricingContext.Provider>
  );
};

export const useCountryPricing = () => {
  const ctx = useContext(CountryPricingContext);
  if (!ctx) throw new Error("useCountryPricing must be used inside <CountryPricingProvider>");
  return ctx;
};

export default CountryPricingContext;
