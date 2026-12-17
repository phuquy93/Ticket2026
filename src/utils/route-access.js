import { getUser } from '@/utils/auth'

/** Đọc 1 trường trong cookie ticket_user (dạng ["rule=1", "dataid=122", ...]), '' nếu không có. */
function getUserField(key) {
  try {
    const item = JSON.parse(getUser() || '[]').find((a) => a.split('=')[0] === key)
    return item ? item.split('=')[1] : ''
  } catch (e) {
    return ''
  }
}

/** Cookie đăng nhập có đọc được quyền (rule) không. */
export function hasValidUser() {
  return Number(getUserField('rule')) > 0
}

/**
 * User đang đăng nhập có được xem route này không (theo meta.roles / not_show / showid).
 * URL không tồn tại (route "*") không khai báo roles nên luôn là false -> hiện trang 404.
 */
export function canAccessRoute(route) {
  const { roles = [], not_show = [], showid = [] } = route.meta || {}
  const rule = Number(getUserField('rule'))
  const dataid = Number(getUserField('dataid'))
  const has = (list, value) => list.some((a) => Number(a) === value)

  return (has(roles, rule) && !has(not_show, dataid)) || has(showid, dataid)
}
