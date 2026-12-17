import router from './router'
import NProgress from 'nprogress' // progress bar
import 'nprogress/nprogress.css' // progress bar style
import { getUser, removeData } from '@/utils/auth' // get token from cookie
import getPageTitle from '@/utils/get-page-title'
import { canAccessRoute, hasValidUser } from '@/utils/route-access'

NProgress.configure({ showSpinner: false }) // NProgress Configuration

const whiteList = ['/login', '/auth-redirect'] // no redirect whitelist

router.beforeEach(async (to, from, next) => {
  // start progress bar
  NProgress.start()

  // set page title

  document.title = getPageTitle(to.meta.title)

  const hasToken = getUser()

  if (hasToken) {
    if (to.path === '/login') {
      next({ path: '/' })
      NProgress.done()
    } else {

      if (hasValidUser()) {
        // Không đủ quyền / URL không tồn tại: vẫn cho vào, AppMain hiện trang 404 (giữ menu bên trái)
        if (!canAccessRoute(to)) document.title = getPageTitle('Không tìm thấy trang')
        next()
      } else {
        // Cookie đăng nhập hỏng -> đăng nhập lại
        removeData('ticket_user')
        removeData('ticket_user_call')
        next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
        NProgress.done()
      }
    }
  } else {
    if (whiteList.indexOf(to.path) !== -1) {
      next()
    } else {
      next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  // finish progress bar
  NProgress.done()
})
