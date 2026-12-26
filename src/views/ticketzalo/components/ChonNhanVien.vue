<template>
  <div>
    <el-input v-model="keyword" placeholder="Tìm theo tên hoặc mã nhân viên" clearable @input="page = 1" />
    <el-table v-loading="loading" :data="pageRows" size="small" style="margin: 10px 0">
      <el-table-column label="Mã NV" prop="EmployeeId" width="120" />
      <el-table-column label="Tên" prop="FullName" />
      <el-table-column label="Phòng ban" prop="DepartMentName" />
      <el-table-column label="Chi nhánh" prop="SiteName" />
      <el-table-column width="80">
        <template slot-scope="{ row }">
          <el-button type="primary" size="mini" @click="$emit('choose', row)">Chọn</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      :current-page.sync="page"
      :page-size="10"
      :total="filtered.length"
      layout="total, prev, pager, next"
    />
  </div>
</template>

<script>
import { getNhanVienChiNhanh } from '@/api/ticketZalo'

export default {
  name: 'TicketZaloChonNhanVien',
  props: {
    codeStore: { type: String, default: '' }
  },
  data() {
    return { list: [], keyword: '', page: 1, loading: false }
  },
  computed: {
    filtered() {
      const q = this.keyword.trim().toLowerCase()
      if (!q) return this.list
      return this.list.filter((n) => `${n.EmployeeId} ${n.FullName}`.toLowerCase().includes(q))
    },
    pageRows() {
      return this.filtered.slice((this.page - 1) * 10, this.page * 10)
    }
  },
  async created() {
    this.loading = true
    try {
      const res = await getNhanVienChiNhanh(this.codeStore)
      if (Array.isArray(res.data)) this.list = res.data
    } catch (e) {
      this.$message.error('Không tải được danh sách nhân viên')
    } finally {
      this.loading = false
    }
  }
}
</script>
