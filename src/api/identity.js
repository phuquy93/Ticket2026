// Đăng nhập Identity (dùng cho chức năng Nhận notification).
// API ngoài hệ thống ticket nên gọi thẳng bằng fetch, không qua utils/fetch.js.
const IDENTITY_BASE_URL = "https://api.identity.service.dienmaycholon.vn";
const IDENTITY_LOGIN_URL = IDENTITY_BASE_URL + "/Identity/Login/Password";
const IDENTITY_REFRESH_URL = IDENTITY_BASE_URL + "/Identity/RefreshToken";
const IDENTITY_APP_CODE = "DMCLSUPER";

/**
 * POST { username, password } -> trả về { ok, status, data }.
 * data là JSON nếu server trả JSON, ngược lại là chuỗi text.
 */
export async function loginIdentity(username, password, { signal } = {}) {
  const res = await fetch(IDENTITY_LOGIN_URL, {
    method: "POST",
    headers: {
      Accept: "*/*",
      "Content-Type": "application/json",
      appcode: IDENTITY_APP_CODE,
    },
    body: JSON.stringify({ username, password }),
    signal,
  });
  const text = await res.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch (e) {
    // không phải JSON, giữ nguyên text
  }
  return { ok: res.ok, status: res.status, data };
}

/**
 * Phân tích response của loginIdentity.
 * API trả { meta: { success }, error: { code, message }, data: { accessToken, ... } }
 * -> { tokenData } khi thành công, { error } (chuỗi thông báo) khi thất bại.
 */
export function parseIdentityLogin(res) {
  const data = res.data && typeof res.data === "object" ? res.data : {};
  const failed =
    !res.ok || (data.meta && data.meta.success === false) || !!data.error;
  if (failed) {
    return {
      error:
        (data.error && data.error.message) ||
        data.message ||
        (typeof res.data === "string" && res.data) ||
        "Đăng nhập không thành công (HTTP " + res.status + ")",
    };
  }
  const tokenData = data.data || {};
  if (!tokenData.accessToken) {
    return { error: "Đăng nhập thành công nhưng không nhận được token" };
  }
  return { tokenData };
}

/**
 * Đăng nhập Identity "im lặng" (dùng ngay sau khi login hệ thống ticket):
 * - Thành công -> lưu token, trả về object đã lưu.
 * - Thất bại / lỗi mạng / quá thời gian -> trả về null, KHÔNG throw, không báo lỗi.
 *   Người dùng có thể đăng nhập lại trong trang Cuộc gọi khẩn.
 */
export async function loginIdentitySilent(username, password, timeoutMs = 5000) {
  // Xóa token cũ (có thể của tài khoản khác) trước khi thử
  clearIdentityToken();
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => controller && controller.abort(), timeoutMs);
  try {
    const res = await loginIdentity(username, password, {
      signal: controller ? controller.signal : undefined,
    });
    const { tokenData, error } = parseIdentityLogin(res);
    if (error) {
      console.warn("[Identity] Đăng nhập tự động thất bại:", error);
      return null;
    }
    return saveIdentityToken(tokenData, username);
  } catch (e) {
    console.warn("[Identity] Đăng nhập tự động lỗi (mạng/CORS/timeout):", e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---- Lưu token Identity vào localStorage ----------------------------------
export const IDENTITY_STORAGE_KEY = "identity_token";

/** Lưu { accessToken, refreshToken, needChangePassword } + username, thời gian lưu. */
export function saveIdentityToken(tokenData, username) {
  const value = {
    accessToken: tokenData.accessToken || "",
    refreshToken: tokenData.refreshToken || "",
    needChangePassword: !!tokenData.needChangePassword,
    username: username || "",
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(value));
    return value;
  } catch (e) {
    console.error("[Identity] Không lưu được vào localStorage:", e);
    return null;
  }
}

/** Đọc token đã lưu, null nếu chưa có. */
export function getIdentityToken() {
  try {
    const raw = localStorage.getItem(IDENTITY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function clearIdentityToken() {
  try {
    localStorage.removeItem(IDENTITY_STORAGE_KEY);
  } catch (e) {
    // bỏ qua
  }
}

// ---- Làm mới token (RefreshToken) -----------------------------------------

/** Đọc payload của JWT (không verify chữ ký). Trả null nếu không decode được. */
export function decodeJwt(token) {
  try {
    const part = String(token).split(".")[1];
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "===".slice((b64.length + 3) % 4);
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(json);
  } catch (e) {
    return null;
  }
}

/**
 * Token sắp hết hạn chưa? (còn dưới `skewSec` giây thì coi như hết).
 * JWT không có `exp` -> trả false (để server quyết định bằng 401).
 */
export function isTokenExpiring(token, skewSec = 60) {
  const payload = decodeJwt(token);
  if (!payload || !payload.exp) return false;
  return payload.exp * 1000 - Date.now() < skewSec * 1000;
}

// Dùng chung 1 promise để nhiều request cùng lúc chỉ gọi refresh 1 lần.
let refreshPromise = null;

/**
 * Gọi POST /Identity/RefreshToken với refreshToken đang lưu.
 * - Thành công -> lưu đè accessToken + refreshToken, trả về object đã lưu.
 * - Thất bại -> xóa token đã lưu, trả về null (cần đăng nhập lại).
 */
export function refreshIdentityToken() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const saved = getIdentityToken();
    if (!saved || !saved.refreshToken) {
      console.warn("[Identity] Không có refreshToken để làm mới");
      return null;
    }
    try {
      const res = await fetch(IDENTITY_REFRESH_URL, {
        method: "POST",
        headers: {
          Accept: "*/*",
          "Content-Type": "application/json",
          appcode: IDENTITY_APP_CODE,
        },
        body: JSON.stringify({ refreshToken: saved.refreshToken }),
      });
      const text = await res.text();
      let data = text;
      try {
        data = JSON.parse(text);
      } catch (e) {
        // không phải JSON
      }
      const { tokenData, error } = parseIdentityLogin({
        ok: res.ok,
        status: res.status,
        data,
      });
      if (error) {
        console.warn("[Identity] Refresh token thất bại:", error);
        clearIdentityToken();
        return null;
      }
      return saveIdentityToken(
        {
          ...tokenData,
          // server không trả refreshToken mới thì giữ cái cũ
          refreshToken: tokenData.refreshToken || saved.refreshToken,
        },
        saved.username
      );
    } catch (e) {
      // Lỗi mạng: KHÔNG xóa token, lần sau thử lại
      console.warn("[Identity] Refresh token lỗi mạng/CORS:", e);
      return null;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

/**
 * Lấy accessToken còn hạn: nếu sắp hết hạn thì tự refresh trước.
 * Trả null nếu chưa đăng nhập hoặc refresh thất bại.
 */
export async function getValidAccessToken() {
  const saved = getIdentityToken();
  if (!saved || !saved.accessToken) return null;
  if (!isTokenExpiring(saved.accessToken)) return saved.accessToken;
  const refreshed = await refreshIdentityToken();
  return refreshed ? refreshed.accessToken : null;
}

/**
 * fetch có gắn token Identity (dùng cho API Notification...).
 * - Tự gắn header Authorization (token thô, KHÔNG có "Bearer").
 * - Gặp 401 -> refresh token 1 lần rồi gọi lại.
 * Trả về Response như fetch bình thường. Throw nếu chưa đăng nhập.
 */
export async function identityFetch(url, options = {}) {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Chưa đăng nhập Identity hoặc token đã hết hạn");

  const doFetch = (t) =>
    fetch(url, {
      ...options,
      headers: { ...(options.headers || {}), Authorization: t },
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    const refreshed = await refreshIdentityToken();
    if (!refreshed) {
      throw new Error("Phiên Identity đã hết hạn, vui lòng đăng nhập lại");
    }
    res = await doFetch(refreshed.accessToken);
  }
  return res;
}
