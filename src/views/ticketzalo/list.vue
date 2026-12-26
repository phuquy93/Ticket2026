<template>
  <div class="app-container tz">
    <LuongTabs ref="tabs" :value="luong" :tabs="tabs" @input="changeTab" />

    <!-- Bộ lọc -->
    <div class="tz-filter" @keyup.enter="search">
      <el-select v-model="form.approved" placeholder="Trạng thái" @change="search">
        <el-option value="" label="Tất cả trạng thái" />
        <el-option v-for="s in statuses" :key="s.approved" :value="s.approved" :label="s.label" />
      </el-select>
      <el-input v-model="form.id" placeholder="ID ticket" clearable />
      <el-input v-model="form.name" placeholder="Tên khách" clearable />
      <el-input v-model="form.phone" placeholder="Số điện thoại" clearable />
      <el-input v-model="form.pbn" placeholder="Số phiếu" clearable />
      <el-select
        v-model="form.store"
        placeholder="Chi nhánh xử lý"
        filterable
        multiple
        collapse-tags
        :loading="loadingStore"
        :disabled="lockStore"
      >
        <el-option v-for="s in storeOptions" :key="s.code" :value="s.code" :label="s.name" />
      </el-select>
      <el-select v-model="form.tag" placeholder="Tag AI" filterable clearable>
        <el-option
          v-for="t in tags"
          :key="t.type_chat_luong_cuoc_goi"
          :value="t.type_chat_luong_cuoc_goi"
          :label="t.type_chat_luong_cuoc_goi"
        />
      </el-select>
      <el-date-picker
        v-model="form.dates"
        type="daterange"
        value-format="yyyy-MM-dd"
        format="dd/MM/yyyy"
        start-placeholder="Từ ngày"
        end-placeholder="Đến ngày"
        range-separator="-"
      />
      <el-button type="primary" icon="el-icon-search" @click="search">Tìm kiếm</el-button>
    </div>

    <el-table v-loading="loading" :data="rows" border style="width: 100%">
      <el-table-column label="ID" width="110" fixed="left">
        <template slot-scope="{ row }">
          <a class="tz-id" @click="openDetail(row)">{{ row.id }}</a>
          <el-button size="mini" type="primary" @click="openDetail(row)">Chi tiết</el-button>
        </template>
      </el-table-column>
      <el-table-column label="Trạng thái" width="150">
        <template slot-scope="{ row }">
          <el-tag size="small" class="tz-wrap" :type="status(row).tag">{{ status(row).label }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="Tag AI" width="150" prop="type_chat_luong_cuoc_goi" />
      <el-table-column label="Nội dung tin nhắn" min-width="260">
        <template slot-scope="{ row }">
          <div class="tz-clamp" :title="row.description">{{ row.description }}</div>
          <div v-if="row.flag_content.ai_summary" class="tz-sub tz-clamp" :title="row.flag_content.ai_summary">
            AI: {{ row.flag_content.ai_summary }}
          </div>
        </template>
      </el-table-column>
      <el-table-column label="Khách hàng" width="160">
        <template slot-scope="{ row }">
          <div>{{ row.name || '—' }}</div>
          <div class="tz-sub">{{ row.phone }}</div>
        </template>
      </el-table-column>
      <el-table-column label="Số phiếu" width="140" prop="pbn" />
      <el-table-column label="Chi nhánh" width="210">
        <template slot-scope="{ row }">
          <div>Xử lý: {{ row.code_store_rate }} {{ row.store_name_rate }}</div>
          <div class="tz-sub">Nhận: {{ row.flag_content.code_store_nhan || row.code_store }}</div>
        </template>
      </el-table-column>
      <el-table-column label="Thời gian" width="170">
        <template slot-scope="{ row }">
          <div>Nhắn: {{ row.ngayvipham | ngayGio }}</div>
          <div class="tz-sub">Tạo: {{ row.created_at | ngayGio }}</div>
        </template>
      </el-table-column>
      <el-table-column v-if="isKhieuNai" label="Vi phạm" width="220">
        <template slot-scope="{ row }">
          <template v-if="row.personnel_name">
            <div>{{ row.personnel_name }} {{ (row.flag_index.user || {}).FullName }}</div>
            <div class="tz-sub">{{ row.code_store }} {{ row.store_name }}</div>
            <div class="tz-sub tz-clamp" :title="row.flag_content.personnel_note">
              {{ row.flag_content.personnel_note }}
            </div>
          </template>
        </template>
      </el-table-column>
      <el-table-column v-if="isKhieuNai" label="Tiền phạt" width="110" align="right">
        <template slot-scope="{ row }">{{ row.tienphat | tien }}</template>
      </el-table-column>
      <el-table-column label="Xử lý" width="200">
        <template slot-scope="{ row }">
          <div>{{ row.name_user }}</div>
          <div v-if="row.time_handle" class="tz-sub">{{ row.time_handle | ngayGio }}</div>
          <div class="tz-sub tz-clamp" :title="row.flag_content.note_user">{{ row.flag_content.note_user }}</div>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      :page-size="20"
      layout="total, prev, pager, next"
      :total="total"
      :current-page="page"
      style="margin-top: 12px"
      @current-change="loadList"
    />

    <TicketDetail
      v-if="detail"
      :key="detail.id"
      :detail="detail"
      :luong="detail.type_ticket || luong"
      :rule="rule"
      @close="detail = null"
      @updated="onUpdated"
    />
  </div>
</template>

<script>
import { getListZalo, getTagsZalo } from '@/api/ticketZalo'
import { removeData } from '@/utils/auth'
import TicketDetail from './components/TicketDetail'
import LuongTabs from './components/LuongTabs'
import { STATUSES, KHIEUNAI, RULE, getStatus, getTabs, userField, toObject } from './config'
import filters from './filters'

export default {
  name: 'TicketZaloList',
  components: { TicketDetail, LuongTabs },
  filters,
  data() {
    return {
      luong: '',
      form: { id: '', name: '', phone: '', pbn: '', store: [], tag: '', dates: null, approved: '' },
      rows: [],
      total: 0,
      page: 1,
      loading: false,
      loadingStore: false,
      tags: [],
      detail: null,
      // Đánh số lượt gọi: đổi tab / lọc nhanh thì bỏ kết quả của lượt cũ về trễ
      listSeq: 0
    }
  },
  computed: {
    user() {
      return this.$store.state.user.user
    },
    rule() {
      return Number(userField(this.user, 'rule'))
    },
    userStores() {
      return userField(this.user, 'code_store').split(',').filter(Boolean)
    },
    tabs() {
      return getTabs(this.rule)
    },
    isKhieuNai() {
      return this.luong === KHIEUNAI
    },
    statuses() {
      return STATUSES[this.luong] || []
    },
    // GSNS được lọc mọi chi nhánh, quyền khác chỉ trong các chi nhánh của mình
    limitStore() {
      return this.userStores.length > 0 && this.rule !== RULE.GSNS
    },
    lockStore() {
      return this.limitStore && this.userStores.length === 1
    },
    storeOptions() {
      const stores = this.$store.state.store.stores
      return this.limitStore ? stores.filter((s) => this.userStores.includes(s.code)) : stores
    }
  },
  watch: {
    // Cùng trang mà URL đổi bộ lọc (vd bấm link khác) thì lọc lại
    '$route.query'(query) {
      if (this.$route.path !== '/manage/ticket-zalo/list' || !Object.keys(query).length) return
      this.applyQuery()
      this.loadList(1)
    }
  },
  created() {
    if (!this.tabs.length) return
    this.form.store = [...this.userStores]
    this.applyQuery()
    if (!this.$store.state.store.stores.length) {
      this.loadingStore = true
      this.$store
        .dispatch('store/getStores')
        .catch(() => {})
        .then(() => {
          this.loadingStore = false
        })
    }
    this.loadTags()
    this.loadList(1)
  },
  methods: {
    // Bộ lọc từ trang biểu đồ: ?luong=khieunai&approved=0 (hoặc ?id=123)
    applyQuery() {
      const { luong, approved, id } = this.$route.query
      const tab = this.tabs.find((t) => t.key === luong) || this.tabs[0]
      this.luong = tab.key
      const st = this.statuses.find((s) => String(s.approved) === String(approved))
      this.form.approved = st ? st.approved : ''
      this.form.id = String(id || '')
    },
    status(row) {
      return getStatus(row.type_ticket || this.luong, row.approved)
    },
    changeTab(key) {
      this.luong = key
      this.form.approved = ''
      this.rows = []
      this.total = 0
      this.loadList(1)
    },
    search() {
      this.loadList(1)
    },
    openDetail(row) {
      this.detail = row
    },
    onUpdated() {
      this.detail = null
      // Vừa xử lý xong -> gọi mới, không dùng lại số cũ
      this.$refs.tabs.reload(true)
      this.loadList(this.page)
    },
    async loadTags() {
      try {
        const res = await getTagsZalo()
        if (Array.isArray(res.data)) {
          this.tags = res.data.filter((t) => t.type_chat_luong_cuoc_goi)
        }
      } catch (e) {
        // request() đã báo lỗi
      }
    },
    async loadList(page) {
      const seq = ++this.listSeq
      const f = this.form
      const dates = f.dates || []
      const stores = f.store.length || !this.limitStore ? f.store : this.userStores
      this.page = page
      this.loading = true
      try {
        const res = await getListZalo({
          luong: this.luong,
          page,
          approved: f.approved,
          id: f.id.trim(),
          name: f.name.trim(),
          phone: f.phone.trim(),
          pbn: f.pbn.trim(),
          store: stores.join(','),
          type_chat_luong_cuoc_goi: f.tag,
          date_cre_date_start: dates[0] ? dates[0] + ' 00:00:00' : '',
          date_cre_date_end: dates[1] ? dates[1] + ' 23:59:59' : ''
        })
        if (seq !== this.listSeq) return
        if (Number(res.status) !== 200) {
          this.$message.error(res.message || 'Không tải được danh sách ticket')
          // 400 = thiếu / hết hạn token -> đăng nhập lại
          if (Number(res.status) === 400) {
            removeData('ticket_user')
            this.$router.push('/login')
          }
          return
        }
        const data = res.data || {}
        this.total = Number(data.TotalItem) || 0
        const rows = this.total && Array.isArray(data.data) ? data.data : []
        // Vừa xử lý dòng cuối của trang cuối -> lùi về trang trước
        if (!rows.length && this.total && page > 1) {
          this.loadList(page - 1)
          return
        }
        this.rows = rows.map((r) => ({
          ...r,
          flag_content: toObject(r.flag_content),
          flag_index: toObject(r.flag_index)
        }))
      } catch (e) {
        // request() đã báo lỗi
      } finally {
        if (seq === this.listSeq) this.loading = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.tz-filter {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
  .el-date-editor {
    width: 100%;
  }
}
.tz-id {
  display: block;
  margin-bottom: 4px;
  color: #409eff;
}
.tz-sub {
  color: #909399;
  font-size: 12px;
}
.tz-clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  word-break: break-word;
}
.tz-wrap {
  height: auto;
  white-space: normal;
}
</style>
