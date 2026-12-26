// Cấu hình + quy tắc quyền của Ticket tin nhắn Zalo (type = 8)
export const HOTRO = 'hotro'
export const KHIEUNAI = 'khieunai'

export const RULE = { ADMIN: 1, QL: 2, GSNS: 3, HCNS: 6, KDOL: 8 }

// doitra: số phân tab mà API đếm trả về. QL vào thẳng Phản ánh / khiếu nại nên tab này đứng trước.
export const TABS = [
  {
    key: KHIEUNAI,
    doitra: 2,
    label: 'Phản ánh / khiếu nại',
    icon: 'fas fa-exclamation-circle',
    rules: [RULE.ADMIN, RULE.QL, RULE.GSNS, RULE.HCNS]
  },
  {
    key: HOTRO,
    doitra: 1,
    label: 'Hỗ trợ / thắc mắc',
    icon: 'fas fa-headset',
    rules: [RULE.ADMIN, RULE.QL, RULE.KDOL]
  }
]

export function getTabs(rule) {
  return TABS.filter((t) => t.rules.includes(rule))
}

// Cùng mã approved nhưng nhãn khác nhau theo tab (vd 4), luôn tra theo tab
export const STATUSES = {
  [HOTRO]: [
    { approved: 0, label: 'Mới tạo', tag: 'info', color: '#9ca3af' },
    { approved: 10, label: 'Hợp lệ (đã hỗ trợ)', tag: 'success', color: '#14b8a6' },
    { approved: 4, label: 'Hủy', tag: 'danger', color: '#f87171' }
  ],
  [KHIEUNAI]: [
    { approved: 0, label: 'Mới tạo', tag: 'info', color: '#9ca3af' },
    { approved: 5, label: 'Yêu cầu xử lý lại', tag: 'danger', color: '#f87171' },
    { approved: 2, label: 'Hoàn thành (chờ thẩm định)', tag: 'warning', color: '#f59e0b' },
    { approved: 3, label: 'Đợi ra biên bản', tag: '', color: '#3b82f6' },
    { approved: 6, label: 'Đã ra biên bản', tag: 'success', color: '#7cc47c' },
    { approved: 4, label: 'Đã xử lý (không lập BB)', tag: 'success', color: '#22c55e' }
  ]
}

export const HINH_THUC_XU_LY = [
  { value: 1, label: 'Nhắc nhở' },
  { value: 2, label: 'Cảnh cáo' },
  { value: 3, label: 'Phạt tiền' },
  { value: 4, label: 'Khác' }
]

export function getStatus(luong, approved) {
  const found = (STATUSES[luong] || []).find((s) => s.approved === Number(approved))
  return found || { approved, label: 'Trạng thái ' + approved, tag: 'info' }
}

// Form xử lý được hiện: 'hotro' | 'quanly' | 'thamdinh' | '' (chỉ xem)
export function getFormXuLy(luong, approved, rule) {
  const st = Number(approved)
  if (luong === HOTRO) {
    return st === 0 && [RULE.ADMIN, RULE.QL, RULE.KDOL].includes(rule) ? 'hotro' : ''
  }
  if (luong === KHIEUNAI) {
    if ((st === 0 || st === 5) && [RULE.ADMIN, RULE.QL].includes(rule)) return 'quanly'
    if (st === 2 && [RULE.ADMIN, RULE.GSNS].includes(rule)) return 'thamdinh'
  }
  return ''
}

// Nút xử lý trên đầu popup theo từng form (approved = trạng thái đích)
export const ACTIONS = {
  hotro: [
    { approved: 10, label: 'Xác nhận đã hỗ trợ', type: 'success' },
    { approved: 4, label: 'Hủy', type: 'danger' }
  ],
  quanly: [{ approved: 2, label: 'Hoàn thành', type: 'success' }],
  thamdinh: [
    { approved: 3, label: 'Đợi ra biên bản', type: 'primary' },
    { approved: 5, label: 'Yêu cầu xử lý lại', type: 'danger' },
    { approved: 4, label: 'Đã xử lý (không lập BB)', type: 'success' }
  ]
}

// Đọc 1 trường trong store user (dạng ["rule=1", "code_store=H001,H002", ...])
export function userField(user, key) {
  const item = (user || []).find((a) => a.split('=')[0] === key)
  return item ? item.slice(key.length + 1) : ''
}

export function formatMoney(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// Link do bên ngoài gửi về: chỉ nhận http(s)
export function safeUrl(url) {
  return /^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : ''
}

// flag_content / flag_index có thể là null, [] hoặc chuỗi JSON
export function toObject(value) {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch (e) {
      return {}
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}
