import { Notification } from 'element-ui'

const SOFTPHONE_CLOSED = 1201

/**
 * Lý do gọi không thành công, lấy từ response của /restful/clickToCall.
 * Ưu tiên message của BE (đường mới có sẵn lý do tiếng Việt). Đường cũ trả message rỗng
 * nên tự ghép theo mã lỗi. Không truyền res = không kết nối được / không lấy được tài khoản gọi.
 */
export function getCallErrorMessage(res) {
  if (!res) return 'Không kết nối được tổng đài. Vui lòng thử lại'
  if (res.message) return res.message

  const code = res.data && res.data.error && res.data.error.code
  if (Number(code) === SOFTPHONE_CLOSED) {
    return 'Vui lòng kiểm tra lại softphone. Hiện softphone chưa được mở!!'
  }
  return 'Gọi không thành công. Vui lòng thử lại' + (code ? ` (mã lỗi ${code})` : '')
}

export function showCallError(res) {
  Notification({ title: 'Error', message: getCallErrorMessage(res), type: 'error' })
}
