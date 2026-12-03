// API Notification của SuperApp (token Identity tự gắn qua identityFetch).
import { identityFetch } from "@/api/identity";

// DEV/PRD theo file .env (VUE_APP_NOTIFICATION_BASE_URL); không khai báo => production
const NOTIFICATION_BASE_URL = (
  process.env.VUE_APP_NOTIFICATION_BASE_URL || "https://api.notification.service.dienmaycholon.vn"
).replace(/\/+$/, "");

const PLATFORM_WEB = 1; // 1 = web, 2 = android, 3 = ios

/** Tên thiết bị gửi lên server, vd: "Web - Chrome (Windows)". */
export function getDeviceName() {
  const ua = navigator.userAgent || "";
  let browser = "Trình duyệt";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/OPR\//.test(ua)) browser = "Opera";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Chrome\//.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua)) browser = "Safari";

  let os = "";
  if (/Windows/.test(ua)) os = "Windows";
  else if (/Android/.test(ua)) os = "Android";
  else if (/iPhone|iPad/.test(ua)) os = "iOS";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";

  return "Web - " + browser + (os ? " (" + os + ")" : "");
}

/** POST /App/DeviceToken/Register — gắn FCM token với user của accessToken. */
export async function registerDeviceToken(fcmToken) {
  const res = await identityFetch(NOTIFICATION_BASE_URL + "/App/DeviceToken/Register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      platform: PLATFORM_WEB,
      token: fcmToken,
      name: getDeviceName(),
    }),
  });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch (e) {
    // không phải JSON
  }
  // Có API trả HTTP 200 nhưng báo lỗi trong body -> kiểm tra cả body
  const bodyError =
    body && (body.error || (body.meta && body.meta.success === false));
  if (!res.ok || bodyError) {
    const msg = (body && body.error && body.error.message) || text;
    throw new Error("Register FCM token lỗi HTTP " + res.status + ": " + msg);
  }
  return body;
}

/**
 * /App/DeviceToken/Unregister — tài liệu chưa chốt method
 * (SuperApp dùng DELETE, dmcl-lib dùng POST) nên thử DELETE trước, lỗi 404/405 thì thử POST.
 */
export async function unregisterDeviceToken(fcmToken) {
  const url = NOTIFICATION_BASE_URL + "/App/DeviceToken/Unregister";
  const opts = (method) => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: fcmToken }),
  });
  let res = await identityFetch(url, opts("DELETE"));
  if (res.status === 404 || res.status === 405) {
    res = await identityFetch(url, opts("POST"));
  }
  if (!res.ok) {
    throw new Error("Unregister FCM token lỗi HTTP " + res.status);
  }
  return true;
}
