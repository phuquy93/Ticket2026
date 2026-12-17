/* Service worker nhận push FCM khi tab đóng / chạy nền.
 * Phải nằm ở root web (/firebase-messaging-sw.js). Config phải trùng src/utils/firebase.js.
 */

// Bấm vào thông báo -> focus tab web đang mở, chưa có thì mở web.
// Đặt trước importScripts để chạy trước handler của Firebase.
// (Firebase chỉ mở trang khi payload có fcmOptions.link / click_action; không có thì bấm vào không làm gì.)
// Đường dẫn mở khi bấm thông báo, theo data._action.
// GIỮ TRÙNG với getPushUrl trong src/utils/firebase.js.
// n = { title, body } của thông báo: dự phòng khi data BE gửi không có _action / _code.
function pushPath(d, n) {
  d = d || {};
  n = n || {};
  if (d.url) return d.url;
  var text = (n.title || d.title || "") + " " + (n.body || d.body || "");
  var isLate = d._action === "ticket.late_reported" || /giao trễ/i.test(text);
  if (!isLate) return "/";
  var code = d._code || d.code || d.pbn || d._pbn || "";
  if (!code) {
    // "Phiếu giao trễ H01826116800. Lý do: ..." -> H01826116800
    var m = text.match(/giao trễ\s+([A-Za-z]*\d[A-Za-z0-9-]*[A-Za-z0-9])/i);
    code = m ? m[1] : "";
  }
  code = String(code).trim();
  return code ? "/manage/urgent?pbn=" + encodeURIComponent(code) : "/";
}

// Báo tab đang mở chuyển trang (trang nghe ở listenPushClicks trong src/utils/firebase.js)
var pushChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("dmcl-push") : null;

self.addEventListener("notificationclick", function (event) {
  var data = (event.notification && event.notification.data) || {};
  var fcm = data.FCM_MSG; // thông báo do Firebase tự hiện (payload có "notification")
  if (!data.__dmcl && !fcm) return; // không phải thông báo push của mình
  var shown = { title: event.notification.title, body: event.notification.body };
  var path = fcm ? pushPath(fcm.data, fcm.notification || shown) : (data.url || "/");
  // [DEBUG] xem ở DevTools > Application > Service workers > Inspect
  console.log("[Push SW] Bấm thông báo:", { fcm: fcm, shown: shown, path: path });
  // Có link BE gửi (fcmOptions.link / click_action) mà mình không tự tính được trang chi tiết
  // -> để Firebase mở link đó. Tính được (vd. phiếu giao trễ có _code) thì luôn mở trang của mình.
  if (fcm && path === "/" && ((fcm.fcmOptions && fcm.fcmOptions.link) ||
      (fcm.notification && fcm.notification.click_action))) {
    return;
  }
  event.stopImmediatePropagation(); // không cho handler của Firebase chạy nữa
  event.notification.close();
  var url = new URL(path, self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      var mine = list.filter(function (c) {
        return c.url.indexOf(self.location.origin) === 0 && "focus" in c;
      });
      if (!mine.length) return clients.openWindow(url);
      // Ưu tiên tab đang được focus, không có thì lấy tab đầu tiên
      var target = mine.filter(function (c) { return c.focused; })[0] || mine[0];
      return target.focus().then(function (c) {
        // Báo đúng tab vừa focus chuyển trang (trang so khớp target với location.href)
        if (pushChannel) {
          pushChannel.postMessage({ type: "open", url: url, target: (c || target).url });
        }
      });
    })
  );
});

importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDc-AsecEauPK79l703KigLhJ6B517-Jxs",
  authDomain: "dmcl-super.firebaseapp.com",
  projectId: "dmcl-super",
  storageBucket: "dmcl-super.firebasestorage.app",
  messagingSenderId: "604703525340",
  appId: "1:604703525340:web:1c71444a6ef61ee1616719",
  measurementId: "G-XLJPV0ZPLN",
});

var messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  // [DEBUG] Log data phiếu khi tab ẩn / đóng (xem ở DevTools > Application > Service workers > Inspect)
  console.log("[Push SW] Nhận:", payload, "Data phiếu:", payload.data);
  // Có phần "notification" -> Firebase đã tự hiện (không chặn được), không hiện lại để tránh trùng.
  if (payload.notification) return;

  var d = payload.data || {};
  // Chỉ hiện các loại này (giữ trùng ALLOWED_PUSH_ACTIONS trong src/utils/firebase.js)
  if (["ticket.late_reported"].indexOf(d._action) === -1) return;
  return self.registration.showNotification(d.title || "Thông báo", {
    body: d.body || "",
    icon: d.imageUrl || d.avatarUrl || "/favicon.ico",
    tag: d._messageId, // cùng 1 message gửi lại -> thay thế, không hiện trùng
    data: { __dmcl: true, url: pushPath(d, { title: d.title, body: d.body }) },
  });
});
