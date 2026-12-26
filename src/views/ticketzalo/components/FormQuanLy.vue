<template>
  <div>
    <Field label="Note xử lý KH" required odd>
      <el-input v-model="note_user" type="textarea" :rows="3" />
    </Field>
    <Field label="Mã NV vi phạm" required>
      <div class="tz-row">
        <el-input v-model="ma" placeholder="Mã nhân viên" @input="nv = null" @keyup.enter.native="traNhanVien(ma)" />
        <el-button type="primary" :loading="loadingNv" @click="traNhanVien(ma)">Load</el-button>
        <el-button type="success" icon="el-icon-user" title="Chọn từ danh sách" @click="showChon = true" />
      </div>
      <strong v-if="nv" style="font-size: 14px">
        (Tên: {{ nv.FullName }}, Phòng ban: {{ nv.DepartMentName }}, Chức vụ: {{ nv.TenChucDanh }}, Chi nhánh: {{ nv.SiteName }} - {{ nv.SiteId }})
      </strong>
      <div v-if="goiY.length" class="tz-row tz-goiy">
        <span class="tz-note">Theo phiếu:</span>
        <el-button v-for="(g, i) in goiY" :key="i" size="mini" plain @click="traNhanVien(g.ma)">{{ g.vaiTro }}: {{ g.ma }} {{ g.ten }}</el-button>
      </div>
    </Field>
    <Field label="Nội dung vi phạm" required odd>
      <el-input v-model="personnel_note" type="textarea" :rows="3" />
    </Field>
    <Field label="Xử lý vi phạm">
      <el-radio-group v-model="type_xu_ly" class="tz-radio">
        <el-radio v-for="h in hinhThuc" :key="h.value" :label="h.value">{{ h.label }}</el-radio>
      </el-radio-group>
    </Field>

    <el-dialog title="Danh sách nhân viên" :visible.sync="showChon" width="900px" append-to-body>
      <ChonNhanVien v-if="showChon" :code-store="detail.code_store_rate || detail.code_store" @choose="chon" />
    </el-dialog>
  </div>
</template>

<script>
import { getNhanVienTheoMa } from '@/api/ticketZalo'
import { HINH_THUC_XU_LY } from '../config'
import ChonNhanVien from './ChonNhanVien'
import Field from './Field'

export default {
  name: 'TicketZaloFormQuanLy',
  components: { ChonNhanVien, Field },
  props: {
    detail: { type: Object, required: true },
    // Nhân viên lấy từ phiếu: [{ ma, ten, vaiTro }]
    goiY: { type: Array, default: () => [] }
  },
  data() {
    // Yêu cầu xử lý lại (5): điền sẵn nội dung lần trước
    const d = this.detail
    return {
      hinhThuc: HINH_THUC_XU_LY,
      ma: d.personnel_name || '',
      nv: (d.personnel_name && d.flag_index.user) || null,
      personnel_note: d.flag_content.personnel_note || '',
      note_user: d.flag_content.note_user || '',
      type_xu_ly: Number(d.type_xu_ly) || 0,
      loadingNv: false,
      showChon: false
    }
  },
  methods: {
    chon(nv) {
      this.showChon = false
      this.traNhanVien(nv.EmployeeId)
    },
    async traNhanVien(value) {
      const ma = String(value || '').trim()
      if (!ma) {
        this.$message.warning('Vui lòng nhập mã nhân viên')
        return
      }
      this.ma = ma
      this.nv = null
      this.loadingNv = true
      try {
        const res = await getNhanVienTheoMa(this.detail.id, ma)
        if (ma !== this.ma) return // đã đổi mã trong lúc chờ
        if (Number(res.status) === 200 && Number(res.code) === 0 && res.data) {
          this.nv = res.data
        } else {
          this.$message.error(res.message || 'Không tìm thấy nhân viên')
        }
      } catch (e) {
        this.$message.error('Không tra được thông tin nhân viên')
      } finally {
        this.loadingNv = false
      }
    },
    // Trả về dữ liệu gửi đi, null nếu chưa hợp lệ
    getFields() {
      const personnel_note = this.personnel_note.trim()
      const note_user = this.note_user.trim()
      if (!this.nv) {
        this.$message.warning('Vui lòng nhập mã và bấm Load để lấy thông tin nhân viên vi phạm')
        return null
      }
      if (!personnel_note || !note_user) {
        this.$message.warning('Vui lòng nhập note xử lý và nội dung vi phạm')
        return null
      }
      return {
        personnel_name: this.ma.trim(),
        FullName: this.nv.FullName,
        SiteId: this.nv.SiteId,
        SiteName: this.nv.SiteName,
        TenChucDanh: this.nv.TenChucDanh,
        DepartMentName: this.nv.DepartMentName,
        personnel_note,
        note_user,
        type_xu_ly: this.type_xu_ly
      }
    }
  }
}
</script>

<style scoped>
.tz-goiy {
  align-items: center;
  margin-top: 8px;
}
.tz-radio .el-radio {
  margin-bottom: 8px;
}
</style>
