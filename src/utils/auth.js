import Cookies from 'js-cookie'

const TokenKey = 'jwt'

const Datauser = 'ticket_user'

const Usercall = 'ticket_user_call'

export function getToken() {
  return Cookies.get(TokenKey)
}

export function getUser() {
  return Cookies.get(Datauser)
}

export function setToken(token) {
  return Cookies.set(TokenKey, token)
}

export function setUser(data) {
  return Cookies.set(Datauser, data)
}

export function removeData(data) {
  return Cookies.remove(data)
}

export function setUserCall(data) {
  return Cookies.set(Usercall, data)
}

export function getUserCall() {
  return Cookies.get(Usercall)
}

// Token đăng nhập nằm trong cookie ticket_user dạng ["code_store=..", ..., "token=<jwt>"]
export function getLoginToken() {
  try {
    const item = JSON.parse(getUser() || '[]').find((a) => a.startsWith('token='))
    const token = item ? item.slice('token='.length) : ''
    return token === 'undefined' || token === 'null' ? '' : token
  } catch (e) {
    return ''
  }
}
