/* Service worker nhận push FCM khi tab đóng / chạy nền.
 * Phải nằm ở root web (/firebase-messaging-sw.js). Config phải trùng src/utils/firebase.js.
 */

// Bấm vào thông báo -> focus tab web đang mở, chưa có thì mở web.
// Đặt trước importScripts để chạy trước handler của Firebase.
// (Firebase chỉ mở trang khi payload có fcmOptions.link / click_action; không có thì bấm vào không làm gì.)
// Đường dẫn mở khi bấm thông báo, theo data._action.
// GIỮ TRÙNG với getPushUrl trong src/utils/firebase.js.
function pushPath(d) {
  d = d || {};
  if (d.url) return d.url;
  if (d._action === "ticket.late_reported" && d._code) {
    return "/manage/urgent?pbn=" + encodeURIComponent(d._code);
  }
  return "/";
}

// Báo tab đang mở chuyển trang (trang nghe ở listenPushClicks trong src/utils/firebase.js)
var pushChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("dmcl-push") : null;

self.addEventListener("notificationclick", function (event) {
  var data = (event.notification && event.notification.data) || {};
  var fcm = data.FCM_MSG; // thông báo do Firebase tự hiện (payload có "notification")
  if (!data.__dmcl && !fcm) return; // không phải thông báo push của mình
  if (fcm && ((fcm.fcmOptions && fcm.fcmOptions.link) ||
      (fcm.notification && fcm.notification.click_action))) {
    return; // có link -> để Firebase tự mở đúng link
  }
  event.stopImmediatePropagation(); // không cho handler của Firebase chạy nữa
  event.notification.close();
  var path = fcm ? pushPath(fcm.data) : (data.url || "/");
  var url = new URL(path, self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(self.location.origin) === 0 && "focus" in list[i]) {
          return list[i].focus().then(function () {
            if (pushChannel) pushChannel.postMessage({ type: "open", url: url });
          });
        }
      }
      return clients.openWindow(url);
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
  // Có phần "notification" -> Firebase đã tự hiện (không chặn được), không hiện lại để tránh trùng.
  if (payload.notification) return;

  var d = payload.data || {};
  // Chỉ hiện các loại này (giữ trùng ALLOWED_PUSH_ACTIONS trong src/utils/firebase.js)
  if (["ticket.late_reported"].indexOf(d._action) === -1) return;
  return self.registration.showNotification(d.title || "Thông báo", {
    body: d.body || "",
    icon: d.imageUrl || d.avatarUrl || "/favicon.ico",
    tag: d._messageId, // cùng 1 message gửi lại -> thay thế, không hiện trùng
    data: { __dmcl: true, url: pushPath(d) },
  });
});
