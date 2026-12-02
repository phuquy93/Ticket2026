<template>
  <el-dialog
    :visible="visible"
    :title="'Sửa vi phạm - Ticket #' + (ticket ? ticket.id : '')"
    width="600px"
    append-to-body
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div v-if="ticket" class="sua-vipham">
      <el-alert
        v-if="suaInfo"
        type="info"
        :closable="false"
        show-icon
        class="sua-vipham__info"
      >
        <div slot="title">
          Đã sửa {{ suaInfo.so_lan || 1 }} lần
          <span v-if="suaInfo.thoi_gian">- gần nhất {{ suaInfo.thoi_gian }}</span>
        </div>
        <div v-if="goc.tienphat !== undefined">
          Tiền phạt gốc: <b>{{ formatPrice(goc.tienphat) }}</b>
        </div>
        <div v-if="goc[truongNoiDung] !== undefined" class="sua-vipham__goc">
          Nội dung gốc: {{ goc[truongNoiDung] || "(trống)" }}
        </div>
      </el-alert>

      <el-form
        ref="form"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.native.prevent
      >
        <el-form-item label="Tiền phạt (VNĐ)" prop="tienphat">
          <el-input
            v-model="form.tienphat"
            placeholder="VD: 500.000 (0 = không phạt)"
            clearable
            @blur="form.tienphat = formatInputPrice(form.tienphat)"
          />
        </el-form-item>
        <el-form-item label="Nội dung vi phạm" prop="noidungvipham">
          <el-input
            v-model="form.noidungvipham"
            type="textarea"
            :rows="6"
            :maxlength="maxLength"
            show-word-limit
            placeholder="Nhập nội dung vi phạm"
          />
        </el-form-item>
      </el-form>
      <div class="sua-vipham__hint">
        Ô để trống sẽ được giữ nguyên giá trị cũ (không xóa trắng được).
      </div>
    </div>

    <span slot="footer">
      <el-button :disabled="saving" @click="handleClose">Hủy</el-button>
      <el-button type="primary" :loading="saving" @click="handleSave">Lưu</el-button>
    </span>
  </el-dialog>
</template>

<script>
import { suaViPhamBienBan } from "@/api/ticket";
import {
  NOIDUNG_VIPHAM_MAX,
  getNoiDungViPham,
  getTruongNoiDung,
  getSuaViPhamInfo,
} from "@/utils/suaViPham";

// Bỏ dấu phân cách / đơn vị tiền: "500.000", "500,000đ", "500 000 VNĐ" -> "500000"
function normalizePrice(value) {
  return String(value == null ? "" : value)
    .trim()
    .replace(/\s*(vnđ|vnd|đ)$/i, "")
    .replace(/[.,\s]/g, "");
}

export default {
  name: "SuaViPhamDialog",
  props: {
    visible: { type: Boolean, default: false },
    ticket: { type: Object, default: null },
  },
  data() {
    const validateTienphat = (rule, value, callback) => {
      const v = normalizePrice(value);
      if (v === "") return callback();
      if (!/^\d+$/.test(v)) return callback(new Error("Tiền phạt phải là số"));
      if (v.replace(/^0+(?=\d)/, "").length > 9) {
        return callback(new Error("Tiền phạt tối đa 9 chữ số"));
      }
      callback();
    };
    return {
      saving: false,
      maxLength: NOIDUNG_VIPHAM_MAX,
      form: { tienphat: "", noidungvipham: "" },
      rules: {
        tienphat: [{ validator: validateTienphat, trigger: "blur" }],
        noidungvipham: [
          {
            max: NOIDUNG_VIPHAM_MAX,
            message: "Nội dung vi phạm tối đa " + NOIDUNG_VIPHAM_MAX + " ký tự",
            trigger: "blur",
          },
        ],
      },
    };
  },
  computed: {
    truongNoiDung() {
      return getTruongNoiDung(this.ticket);
    },
    suaInfo() {
      return getSuaViPhamInfo(this.ticket);
    },
    goc() {
      return (this.suaInfo && this.suaInfo.goc) || {};
    },
  },
  watch: {
    visible: {
      immediate: true,
      handler(val) {
        if (val) this.fillForm();
      },
    },
  },
  methods: {
    fillForm() {
      const t = this.ticket || {};
      const tienphat =
        t.tienphat === null || t.tienphat === undefined ? "" : String(t.tienphat);
      this.form = {
        tienphat: this.formatInputPrice(tienphat),
        noidungvipham: getNoiDungViPham(t),
      };
      this.$nextTick(() => {
        if (this.$refs.form) this.$refs.form.clearValidate();
      });
    },
    formatPrice(value) {
      const v = normalizePrice(value);
      if (!/^\d+$/.test(v)) return value || 0;
      return Number(v).toLocaleString("vi-VN");
    },
    formatInputPrice(value) {
      const v = normalizePrice(value);
      if (!/^\d+$/.test(v)) return value;
      return v.replace(/^0+(?=\d)/, "").replace(/(\d)(?=(\d\d\d)+(?!\d))/g, "$1.");
    },
    handleClose() {
      if (this.saving) return;
      this.$emit("update:visible", false);
    },
    handleSave() {
      this.$refs.form.validate((valid) => {
        if (!valid) return;

        const tienphat = normalizePrice(this.form.tienphat);
        const noidung = (this.form.noidungvipham || "").trim();
        if (tienphat === "" && noidung === "") {
          this.$message.error("Chưa nhập tiền phạt hoặc nội dung vi phạm");
          return;
        }

        const body = new FormData();
        body.append("id", this.ticket.id);
        if (tienphat !== "") body.append("tienphat", tienphat);
        if (noidung !== "") body.append("noidungvipham", noidung);

        this.saving = true;
        suaViPhamBienBan(body)
          .then((res) => {
            if (Number(res.status) !== 200) {
              this.$message.error(res.message || "Cập nhật không thành công");
              return;
            }
            const data = res.data || {};
            this.$message.success(res.message || "Cập nhật thành công");
            if (data.canh_bao) {
              this.$alert(data.canh_bao, "Cảnh báo", {
                type: "warning",
                confirmButtonText: "Đã hiểu",
              });
            }
            this.saving = false;
            this.$emit("saved", data);
            this.$emit("update:visible", false);
          })
          .catch(() => {
            this.$message.error("Cập nhật không thành công");
          })
          .finally(() => {
            this.saving = false;
          });
      });
    },
  },
};
</script>

<style scoped>
.sua-vipham__info {
  margin-bottom: 12px;
  line-height: 1.6;
}
.sua-vipham__goc {
  white-space: pre-wrap;
  word-break: break-word;
}
.sua-vipham__hint {
  color: #909399;
  font-size: 12px;
}
</style>
