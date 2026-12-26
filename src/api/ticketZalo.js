// API riêng cho Ticket tin nhắn Zalo (type = 8)
import { request } from '@/utils/fetch'
import { getLoginToken } from '@/utils/auth'
import { getCountTicketXuly } from '@/api/ticket'

const TYPE = 8

// { a: 1, b: '' } -> "a=1" (bỏ tham số rỗng)
function toQuery(params) {
  return Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== null && params[k] !== undefined)
    .map((k) => k + '=' + encodeURIComponent(params[k]))
    .join('&')
}

function get(path, params = {}) {
  return request({ url: `/restful/${path}?${toQuery(params)}`, method: 'get' })
}

// Các API tra cứu không nhận kèm code_store/rule của user (request() luôn tự nối vào) nên gọi thẳng
async function getPlain(path, params) {
  const res = await fetch(`${process.env.VUE_APP_BASE_API}/restful/${path}?${toQuery(params)}`)
  return res.json()
}

export function getListZalo(params) {
  return get('listticket', { type: TYPE, ...params })
}

// Số cần xử lý theo quyền -> [{ type, doitra, count_ticket }]
// Dùng chung lượt gọi với sidebar (không gọi 2 lần khi mở trang), force = gọi mới sau khi cập nhật
export function getCountXuLyZalo(force = false) {
  return getCountTicketXuly(force)
}

// Số theo từng trạng thái trong 1 tab -> [{ approved, count_ticket }]
export function getCountTrangThaiZalo(luong) {
  return get('countapprovedticket', { type: TYPE, luong })
}

export function getTagsZalo() {
  return get('listtypechatluongcuocgoi', { type: TYPE })
}

export function updateTicketZalo(formData) {
  return request({ url: '/restful/updateticket?', method: 'post', data: formData })
}

export function getBoPhanZalo() {
  return get('listdepartment', { limit: 1000 })
}

export function getTieuChiZalo() {
  return get('listrate', { limit: 1000 })
}

export function checkPhieuGiao(sophieu) {
  return getPlain('checkpbn', { sophieu })
}

export function checkPhieuBan(sophieu) {
  return getPlain('checkdt', { sophieu })
}

export function getNhanVienTheoMa(idTicket, username) {
  return getPlain('getinfonhanvien', { id: idTicket, username, token: getLoginToken() })
}

export function getNhanVienChiNhanh(code_store) {
  return getPlain('getdanhsachnhanvien', { code_store })
}
