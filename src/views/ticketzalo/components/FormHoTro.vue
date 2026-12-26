<template>
  <div>
    <Field label="Note xử lý KH" required odd>
      <el-input v-model="note" type="textarea" :rows="4" placeholder="Đã hỗ trợ khách gì, hoặc lý do hủy" />
    </Field>
  </div>
</template>

<script>
import Field from './Field'

export default {
  name: 'TicketZaloFormHoTro',
  components: { Field },
  data() {
    return { note: '' }
  },
  methods: {
    // Trả về dữ liệu gửi đi, null nếu chưa hợp lệ
    getFields(approved) {
      const note_user = this.note.trim()
      // Hủy: ghi chú chỉ khuyến nghị, không bắt buộc
      if (approved === 10 && !note_user) {
        this.$message.warning('Vui lòng nhập ghi chú đã hỗ trợ khách')
        return null
      }
      return { note_user }
    }
  }
}
</script>
