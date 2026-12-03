// Khởi tạo Firebase (web) + nhận push (FCM).
import { initializeApp, getApps } from "firebase/app";
import { getAnalytics, isSupported as isAnalyticsSupported } from "firebase/analytics";
import {
  getMessaging,
  getToken,
  deleteToken,
  onMessage,
  isSupported as isMessagingSupported,
} from "firebase/messaging";
import { Notification as ElNotification } from "element-ui";
import { getIdentityToken } from "@/api/identity";
import { registerDeviceToken, unregisterDeviceToken } from "@/api/notification";

const firebaseConfig = {
  apiKey: "AIzaSyDc-AsecEauPK79l703KigLhJ6B517-Jxs",
  authDomain: "dmcl-super.firebaseapp.com",
  projectId: "dmcl-super",
  storageBucket: "dmcl-super.firebasestorage.app",
  messagingSenderId: "604703525340",
  appId: "1:604703525340:web:1c71444a6ef61ee1616719",
  measurementId: "G-XLJPV0ZPLN",
};

// Web Push certificate (Firebase Console > Cloud Messaging) của project dmcl-super.
// Để trống -> Firebase dùng VAPID key mặc định (giống vue3-push-test, đã nhận push thật từ BE).
// Key tự đặt chỉ chạy nếu đúng là cặp key đang có trong "Web Push certificates" của dmcl-super,
// sai key thì getToken vẫn thành công nhưng FCM không giao được push.
// Key cũ: "BH6gB9voGx8LovDj5iyXuOWKgegWOJhz3Ciki7PyuSMzJFlfdNnhw44xgGozgZI2H0A0LXazvCCBxIRD-7l1CS0"
const VAPID_KEY = "";

// Chỉ hiện các loại thông báo (data._action) này trên web
export const ALLOWED_PUSH_ACTIONS = ["ticket.late_reported"];

// Lưu FCM token đã đăng ký: { token, username, registeredAt }
export const FCM_STORAGE_KEY = "fcm_token";
// Đăng ký lại với server sau mỗi khoảng này dù token không đổi
const REREGISTER_AFTER_MS = 24 * 60 * 60 * 1000;

let app = null;
let analytics = null;
let messaging = null;
let onMessageAttached = false;
let registering = null; // Promise đang chạy, tránh gọi trùng

/**
 * Trạng thái kết nối push cho UI.
 * status: idle | connecting | connected | denied | unsupported | error
 */
const pushState = { status: "idle", error: "", registeredAt: null };
const pushListeners = [];

function setPushState(patch) {
  Object.assign(pushState, patch);
  const snapshot = getPushState();
  pushListeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (e) {
      // bỏ qua
    }
  });
}

export function getPushState() {
  return Object.assign({}, pushState);
}

/** Đăng ký theo dõi trạng thái push. Trả về hàm hủy. */
export function onPushStateChange(fn) {
  pushListeners.push(fn);
  return () => {
    const i = pushListeners.indexOf(fn);
    if (i !== -1) pushListeners.splice(i, 1);
  };
}

/** Quyền thông báo của trình duyệt: granted | denied | default | unsupported */
export function getNotificationPermission() {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

/** Khởi tạo 1 lần (an toàn khi gọi nhiều lần). */
export async function initFirebase() {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  } catch (e) {
    console.error("[Firebase] initializeApp lỗi:", e);
    return null;
  }

  try {
    if (await isAnalyticsSupported()) {
      analytics = analytics || getAnalytics(app);
    }
  } catch (e) {
    console.error("[Firebase] Analytics lỗi:", e);
  }

  return app;
}

export function getFirebaseApp() {
  return app;
}

function readSavedFcm() {
  try {
    const raw = localStorage.getItem(FCM_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function writeSavedFcm(value) {
  try {
    if (value) localStorage.setItem(FCM_STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(FCM_STORAGE_KEY);
  } catch (e) {
    // bỏ qua
  }
}

/** Trả về messaging instance, null nếu trình duyệt/môi trường không hỗ trợ push. */
// Service worker nhận push. Giữ scope mặc định của Firebase để dùng lại SW đã đăng ký trước đó.
const SW_URL = "/firebase-messaging-sw.js";
const SW_SCOPE = "/firebase-cloud-messaging-push-scope";
const SW_ACTIVATE_TIMEOUT_MS = 15000;

/** Chờ registration có SW ở trạng thái activated. */
function waitForActiveWorker(reg) {
  if (reg.active) return Promise.resolve(reg);
  const sw = reg.installing || reg.waiting;
  if (!sw) return Promise.reject(new Error("Không tìm thấy service worker đang cài đặt"));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Service worker kích hoạt quá lâu, hãy tải lại trang"));
    }, SW_ACTIVATE_TIMEOUT_MS);
    sw.addEventListener("statechange", () => {
      if (sw.state === "activated") {
        clearTimeout(timer);
        resolve(reg);
      } else if (sw.state === "redundant") {
        clearTimeout(timer);
        reject(new Error("Cài đặt service worker thất bại"));
      }
    });
  });
}

/** Đăng ký (hoặc lấy lại) service worker và chờ nó active. */
async function getSwRegistration() {
  const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  return waitForActiveWorker(reg);
}

async function getMessagingSafe() {
  if (messaging) return messaging;
  if (!(await initFirebase())) return null;
  try {
    if (!(await isMessagingSupported())) return null;
  } catch (e) {
    return null;
  }
  messaging = getMessaging(app);
  return messaging;
}

/** Hiện thông báo khi tab đang mở (FCM không tự hiện trong trường hợp này). */
function attachForegroundListener(m) {
  if (onMessageAttached) return;
  onMessageAttached = true;
  onMessage(m, (payload) => {
    // [DEBUG] Log mọi push tới khi tab đang mở (kể cả bị lọc) — xoá khi test xong
    console.log("[Push] Nhận:", payload);
    const n = payload.notification || {};
    const d = payload.data || {};
    if (ALLOWED_PUSH_ACTIONS.indexOf(d._action) === -1) {
      console.log("[Push] Bỏ qua vì _action không nằm trong ALLOWED_PUSH_ACTIONS:", d._action);
      return;
    }
    const toast = ElNotification({
      title: n.title || d.title || "Thông báo",
      message: (n.body || d.body || "") + " (bấm để xem chi tiết)",
      type: "info",
      position: "bottom-right",
      duration: 8000,
      onClick: () => {
        toast.close();
        openPushUrl(getPushUrl(d));
      },
    });
  });
  listenPushClicks();
}

/**
 * Đường dẫn mở khi bấm thông báo, theo data._action.
 * GIỮ TRÙNG với hàm pushPath trong public/firebase-messaging-sw.js.
 */
export function getPushUrl(data) {
  const d = data || {};
  if (d.url) return d.url;
  if (d._action === "ticket.late_reported" && d._code) {
    return "/manage/urgent?pbn=" + encodeURIComponent(d._code);
  }
  return "/";
}

/** Chuyển trang trong SPA (không reload). */
export function openPushUrl(url) {
  let path = url || "/";
  try {
    const u = new URL(path, window.location.origin);
    if (u.origin !== window.location.origin) {
      window.open(u.href, "_blank");
      return;
    }
    path = u.pathname + u.search + u.hash;
  } catch (e) {
    // giữ nguyên path
  }
  // import động để tránh vòng import router <-> store <-> utils/firebase
  import("@/router")
    .then(({ default: router }) => router.push(path))
    .catch(() => {}); // NavigationDuplicated / bị guard chặn -> bỏ qua
}

let pushClickChannel = null;
/**
 * Bấm thông báo Windows khi đã có tab mở: SW focus tab rồi báo qua BroadcastChannel,
 * tab đang được focus sẽ chuyển tới trang chi tiết.
 */
function listenPushClicks() {
  if (pushClickChannel || typeof BroadcastChannel === "undefined") return;
  pushClickChannel = new BroadcastChannel("dmcl-push");
  pushClickChannel.onmessage = (e) => {
    const msg = e.data || {};
    if (msg.type !== "open" || !document.hasFocus()) return;
    openPushUrl(msg.url);
  };
}

/**
 * Bật nhận push cho user Identity đang đăng nhập:
 * xin quyền -> lấy FCM token (VAPID) -> POST DeviceToken/Register -> lắng nghe onMessage.
 * Không throw: lỗi ghi console.warn + cập nhật pushState. Trả về FCM token hoặc null.
 * options.force = true: luôn gọi lại DeviceToken/Register (nút "Kết nối lại").
 */
export function registerPush(options) {
  if (registering) return registering;
  registering = doRegisterPush(options || {}).finally(() => {
    registering = null;
  });
  return registering;
}

async function doRegisterPush({ force = false }) {
  try {
    const identity = getIdentityToken();
    if (!identity || !identity.accessToken) {
      setPushState({ status: "idle", error: "", registeredAt: null });
      return null; // chưa đăng nhập Identity
    }

    setPushState({ status: "connecting", error: "" });

    const m = await getMessagingSafe();
    if (!m) {
      // vd: http không phải localhost, trình duyệt cũ
      setPushState({
        status: "unsupported",
        error: "Trình duyệt hoặc trang (cần HTTPS) không hỗ trợ nhận thông báo",
      });
      return null;
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    if (permission !== "granted") {
      console.warn("[Push] Người dùng chưa cho phép hiện thông báo:", permission);
      setPushState({
        status: "denied",
        error:
          permission === "denied"
            ? "Trình duyệt đang chặn thông báo của trang này"
            : "Chưa cấp quyền hiện thông báo",
      });
      return null;
    }

    // Tự đăng ký service worker và chờ active rồi mới getToken (giống vue3-push-test).
    // Để Firebase tự đăng ký thì nó subscribe ngay khi SW còn "installing"
    // -> lỗi "Subscription failed - no active Service Worker".
    const swRegistration = await getSwRegistration();
    const token = await getToken(m, {
      vapidKey: VAPID_KEY || undefined,
      serviceWorkerRegistration: swRegistration,
    });
    if (!token) {
      console.warn("[Push] Không lấy được FCM token");
      setPushState({ status: "error", error: "Không lấy được FCM token" });
      return null;
    }

    attachForegroundListener(m);

    const saved = readSavedFcm();
    const fresh =
      !force &&
      saved &&
      saved.token === token &&
      saved.username === identity.username &&
      Date.now() - new Date(saved.registeredAt).getTime() < REREGISTER_AFTER_MS;
    let registeredAt = fresh ? saved.registeredAt : null;
    if (!fresh) {
      await registerDeviceToken(token);
      registeredAt = new Date().toISOString();
      writeSavedFcm({ token, username: identity.username, registeredAt });
    }
    console.log("[Push] Đã kết nối nhận thông báo");
    setPushState({ status: "connected", error: "", registeredAt });
    return token;
  } catch (e) {
    console.warn("[Push] Bật nhận thông báo lỗi:", e);
    setPushState({ status: "error", error: (e && e.message) || String(e) });
    return null;
  }
}

/**
 * Hiện 1 thông báo thử ngay trên trình duyệt (không qua server)
 * để kiểm tra Windows/trình duyệt có thật sự hiện popup không.
 */
export async function showTestNotification() {
  if (getNotificationPermission() !== "granted") {
    throw new Error("Trình duyệt chưa cho phép hiện thông báo");
  }
  const title = "Thông báo thử";
  const opts = {
    body: "Nếu bạn thấy thông báo này thì trình duyệt đã hiện thông báo OK.",
    icon: "/favicon.ico",
    data: { __dmcl: true },
  };
  // Ưu tiên service worker của Firebase (giống thông báo thật khi tab chạy nền)
  if ("serviceWorker" in navigator) {
    const reg =
      (await navigator.serviceWorker.getRegistration(SW_SCOPE)) ||
      (await navigator.serviceWorker.getRegistration());
    if (reg) {
      await reg.showNotification(title, opts);
      return;
    }
  }
  // eslint-disable-next-line no-new
  new Notification(title, opts);
}

/**
 * Tắt nhận push (gọi TRƯỚC khi xóa token Identity khi đăng xuất).
 * Không throw, tối đa ~4 giây để không làm chậm đăng xuất.
 */
export async function unregisterPush() {
  const saved = readSavedFcm();
  writeSavedFcm(null);
  setPushState({ status: "idle", error: "", registeredAt: null });
  if (!saved || !saved.token) return;

  const work = (async () => {
    try {
      await unregisterDeviceToken(saved.token);
    } catch (e) {
      console.warn("[Push] Unregister lỗi:", e);
    }
    try {
      const m = await getMessagingSafe();
      if (m) await deleteToken(m);
    } catch (e) {
      // bỏ qua
    }
  })();
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
  await Promise.race([work, timeout]);
}
