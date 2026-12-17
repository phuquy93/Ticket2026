<template>
  <section class="app-main">
    <transition name="fade-transform" mode="out-in">
      <router-view v-if="canAccess" :key="key" />
      <NotFound v-else key="not-found" />
    </transition>
  </section>
</template>

<script>
import NotFound from '@/views/error-page/404'
import { canAccessRoute } from '@/utils/route-access'

export default {
  name: 'AppMain',
  components: { NotFound },
  computed: {
    // Không đủ quyền hoặc URL không tồn tại -> hiện trang 404 thay cho nội dung
    canAccess() {
      return canAccessRoute(this.$route)
    },
    key() {
      return this.$route.path
    }
  }
}
</script>

<style lang="scss" scoped>
.app-main {
  /* 50= navbar  50  */
  min-height: calc(100vh - 50px);
  width: 100%;
  position: relative;
  overflow: hidden;
}

.fixed-header + .app-main {
  padding-top: 50px;
}

.hasTagsView {
  .app-main {
    /* 84 = navbar + tags-view = 50 + 34 */
    min-height: calc(100vh - 84px);
  }

  .fixed-header + .app-main {
    padding-top: 84px;
  }
}
</style>

<style lang="scss">
// fix css style bug in open el-dialog
.el-popup-parent--hidden {
  .fixed-header {
    padding-right: 15px;
  }
}
</style>
