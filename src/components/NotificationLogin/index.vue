<template>
  <div>
    <!-- Nút cố định góc trên bên phải -->
    <div
      :class="['noti-login-btn', 'is-' + btnState]"
      :title="btnTitle"
      @click="openDialog"
    >
      <i :class="btnState === 'connecting' ? 'el-icon-loading' : 'el-icon-bell'"></i>
      <span v-if="btnState === 'connected'" class="noti-login-btn__dot"></span>
      <span v-else-if="btnState === 'warning'" class="noti-login-btn__badge">!</span>
    </div>

    <el-dialog
      :title="session ? 'Nhận notification' : 'Đăng nhập bằng mã nhân viên identity'"
      :visible.sync="visible"
      width="500px"
      custom-class="noti-login-dialog"
      append-to-body
      :close-on-click-modal="false"
    >
      <!-- Đã đăng nhập -->
      <div v-if="session" class="noti-session">
        <div class="noti-session__icon"><i class="el-icon-circle-check"></i></div>
        <div class="noti-session__title">Đã đăng nhập</div>
        <div class="noti-session__row">
          <span>Tài khoản:</span> <b>{{ session.username || "-" }}</b>
        </div>
        <div class="noti-session__row">
          <span>Đăng nhập lúc:</span> {{ formatTime(session.savedAt) }}
        </div>

        <div class="noti-status">
          <div class="noti-status__row">
            <span class="noti-status__label">Kết nối nhận thông báo</span>
            <el-tag size="small" :type="pushTag.type" effect="dark">
              <i v-if="pushTag.loading" class="el-icon-loading"></i>
              {{ pushTag.text }}
            </el-tag>
          </div>
          <div class="noti-status__row">
            <span class="noti-status__label">Quyền thông báo trình duyệt</span>
            <el-tag size="small" :type="permissionTag.type" effect="dark">
              {{ permissionTag.text }}
            </el-tag>
          </div>
          <div
            v-if="push.status === 'connected' && push.registeredAt"
            class="noti-status__row"
          >
            <span class="noti-status__label">Đăng ký thiết bị lúc</span>
            <span>{{ formatTime(push.registeredAt) }}</span>
          </div>
          <div v-if="push.error && push.status !== 'connected'" class="noti-status__error">
            {{ push.error }}
          </div>
          <div v-if="permission === 'denied'" class="noti-status__hint">
            Bấm biểu tượng ổ khóa bên trái thanh địa chỉ &gt; <b>Thông báo</b> &gt;
            <b>Cho phép</b>, tải lại trang rồi bấm <b>Kết nối lại</b>.
          </div>
          <div class="noti-status__actions">
            <el-button
              size="mini"
              icon="el-icon-refresh"
              :loading="pushTag.loading"
              @click="handleReconnect"
              >Kết nối lại</el-button
            >
            <el-button
              size="mini"
              type="success"
              plain
              icon="el-icon-bell"
              :disabled="permission !== 'granted'"
              @click="handleTestNotification"
              >Gửi thử thông báo</el-button
            >
          </div>
        </div>

        <el-alert
          v-if="session.needChangePassword"
          type="warning"
          :closable="false"
          show-icon
          title="Tài khoản cần đổi mật khẩu"
          style="margin-top: 12px"
        />
      </div>

      <el-form
        v-else
        ref="form"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.native.prevent="handleLogin"
      >
        <el-form-item label="Tài khoản" prop="username">
          <el-input
            v-model.trim="form.username"
            placeholder="Nhập tài khoản"
            prefix-icon="el-icon-user"
            clearable
          />
        </el-form-item>
        <el-form-item label="Mật khẩu" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="Nhập mật khẩu"
            prefix-icon="el-icon-lock"
            show-password
            @keyup.enter.native="handleLogin"
          />
        </el-form-item>
      </el-form>
      <span v-if="session" slot="footer">
        <el-button @click="visible = false">Đóng</el-button>
        <el-button type="danger" icon="el-icon-switch-button" @click="handleLogout"
          >Đăng xuất</el-button
        >
      </span>
      <span v-else slot="footer">
        <el-button :disabled="loading" @click="visible = false">Hủy</el-button>
        <el-button type="primary" :loading="loading" @click="handleLogin"
          >Đăng nhập</el-button
        >
      </span>
    </el-dialog>
  </div>
</template>

<script>
import {
  loginIdentity,
  parseIdentityLogin,
  saveIdentityToken,
  getIdentityToken,
  clearIdentityToken,
  IDENTITY_STORAGE_KEY,
} from "@/api/identity";
import {
  registerPush,
  unregisterPush,
  getPushState,
  onPushStateChange,
  getNotificationPermission,
  showTestNotification,
} from "@/utils/firebase";

const TAG = "[NhanNotification]";

export default {
  name: "NotificationLogin",
  data() {
    return {
      visible: false,
      loading: false,
      // Token đã lưu trong localStorage (null = chưa đăng nhập)
      session: getIdentityToken(),
      // Trạng thái kết nối push (utils/firebase.js):
      // idle | connecting | connected | denied | unsupported | error
      push: getPushState(),
      // Quyền thông báo trình duyệt: granted | denied | default | unsupported
      permission: getNotificationPermission(),
      form: { username: "", password: "" },
      rules: {
        username: [
          { required: true, message: "Vui lòng nhập tài khoản", trigger: "blur" },
        ],
        password: [
          { required: true, message: "Vui lòng nhập mật khẩu", trigger: "blur" },
        ],
      },
    };
  },
  computed: {
    // Trạng thái nút chuông: guest | connecting | connected | warning
    btnState() {
      if (!this.session) return "guest";
      const st = this.push.status;
      if (st === "connecting" || st === "idle") return "connecting";
      if (st === "connected" && this.permission === "granted") return "connected";
      return "warning";
    },
    btnTitle() {
      if (!this.session) return "Đăng nhập để nhận thông báo";
      if (this.btnState === "connected") {
        return "Đã kết nối nhận thông báo (" + this.session.username + ")";
      }
      if (this.btnState === "connecting") return "Đang kết nối nhận thông báo...";
      return "Chưa nhận được thông báo: " + (this.push.error || "lỗi kết nối");
    },
    pushTag() {
      switch (this.push.status) {
        case "connected":
          return { type: "success", text: "Đã kết nối" };
        case "connecting":
        case "idle":
          return { type: "info", text: "Đang kết nối...", loading: true };
        case "denied":
          return { type: "warning", text: "Chưa có quyền" };
        case "unsupported":
          return { type: "danger", text: "Không hỗ trợ" };
        default:
          return { type: "danger", text: "Lỗi kết nối" };
      }
    },
    permissionTag() {
      switch (this.permission) {
        case "granted":
          return { type: "success", text: "Đã cho phép" };
        case "denied":
          return { type: "danger", text: "Đang bị chặn" };
        case "default":
          return { type: "warning", text: "Chưa cấp quyền" };
        default:
          return { type: "info", text: "Không hỗ trợ" };
      }
    },
  },
  created() {
    this.offPushState = onPushStateChange((state) => {
      this.push = state;
      this.permission = getNotificationPermission();
    });
    this.watchPermission();
    // Đã đăng nhập từ trước -> tự kết nối khi mở trang
    // (trang cha có gọi registerPush() cùng lúc thì dùng chung 1 lần chạy)
    if (this.session) registerPush();
  },
  beforeDestroy() {
    if (this.offPushState) this.offPushState();
    if (this.permissionStatus) this.permissionStatus.onchange = null;
  },
  methods: {
    // Theo dõi khi người dùng bật/tắt quyền thông báo trong cài đặt trình duyệt
    watchPermission() {
      if (!navigator.permissions || !navigator.permissions.query) return;
      navigator.permissions
        .query({ name: "notifications" })
        .then((status) => {
          this.permissionStatus = status;
          status.onchange = () => {
            this.permission = getNotificationPermission();
            if (!this.session) return;
            // Vừa được cho phép -> tự kết nối; bị chặn -> cập nhật lại trạng thái
            registerPush({ force: this.permission === "granted" });
          };
        })
        .catch(() => {});
    },
    notifyPushResult(token) {
      if (token) this.$message.success("Đã kết nối nhận thông báo");
      else this.$message.warning(this.push.error || "Chưa kết nối được nhận thông báo");
    },
    async handleReconnect() {
      const token = await registerPush({ force: true });
      this.permission = getNotificationPermission();
      this.notifyPushResult(token);
    },
    async handleTestNotification() {
      try {
        await showTestNotification();
        this.$message.info(
          "Đã gửi thông báo thử. Nếu không thấy popup, kiểm tra cài đặt thông báo / Focus assist của Windows."
        );
      } catch (e) {
        this.$message.error((e && e.message) || "Không hiện được thông báo");
      }
    },
    openDialog() {
      // Đọc lại phòng khi tab khác đã đăng nhập / đăng xuất
      this.session = getIdentityToken();
      this.permission = getNotificationPermission();
      console.log(
        TAG,
        this.session
          ? "Mở popup - đã đăng nhập: " + this.session.username
          : "Mở popup đăng nhập"
      );
      this.visible = true;
    },
    handleLogout() {
      this.$confirm("Đăng xuất tài khoản nhận notification?", "Xác nhận", {
        type: "warning",
        confirmButtonText: "Đăng xuất",
        cancelButtonText: "Hủy",
      })
        .then(async () => {
          // Hủy đăng ký push khi token Identity còn dùng được
          await unregisterPush();
          clearIdentityToken();
          this.session = null;
          this.form.username = "";
          this.form.password = "";
          console.log(TAG, "Đã đăng xuất, xóa localStorage['" + IDENTITY_STORAGE_KEY + "']");
          this.$message.success("Đã đăng xuất");
          this.$emit("logout");
          // Giữ popup mở, chuyển sang form để đăng nhập lại
          this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
        })
        .catch(() => {});
    },
    formatTime(iso) {
      if (!iso) return "-";
      const d = new Date(iso);
      return isNaN(d.getTime()) ? iso : d.toLocaleString("vi-VN");
    },
    handleLogin() {
      if (this.loading) return;
      this.$refs.form.validate((valid) => {
        if (!valid) return;
        const { username, password } = this.form;
        // Không log mật khẩu
        console.log(TAG, "Gọi API Identity/Login/Password | username:", username);
        this.loading = true;
        loginIdentity(username, password)
          .then((res) => {
            console.log(TAG, "Response | HTTP", res.status, res.data);
            const { tokenData, error } = parseIdentityLogin(res);
            if (error) {
              console.warn(TAG, "Đăng nhập thất bại:", error);
              this.$message.error(error);
              return;
            }
            const saved = saveIdentityToken(tokenData, username);
            if (!saved) {
              this.$message.error("Không lưu được token vào trình duyệt");
              return;
            }
            console.log(TAG, "Đã lưu token vào localStorage['" + IDENTITY_STORAGE_KEY + "']", {
              username: saved.username,
              needChangePassword: saved.needChangePassword,
              savedAt: saved.savedAt,
            });
            this.session = saved;
            this.$message.success("Đăng nhập thành công");
            this.$emit("success", saved);
            this.form.password = "";
            registerPush({ force: true }).then(this.notifyPushResult);
            // Giữ popup mở để thấy màn hình "Đã đăng nhập"
          })
          .catch((err) => {
            // Lỗi mạng / CORS sẽ vào đây
            console.error(TAG, "Lỗi gọi API (mạng hoặc CORS):", err);
            this.$message.error("Không gọi được API đăng nhập");
          })
          .finally(() => {
            this.loading = false;
          });
      });
    },
  },
};
</script>

<style scoped>
.noti-login-btn {
  position: fixed;
  top: 84px;
  right: 6px;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  background: #409eff;
  color: #fff;
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  user-select: none;
  transition: background 0.2s;
}
.noti-login-btn:hover {
  background: #66b1ff;
}
.noti-login-btn i {
  font-size: 18px;
}
.noti-login-btn.is-connected {
  background: #67c23a;
}
.noti-login-btn.is-connected:hover {
  background: #85ce61;
}
.noti-login-btn.is-connecting {
  background: #909399;
}
.noti-login-btn.is-warning {
  background: #e6a23c;
}
.noti-login-btn.is-warning:hover {
  background: #ebb563;
}
.noti-login-btn__badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  font-size: 11px;
  font-weight: 700;
  line-height: 12px;
  text-align: center;
  color: #fff;
  background: #f56c6c;
  border: 2px solid #fff;
  border-radius: 8px;
}
.noti-login-btn__dot {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 10px;
  height: 10px;
  background: #fff;
  border: 2px solid #67c23a;
  border-radius: 50%;
}
.noti-session {
  text-align: center;
}
.noti-session__icon {
  font-size: 48px;
  color: #67c23a;
  line-height: 1;
}
.noti-session__title {
  margin: 8px 0 14px;
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}
.noti-session__row {
  margin: 6px 0;
  color: #606266;
}
.noti-session__row span {
  color: #909399;
}
.noti-status {
  margin-top: 14px;
  padding: 12px 14px;
  text-align: left;
  background: #f5f7fa;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}
.noti-status__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 6px 0;
  color: #606266;
}
.noti-status__label {
  color: #909399;
}
.noti-status__error {
  margin-top: 8px;
  font-size: 12px;
  color: #f56c6c;
  word-break: break-word;
}
.noti-status__hint {
  margin-top: 6px;
  font-size: 12px;
  color: #e6a23c;
}
.noti-status__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
</style>

<style>
/* views/Popup/Popup.css ép mọi .el-dialog width 100% !important -> ghi đè riêng cho popup này */
.el-dialog.noti-login-dialog {
  width: 500px !important;
  max-width: calc(100vw - 32px) !important;
  border-radius: 8px;
}
/* Thu gọn khoảng cách trong popup */
.noti-login-dialog .el-dialog__header {
  padding: 18px 20px 12px;
  border-bottom: 1px solid #ebeef5;
}
.noti-login-dialog .el-dialog__title {
  font-size: 17px;
  font-weight: 600;
}
.noti-login-dialog .el-dialog__body {
  padding: 16px 20px 4px;
}
.noti-login-dialog .el-form-item {
  /* đủ chỗ cho dòng báo lỗi validate, không đè lên nhãn bên dưới */
  margin-bottom: 20px;
}
.noti-login-dialog .el-form--label-top .el-form-item__label {
  padding: 0 0 4px;
  line-height: 20px;
}
.noti-login-dialog .el-dialog__footer {
  padding: 8px 20px 18px;
}
</style>
