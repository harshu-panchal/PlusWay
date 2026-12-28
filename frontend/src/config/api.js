import axios from "axios";

const rawEnvUrl =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "";

export const API_BASE_URL = rawEnvUrl
  ? rawEnvUrl.replace(/\/api\/?$/, "").replace(/\/$/, "")
  : (import.meta.env.DEV ? "" : "http://localhost:5000");

export const getApiUrl = (path) => {
  const cleanPath = path.startsWith("/") ? path.slice(1) : path;
  return `${API_BASE_URL}/${cleanPath}`;
};

export const API_ENDPOINTS = {
  // Customer Auth
  CUSTOMER_LOGIN: `${API_BASE_URL}/api/customer/login`,
  CUSTOMER_REGISTER: `${API_BASE_URL}/api/customer/register`,
  CUSTOMER_PROFILE: `${API_BASE_URL}/api/customer/profile`,
  DELETE_ACCOUNT: `${API_BASE_URL}/api/customer/account`,
  CUSTOMER_SEND_OTP: `${API_BASE_URL}/api/customer/send-otp`,
  CUSTOMER_VERIFY_OTP: `${API_BASE_URL}/api/customer/verify-otp`,

  // Products
  PRODUCTS: `${API_BASE_URL}/api/customer/products`,
  PRODUCT_DETAIL: (id) => `${API_BASE_URL}/api/customer/products/${id}`,
  CREATE_REVIEW: (id) => `${API_BASE_URL}/api/customer/products/${id}/reviews`,
  SEARCH: `${API_BASE_URL}/api/customer/search`,

  // Geo & Currency
  GEO_COUNTRY: `${API_BASE_URL}/api/customer/geo/country`,
  EXCHANGE_RATES: `${API_BASE_URL}/api/customer/exchange-rates`,

  // Brands & Models
  BRANDS: `${API_BASE_URL}/api/customer/brands`,
  MODELS: `${API_BASE_URL}/api/customer/models`,

  // Home
  BANNERS: `${API_BASE_URL}/api/customer/banners`,
  OFFERS: `${API_BASE_URL}/api/customer/offers`,
  OFFER_DETAIL: (slug) => `${API_BASE_URL}/api/customer/offers/${encodeURIComponent(slug)}`,
  HOME_SECTIONS: `${API_BASE_URL}/api/customer/home-sections`,

  // Orders & Checkout
  CHECKOUT: `${API_BASE_URL}/api/customer/checkout`,
  CHECKOUT_PAYPAL_COMPLETE: (id) => `${API_BASE_URL}/api/customer/checkout/${id}/paypal/complete`,
  CHECKOUT_RAZORPAY_CREATE: (id) => `${API_BASE_URL}/api/customer/checkout/${id}/razorpay`,
  CHECKOUT_RAZORPAY_VERIFY: (id) => `${API_BASE_URL}/api/customer/checkout/${id}/razorpay/verify`,
  MY_ORDERS: `${API_BASE_URL}/api/customer/orders/myorders`,
  MY_REVIEWS: `${API_BASE_URL}/api/customer/reviews`,
  ORDER_DETAIL: (id) => `${API_BASE_URL}/api/customer/orders/${id}`,
  ORDER_INVOICE: (id) => `${API_BASE_URL}/api/customer/orders/${id}/invoice`,
  ORDER_PAY: (id) => `${API_BASE_URL}/api/customer/orders/${id}/pay`,
  RAZORPAY_CREATE_ORDER: (id) => `${API_BASE_URL}/api/customer/orders/${id}/razorpay`,
  RAZORPAY_VERIFY: (id) => `${API_BASE_URL}/api/customer/orders/${id}/razorpay/verify`,

  // Config & Settings
  PAYPAL_CONFIG: `${API_BASE_URL}/api/config/paypal`,
  GET_SETTINGS: `${API_BASE_URL}/api/settings`,
  UPDATE_SETTINGS: `${API_BASE_URL}/api/settings`,

  // Cart
  CART: `${API_BASE_URL}/api/customer/cart`,
  CART_ITEM: (id) => `${API_BASE_URL}/api/customer/cart/${id}`,

  // Leads & Form Submissions
  CREATE_LEAD: `${API_BASE_URL}/api/customer/leads`,
  CREATE_FORM_SUBMISSION: `${API_BASE_URL}/api/customer/form-submissions`,

  // Addresses
  ADDRESSES: `${API_BASE_URL}/api/customer/addresses`,
  ADDRESS_DETAIL: (id) => `${API_BASE_URL}/api/customer/addresses/${id}`,
  ADDRESS_DEFAULT: (id) => `${API_BASE_URL}/api/customer/addresses/${id}/default`,

  // Admin Auth
  ADMIN_LOGIN: `${API_BASE_URL}/api/admin/login`,

  // Admin Dashboard & Reports
  ADMIN_DASHBOARD_STATS: `${API_BASE_URL}/api/admin/dashboard-stats`,
  ADMIN_REPORTS_STATS: `${API_BASE_URL}/api/admin/reports-stats`,
  ADMIN_WALLET_STATS: `${API_BASE_URL}/api/admin/wallet-stats`,
  ADMIN_WALLET_TRANSACTIONS: `${API_BASE_URL}/api/admin/wallet-transactions`,
  ADMIN_NOTIFICATION_COUNTS: `${API_BASE_URL}/api/admin/notification-counts`,

  // Admin Products
  ADMIN_PRODUCTS: `${API_BASE_URL}/api/admin/products`,
  ADMIN_PRODUCT_DETAIL: (id) => `${API_BASE_URL}/api/admin/products/${id}`,
  ADMIN_PRODUCT_STOCK: (id) => `${API_BASE_URL}/api/admin/products/${id}/stock`,

  // Admin Categories & Brands
  ADMIN_CATEGORIES: `${API_BASE_URL}/api/admin/categories`,
  ADMIN_CATEGORY_DETAIL: (id) => `${API_BASE_URL}/api/admin/categories/${id}`,
  ADMIN_BRANDS: `${API_BASE_URL}/api/admin/brands`,
  ADMIN_BRAND_DETAIL: (id) => `${API_BASE_URL}/api/admin/brands/${id}`,

  // Admin Models
  ADMIN_MODELS: `${API_BASE_URL}/api/admin/models`,
  ADMIN_MODEL_DETAIL: (id) => `${API_BASE_URL}/api/admin/models/${id}`,

  // Bulk Upload
  ADMIN_PRODUCTS_BULK_UPLOAD: `${API_BASE_URL}/api/admin/products/bulk-upload`,
  ADMIN_PRODUCTS_BULK_DELETE: `${API_BASE_URL}/api/admin/products/bulk`,
  ADMIN_PRODUCTS_BACKUP: `${API_BASE_URL}/api/admin/products/export`,
  ADMIN_PRODUCTS_BULK_PRICE_UPDATE: `${API_BASE_URL}/api/admin/products/bulk-update-price`,
  ADMIN_PRODUCTS_BULK_PRICE_TEMPLATE: `${API_BASE_URL}/api/admin/products/bulk-price-template`,
  ADMIN_PRODUCTS_BULK_UPDATE: `${API_BASE_URL}/api/admin/products/bulk-update`,
  ADMIN_PRODUCTS_BULK_UPDATE_TEMPLATE: `${API_BASE_URL}/api/admin/products/bulk-update-template`,
  ADMIN_PRODUCTS_BACKFILL_VARIANT_SKUS: `${API_BASE_URL}/api/admin/products/backfill-variant-skus`,
  ADMIN_MODELS_BULK_UPLOAD: `${API_BASE_URL}/api/admin/models/bulk-upload`,
  ADMIN_MODELS_BULK_DELETE: `${API_BASE_URL}/api/admin/models/bulk`,

  // Admin Orders
  ADMIN_ORDERS: `${API_BASE_URL}/api/admin/orders`,
  ADMIN_ORDER_DETAIL: (id) => `${API_BASE_URL}/api/admin/orders/${id}`,
  ADMIN_ORDER_STATUS: (id) => `${API_BASE_URL}/api/admin/orders/${id}/status`,
  ADMIN_ORDER_INVOICE: (id) => `${API_BASE_URL}/api/admin/orders/${id}/invoice`,

  // Admin Leads
  ADMIN_LEADS: `${API_BASE_URL}/api/admin/leads`,
  ADMIN_LEAD_DETAIL: (id) => `${API_BASE_URL}/api/admin/leads/${id}`,

  // Admin Customers
  ADMIN_CUSTOMERS: `${API_BASE_URL}/api/admin/customers`,
  ADMIN_CUSTOMERS_EXPORT: `${API_BASE_URL}/api/admin/customers/export`,
  ADMIN_CUSTOMER_DETAIL: (id) => `${API_BASE_URL}/api/admin/customers/${id}`,

  // Admin Banners & Offers
  ADMIN_BANNERS: `${API_BASE_URL}/api/admin/banners`,
  ADMIN_BANNER_DETAIL: (id) => `${API_BASE_URL}/api/admin/banners/${id}`,
  ADMIN_OFFERS: `${API_BASE_URL}/api/admin/offers`,
  ADMIN_OFFER_DETAIL: (id) => `${API_BASE_URL}/api/admin/offers/${id}`,

  // Admin Home Sections
  ADMIN_HOME_SECTIONS: `${API_BASE_URL}/api/admin/home-sections`,
  ADMIN_HOME_SECTION_DETAIL: (id) => `${API_BASE_URL}/api/admin/home-sections/${id}`,

  // Admin Reviews
  ADMIN_REVIEWS: `${API_BASE_URL}/api/admin/reviews`,
  ADMIN_REVIEW_DETAIL: (id) => `${API_BASE_URL}/api/admin/reviews/${id}`,

  // Admin Tickets & Form Submissions
  ADMIN_TICKETS: `${API_BASE_URL}/api/admin/tickets`,
  ADMIN_TICKET_DETAIL: (id) => `${API_BASE_URL}/api/admin/tickets/${id}`,
  ADMIN_FORM_SUBMISSIONS: `${API_BASE_URL}/api/admin/form-submissions`,
  ADMIN_FORM_SUBMISSION_DETAIL: (id) => `${API_BASE_URL}/api/admin/form-submissions/${id}`,

  // Customer Categories
  CUSTOMER_CATEGORIES: `${API_BASE_URL}/api/customer/categories`,

  // Translation API
  TRANSLATE: `${API_BASE_URL}/api/v1/translate`,
  TRANSLATE_BATCH: `${API_BASE_URL}/api/v1/translate/batch`,
  TRANSLATE_OBJECT: `${API_BASE_URL}/api/v1/translate/object`,
  TRANSLATE_STATS: `${API_BASE_URL}/api/v1/translate/stats`,
};

// Clear stale/expired auth tokens automatically on 401 responses
if (typeof window !== "undefined" && !window.__mobehubAuthInterceptorBound) {
  window.__mobehubAuthInterceptorBound = true;
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401) {
        const reqUrl = String(error?.config?.url || "");
        if (reqUrl.includes("/api/admin/") && !reqUrl.includes("/api/admin/login")) {
          localStorage.removeItem("adminToken");
          localStorage.removeItem("adminInfo");
          if (
            window.location.pathname.startsWith("/admin") &&
            window.location.pathname !== "/admin/login"
          ) {
            window.location.replace("/admin/login");
          }
        } else if (
          reqUrl.includes("/api/customer/") &&
          !reqUrl.includes("/login") &&
          !reqUrl.includes("/register") &&
          !reqUrl.includes("/send-otp") &&
          !reqUrl.includes("/verify-otp")
        ) {
          localStorage.removeItem("userInfo");
          localStorage.removeItem("token");
        }
      }
      return Promise.reject(error);
    }
  );
}

export default API_BASE_URL;
