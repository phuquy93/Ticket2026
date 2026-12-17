<template>
  <div class="not-found">
    <div class="not-found__code">404</div>
    <h1 class="not-found__title">Không tìm thấy trang</h1>
    <p class="not-found__text">
      Trang này không tồn tại hoặc tài khoản của bạn không có quyền xem.
    </p>
    <router-link to="/">
      <el-button type="primary">Về trang chủ</el-button>
    </router-link>
  </div>
</template>

<script>
export default {
  name: 'NotFound'
}
</script>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 120px);
  padding: 24px;
  text-align: center;
}
.not-found__code {
  font-size: 96px;
  font-weight: 700;
  line-height: 1;
  color: #2f6ea8;
}
.not-found__title {
  margin: 16px 0 8px;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
}
.not-found__text {
  margin: 0 0 24px;
  font-size: 15px;
  line-height: 1.5;
  color: #606266;
}
</style>
