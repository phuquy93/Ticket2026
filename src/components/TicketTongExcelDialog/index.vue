<template>
  <el-dialog
    title="Excel ticket tổng"
    :visible="visible"
    width="560px"
    append-to-body
    :close-on-click-modal="false"
    :before-close="handleClose"
  >
    <el-upload
      ref="uploadRef"
      class="tt-upload"
      drag
      action="#"
      accept=".xlsx,.xls"
      :auto-upload="false"
      :limit="1"
      :on-change="handleChange"
      :on-remove="handleRemove"
      :on-exceed="handleExceed"
    >
      <i class="el-icon-upload" />
      <div class="el-upload__text">
        Kéo thả file Excel vào đây hoặc <em>bấm để chọn file</em>
      </div>
      <div slot="tip" class="el-upload__tip">Chỉ nhận file .xlsx, .xls</div>
    </el-upload>

    <div v-if="result" class="tt-result" :class="'tt-result--' + result.type">
      <div class="tt-result__title">
        <i
          :class="
            result.type === 'success'
              ? 'el-icon-circle-check'
              : 'el-icon-warning-outline'
          "
        />
        {{ result.message }}
      </div>
      <ul v-if="result.items.length" class="tt-result__list">
        <li v-for="(item, i) in result.items" :key="i">{{ item }}</li>
      </ul>
    </div>

    <span slot="footer" class="tt-footer">
      <el-button icon="el-icon-download" @click="handleTemplate">
        Tải file mẫu
      </el-button>
      <div class="tt-footer__right">
        <el-button
          type="warning"
          plain
          :loading="loadingCheck"
          :disabled="!file || loadingImport"
          @click="handleSubmit(true)"
        >
          Kiểm tra
        </el-button>
        <el-button
          type="primary"
          icon="el-icon-upload2"
          :loading="loadingImport"
          :disabled="!file || loadingCheck"
          @click="handleSubmit(false)"
        >
          Import excel
        </el-button>
      </div>
    </span>
  </el-dialog>
</template>

<script>
import { importTicketTong, mauFileTicketTongUrl } from "@/api/ticket";

// Chuyển mảng data server trả về thành các dòng chữ để hiển thị
// Server có thể trả { loi: [...], nhom: [{ id_tong, list_id, so_ticket, tong_tien_phat }] }
function toLines(data) {
  if (!data) return [];
  if (!Array.isArray(data) && typeof data === "object" && (data.loi || data.nhom)) {
    const lines = [];
    (data.loi || []).forEach((x) => lines.push(String(x)));
    (data.nhom || []).forEach((g) => {
      const ids = Array.isArray(g.list_id) ? g.list_id.join(", ") : g.list_id;
      const tien = Number(g.tong_tien_phat || 0).toLocaleString("vi-VN");
      lines.push(
        `Nhóm ID tổng ${g.id_tong}: ${g.so_ticket} ticket (${ids}) – tổng tiền phạt ${tien}đ`
      );
    });
    return lines.slice(0, 200);
  }
  const arr = Array.isArray(data) ? data : [data];
  return arr
    .map((x) => (typeof x === "string" ? x : JSON.stringify(x)))
    .slice(0, 200);
}

export default {
  name: "TicketTongExcelDialog",
  props: {
    visible: { type: Boolean, default: false },
  },
  data() {
    return {
      file: null,
      loadingCheck: false,
      loadingImport: false,
      result: null,
    };
  },
  methods: {
    handleChange(file) {
      this.file = file;
      this.result = null;
    },
    handleRemove() {
      this.file = null;
      this.result = null;
    },
    // Chọn file mới khi đã có file => thay file cũ
    handleExceed(files) {
      this.$refs.uploadRef.clearFiles();
      this.$refs.uploadRef.handleStart(files[0]);
    },
    // Tải file mẫu (GET maufileimporttickettong)
    handleTemplate() {
      window.open(mauFileTicketTongUrl(), "_blank");
    },
    handleSubmit(kiemtra) {
      if (!this.file) {
        this.$message.error("Chưa chọn file Excel");
        return;
      }
      const formData = new FormData();
      formData.append("file_input_csv", this.file.raw);
      if (kiemtra) formData.append("kiemtra", 1);

      const loadingKey = kiemtra ? "loadingCheck" : "loadingImport";
      this[loadingKey] = true;
      this.result = null;

      importTicketTong(formData)
        .then((res) => {
          // Server trả file => tải về
          if (res.type === "file") {
            const link = document.createElement("a");
            link.href = URL.createObjectURL(res.blob);
            link.download = res.filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
            this.result = {
              type: "success",
              message: "Đã tải file kết quả: " + res.filename,
              items: [],
            };
            if (!kiemtra) this.$emit("done");
            return;
          }

          const data = res.data || {};
          const ok = Number(data.status) === 200;
          this.result = {
            type: ok ? "success" : "error",
            message:
              data.message ||
              (ok
                ? kiemtra
                  ? "File hợp lệ"
                  : "Import excel thành công"
                : kiemtra
                ? "File không hợp lệ"
                : "Import excel không thành công"),
            items: toLines(data.data),
          };
          if (ok) {
            this.$message.success(this.result.message);
            if (!kiemtra) {
              this.$emit("done");
              this.file = null;
              this.$refs.uploadRef.clearFiles();
            }
          } else {
            this.$message.error(this.result.message);
          }
        })
        .catch((err) => {
          this.result = {
            type: "error",
            message: "Lỗi kết nối: " + (err && err.message ? err.message : err),
            items: [],
          };
          this.$message.error("Không gọi được API");
        })
        .finally(() => {
          this[loadingKey] = false;
        });
    },
    handleClose() {
      if (this.loadingCheck || this.loadingImport) return;
      this.file = null;
      this.result = null;
      if (this.$refs.uploadRef) this.$refs.uploadRef.clearFiles();
      this.$emit("update:visible", false);
    },
  },
};
</script>

<style scoped>
.tt-upload >>> .el-upload,
.tt-upload >>> .el-upload-dragger {
  width: 100%;
}
.tt-result {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1.5;
}
.tt-result--success {
  background: #f0f9eb;
  color: #529b2e;
}
.tt-result--error {
  background: #fef0f0;
  color: #c45656;
}
.tt-result__title {
  font-weight: 600;
  word-break: break-word;
}
.tt-result__list {
  margin: 8px 0 0;
  padding-left: 18px;
  max-height: 200px;
  overflow: auto;
  word-break: break-word;
}
.tt-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.tt-footer__right {
  display: flex;
  gap: 8px;
}
</style>
