import React, { createContext, useContext, useEffect, useState } from "react";
import axios from "axios";
import { API_ENDPOINTS } from "../config/api";

const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  general: {
    siteName: "Mobehub Store",
    siteTagline: "Your trusted mobile spare parts & accessories partner",
    siteLogoUrl: "",
  },
  header: {
    showOffersLink: true,
  },
  contact: {
    supportPhone: "+91 98701 62128",
    whatsappNumber: "919870162128",
    supportEmail: "mobhub@gmail.com",
    officeAddress: "Mumbai, Maharashtra, India",
  },
  social: {
    facebookUrl: "",
    twitterUrl: "",
    instagramUrl: "",
    youtubeUrl: "",
  },
  shipping: {
    standardShippingFee: 0,
    freeShippingThreshold: 0,
    estimatedDelivery: "3-5 Business Days",
    taxPercentage: 0,
  },
  seo: {
    metaTitle: "Mobehub Store | Genuine Mobile Spare Parts & Accessories Online",
    metaDescription: "Buy genuine mobile spare parts and accessories at best prices.",
    keywords: "mobile spare parts, lcd screen, battery, mobehub",
    searchIndexing: true,
  },
  productSidebar: {
    needHelp: { title: "Need help?", description: "Call us on +91 98701 62128" },
    freeShipping: { title: "Free Shipping", description: "All India Free Shipping with Express Delivery" },
    guarantee: { title: "Mobehub Guarantee", description: "100% Refund if you do not get your shipment within time" },
    paymentProtection: { title: "Payment Protection", description: "Secure Payments & Easy Returns" },
  },
};

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(API_ENDPOINTS.GET_SETTINGS)
      .then(({ data }) => {
        setSettings((prev) => ({
          ...prev,
          ...data,
          general: { ...prev.general, ...data.general },
          header: { ...prev.header, ...data.header },
          contact: { ...prev.contact, ...data.contact },
          social: { ...prev.social, ...data.social },
          shipping: { ...prev.shipping, ...data.shipping },
          seo: { ...prev.seo, ...data.seo },
          productSidebar: { ...prev.productSidebar, ...data.productSidebar },
        }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
