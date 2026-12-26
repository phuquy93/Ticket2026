<template>
  <div>
    <Field label="Nhận xét hướng xử lý / lý do" required odd>
      <el-input v-model="note_user_expertise" type="textarea" :rows="3" />
    </Field>
    <p class="tz-note tz-hint">Các mục dưới chỉ gửi khi chọn "Đợi ra biên bản":</p>
    <Field label="Bộ phận" required odd>
      <el-select v-model="cid_department" filterable placeholder="Chọn bộ phận" style="width: 100%">
        <el-option v-for="b in boPhan" :key="b.id" :value="b.id" :label="b.name" />
      </el-select>
    </Field>
    <Field label="Lỗi vi phạm" required>
      <el-checkbox-group v-model="list_rate">
        <el-checkbox v-for="t in tieuChi" :key="t.id" :label="Number(t.id)">{{ t.name }}</el-checkbox>
      </el-checkbox-group>
    </Field>
    <Field label="Tiền phạt" odd>
      <el-input v-model="tienPhatText" />
    </Field>
    <Field label="Đề xuất hướng xử lý">
      <el-input v-model="note_nhan_xet_xu_ly" type="textarea" />
    </Field>
    <Field label="NV nhận xét" odd>
      <el-input v-model="note_nhan_vien_nhan_xet" type="textarea" />
    </Field>
  </div>
</template>

<script>
import { getBoPhanZalo } from '@/api/ticketZalo'
import { formatMoney } from '../config'
import Field from './Field'

export default {
  name: 'TicketZaloFormThamDinh',
  components: { Field },
  props: {
    detail: { type: Object, required: true },
    tieuChi: { type: Array, default: () => [] }
  },
  data() {
    const d = this.detail
    return {
      boPhan: [],
      cid_department: d.department ? Number(d.department) : '',
      list_rate: Array.isArray(d.list_rate_ticket) ? d.list_rate_ticket.map(Number) : [],
      tienphat: Number(d.tienphat) || 0,
      note_user_expertise: d.flag_content.note_user_expertise || '',
      note_nhan_xet_xu_ly: d.note_nhan_xet_xu_ly || '',
      note_nhan_vien_nhan_xet: d.note_nhan_vien_nhan_xet || ''
    }
  },
  computed: {
    tienPhatText: {
      get() {
        return formatMoney(this.tienphat)
      },
      set(value) {
        this.tienphat = Number(String(value).replace(/\D/g, '')) || 0
      }
    }
  },
  async created() {
    try {
      const res = await getBoPhanZalo()
      const list = (res.data && res.data.data) || []
      this.boPhan = list
        .filter((b) => Number(b.status) === 1)
        .map((b) => ({ id: Number(b.id), name: b.name }))
    } catch (e) {
      // request() đã báo lỗi
    }
  },
  methods: {
    // Trả về dữ liệu gửi đi, null nếu chưa hợp lệ
    getFields(approved) {
      const note_user_expertise = this.note_user_expertise.trim()
      if (!note_user_expertise) {
        this.$message.warning('Vui lòng nhập nhận xét hướng xử lý / lý do')
        return null
      }
      if (approved !== 3) return { note_user_expertise }
      if (!this.cid_department || !this.list_rate.length) {
        this.$message.warning('Vui lòng chọn bộ phận và lỗi vi phạm')
        return null
      }
      return {
        note_user_expertise,
        list_rate: this.list_rate,
        cid_department: this.cid_department,
        tienphat: this.tienphat,
        note_nhan_xet_xu_ly: this.note_nhan_xet_xu_ly.trim(),
        note_nhan_vien_nhan_xet: this.note_nhan_vien_nhan_xet.trim()
      }
    }
  }
}
</script>

<style scoped>
.tz-hint {
  margin: 0 0 10px;
  padding: 0 15px;
}
.el-checkbox {
  display: block;
  white-space: normal;
}
</style>
