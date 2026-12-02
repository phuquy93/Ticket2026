// Sửa Tiền phạt + Nội dung vi phạm của ticket Đợi ra biên bản (chỉ PN14 / KDOL).
// Tài liệu BE: 08b-FE-sua-tien-phat-noi-dung-vi-pham.md
import { getUser } from "@/utils/auth.js";

export const SUA_VIPHAM_RULES = [2, 8]; // 2 = quản lý chi nhánh, 8 = KDOL
export const SUA_VIPHAM_ADMIN_RULE = 1; // admin: thấy nút với mọi ticket hợp lệ, không cần code_store PN14 / KDOL
export const SUA_VIPHAM_STORES = ["PN14", "KDOL"];
export const NOIDUNG_VIPHAM_MAX = 5000;

function getUserValue(key) {
  try {
    const raw = getUser();
    if (!raw) return "";
    const item = JSON.parse(raw).find((a) => a.split("=")[0] === key);
    // giá trị có thể chứa dấu "=" nên chỉ cắt ở dấu "=" đầu tiên
    return item ? item.slice(item.indexOf("=") + 1) : "";
  } catch (e) {
    return "";
  }
}

function hasAllowedStore(codes) {
  return String(codes || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .some((c) => SUA_VIPHAM_STORES.includes(c));
}

/** User đăng nhập có quyền sửa: admin (rule 1), hoặc rule 2/8 có code_store PN14 / KDOL. */
export function canSuaViPhamUser() {
  const rule = Number(getUserValue("rule"));
  if (rule === SUA_VIPHAM_ADMIN_RULE) return true;
  return SUA_VIPHAM_RULES.includes(rule) && hasAllowedStore(getUserValue("code_store"));
}

/**
 * Ticket sửa được: chỉ cần đang Đợi ra biên bản (approved = 3).
 * Không xét chi nhánh xử lý (code_store_rate) hay CN có NV vi phạm (code_store) — theo yêu cầu nghiệp vụ.
 * Lưu ý: BE hiện vẫn kiểm tra code_store_rate PN14 / KDOL, ticket ngoài 2 mã này sẽ nhận status 300.
 */
export function canSuaViPhamTicket(row) {
  if (!row) return false;
  return Number(row.approved) === 3;
}

/** Hiện nút "Sửa vi phạm" khi cả user và ticket đều thỏa điều kiện. */
export function canSuaViPham(row) {
  return canSuaViPhamUser() && canSuaViPhamTicket(row);
}

/** flag_content có thể là object hoặc chuỗi JSON. */
export function parseFlagContent(row) {
  const fc = row ? row.flag_content : null;
  if (!fc) return {};
  if (typeof fc === "object") return fc;
  try {
    const parsed = JSON.parse(fc);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

/** Trường chứa nội dung vi phạm: type 0 (Zalo khách) dùng personnel_note, các type khác dùng description. */
export function getTruongNoiDung(row) {
  return Number(row && row.type) === 0 ? "personnel_note" : "description";
}

/** Nội dung vi phạm hiện tại của ticket (đúng nội dung PMNS nhận khi ra biên bản). */
export function getNoiDungViPham(row) {
  if (!row) return "";
  if (getTruongNoiDung(row) === "personnel_note") {
    const note = parseFlagContent(row).personnel_note;
    return note == null ? "" : String(note);
  }
  return row.description == null ? "" : String(row.description);
}

/** Thông tin lần sửa (flag_content.sua_vipham_bb), null nếu chưa sửa. */
export function getSuaViPhamInfo(row) {
  const info = parseFlagContent(row).sua_vipham_bb;
  return info && typeof info === "object" ? info : null;
}

/** Ticket đã sửa vi phạm chưa: có flag_content.sua_vipham_bb (dự phòng thêm key da_sua_vipham_bb của listticket). */
export function daSuaViPham(row) {
  if (!row) return false;
  if (getSuaViPhamInfo(row) !== null) return true;
  return Number(row.da_sua_vipham_bb) === 1;
}

/** Class tô màu ô ID cho ticket sửa được nhưng chưa sửa (chưa có sua_vipham_bb). Dùng cho :cell-class-name của el-table. */
export function chuaSuaViPhamCellClass({ row, columnIndex }) {
  if (columnIndex === 0 && canSuaViPham(row) && !daSuaViPham(row)) {
    return "chua-sua-vipham-cell";
  }
  return "";
}

/** Thời gian sửa gần nhất (Y-m-d H:i:s), rỗng nếu chưa sửa. */
export function thoiGianSuaViPham(row) {
  if (!row) return "";
  if (row.thoi_gian_sua_vipham_bb) return row.thoi_gian_sua_vipham_bb;
  const info = getSuaViPhamInfo(row);
  return info && info.thoi_gian ? info.thoi_gian : "";
}
