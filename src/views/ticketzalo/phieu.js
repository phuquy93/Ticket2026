import { checkPhieuGiao, checkPhieuBan } from '@/api/ticketZalo'
import { toObject } from './config'

const toArray = (v) => (Array.isArray(v) ? v : [])
const join = (...parts) => parts.filter(Boolean).join(' - ')

// Tra thông tin phiếu. Trả { message } nếu không có, ngược lại { nvBan, nvGiao, nvDieu, ngayGiao, hang, goiY }
export async function traPhieu(value) {
  const pbn = String(value || '').trim()
  // Ký tự đầu là chữ, dài hơn 10 ký tự, chỉ gồm chữ và số
  if (!/^[A-Za-z][A-Za-z0-9]{10,}$/.test(pbn)) return { message: 'Không có thông tin phiếu' }

  let failed = false
  const safe = (promise) =>
    promise.catch(() => {
      failed = true
      return {}
    })
  const [giaoRes, banRes] = await Promise.all([safe(checkPhieuGiao(pbn)), safe(checkPhieuBan(pbn))])
  const giao = toObject(giaoRes.result2)
  const ban = toObject(toObject(banRes.result2).dataJson)
  if (!Object.keys(giao).length && !Object.keys(ban).length) {
    return { message: failed ? 'Không tra được phiếu, vui lòng thử lại sau' : 'Không có thông tin phiếu' }
  }

  // checkpbn là nguồn chính, checkdt chỉ bù phần thiếu
  const maBan = giao.MaNVBH || ban.EmployeeID
  const tenBan = giao.MaNVBH ? giao.TenNVBH : ban.EmployeeName
  const nvGiao = toArray(giao.NhanVien)
  let hang = toArray(giao.ChiTietHangHoa).map((h) => ({
    ma: h.Mahang,
    ten: h.TenHang,
    sl: Number(h.SoLuong),
    tien: h.ThanhTien
  }))
  if (!hang.length) {
    hang = toArray(ban.SaleReceiptDetailDto).map((h) => ({
      ma: h.ItemID,
      ten: h.ItemName,
      sl: Number(h.Quantity),
      tien: h.TotalAmount
    }))
  }
  return {
    message: '',
    nvBan: join(maBan, tenBan),
    nvGiao: nvGiao.map((n) => join(n.MaNhanVien, n.TenNhanVien, n.DienThoai)).join('\n'),
    nvDieu: join(giao.NhanVienDieu, giao.TenNhanVienDieu),
    ngayGiao: giao.NgayGiaoNhan,
    hang,
    // Gợi ý nhân viên vi phạm cho form của QL
    goiY: [{ ma: maBan, ten: tenBan, vaiTro: 'Bán hàng' }]
      .concat(nvGiao.map((n) => ({ ma: n.MaNhanVien, ten: n.TenNhanVien, vaiTro: 'Giao nhận' })))
      .filter((n) => n.ma)
  }
}
