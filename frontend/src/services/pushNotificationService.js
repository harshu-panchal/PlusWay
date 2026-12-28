import { messaging, getToken, onMessage } from "../firebase";
import { API_BASE_URL } from "../config/api";

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
let swRegistrationPromise = null;
let foregroundHandlerBound = false;
let pushInitializationPromise = null;

async function registerServiceWorker() {
  if (swRegistrationPromise) return swRegistrationPromise;
  if ("serviceWorker" in navigator) {
    swRegistrationPromise = (async () => {
      return await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    })().catch((error) => {
      swRegistrationPromise = null;
      throw error;
    });
    return swRegistrationPromise;
  }
  throw new Error("Service Workers are not supported");
}

async function requestNotificationPermission() {
  if ("Notification" in window) {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }
  return false;
}

async function getFCMToken() {
  try {
    if (!messaging) return null;
    const registration = await registerServiceWorker();
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch (error) {
    console.error("Error getting FCM token:", error);
    return null;
  }
}

async function registerFCMToken(forceUpdate = false) {
  try {
    const savedToken = localStorage.getItem("fcm_token_web");
    if (savedToken && !forceUpdate) return savedToken;

    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) return null;

    const token = await getFCMToken();
    if (!token) return null;

    const userInfoRaw = localStorage.getItem("userInfo");
    const userInfo = userInfoRaw ? JSON.parse(userInfoRaw) : null;
    const adminToken = localStorage.getItem("adminToken");
    const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
    const authToken = isAdminRoute ? (adminToken || userInfo?.token) : (userInfo?.token || adminToken);
    if (!authToken) return null;

    const response = await fetch(`${API_BASE_URL}/api/fcm-tokens/save`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ fcmtoken: token, platform: "web" }),
    });

    if (response.ok) {
      localStorage.setItem("fcm_token_web", token);
      return token;
    }
    return null;
  } catch (error) {
    console.error("Error registering FCM token:", error);
    return null;
  }
}

async function removeFCMToken() {
  try {
    const token = localStorage.getItem("fcm_token_web");
    if (!token) return;

    const userInfoRaw = localStorage.getItem("userInfo");
    const userInfo = userInfoRaw ? JSON.parse(userInfoRaw) : null;
    const adminToken = localStorage.getItem("adminToken");
    const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
    const authToken = isAdminRoute ? (adminToken || userInfo?.token) : (userInfo?.token || adminToken);
    if (!authToken) return;

    await fetch(`${API_BASE_URL}/api/fcm-tokens/remove`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ fcmtoken: token, platform: "web" }),
    });

    localStorage.removeItem("fcm_token_web");
  } catch (error) {
    console.error("Error removing FCM token:", error);
  }
}

function setupForegroundNotificationHandler(handler) {
  if (foregroundHandlerBound || !messaging) return;
  foregroundHandlerBound = true;
  onMessage(messaging, (payload) => {
    if ("Notification" in window && Notification.permission === "granted" && payload?.notification) {
      new Notification(payload.notification.title, {
        body: payload.notification.body,
        icon: payload.notification.icon || "/vite.svg",
        data: payload.data,
      });
    }
    if (handler) handler(payload);
  });
}

async function initializePushNotifications() {
  if (pushInitializationPromise) return pushInitializationPromise;
  pushInitializationPromise = (async () => {
    try {
      if ("serviceWorker" in navigator) {
        await registerServiceWorker();
      }
    } catch (error) {
      console.error("Error initializing push notifications:", error);
    } finally {
      pushInitializationPromise = null;
    }
  })();
  return pushInitializationPromise;
}

export {
  initializePushNotifications,
  registerFCMToken,
  removeFCMToken,
  setupForegroundNotificationHandler,
  requestNotificationPermission,
};
