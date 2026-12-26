<template>
  <el-dialog
    visible
    title="Chi tiết"
    custom-class="tz-dialog"
    :close-on-click-modal="false"
    @close="$emit('close')"
  >
    <div class="tz-popup">
      <div class="tz-header">
        <div class="tz-header-left">
          <span><b>ID:</b> {{ detail.id }}</span>
          <span><b>Loại:</b> {{ tabLabel }}</span>
          <span><b>Trạng thái:</b><span class="tz-st" :class="status.tag">{{ status.label }}</span></span>
          <a v-if="linkChat" :href="linkChat" target="_blank" rel="noopener noreferrer">Mở hội thoại Zalo</a>
        </div>
        <div class="tz-actions">
          <el-button
            v-for="a in actions"
            :key="a.approved"
            class="tz-act"
            size="small"
            :type="a.type"
            :loading="saving"
            @click="submit(a)"
          >{{ a.label }}</el-button>
          <el-button size="small" icon="el-icon-close" @click="$emit('close')">Đóng</el-button>
        </div>
        <div v-if="detail.id_bienban" class="tz-header-note"><b>Số BBVP:</b> {{ detail.id_bienban }}</div>
        <div v-if="detail.loai_vi_pham || detail.note_pmns" class="tz-header-note">
          <b>Nội dung:</b> {{ [detail.loai_vi_pham, detail.note_pmns].filter(Boolean).join(', ') }}
        </div>
      </div>

      <div class="tz-grid">
        <Card title="THÔNG TIN KHÁCH HÀNG" icon="el-icon-user" :fields="khachHang" />
        <Card title="THÔNG TIN XỬ LÝ" icon="el-icon-setting" :fields="thongTinXuLy" />

        <Card
          v-if="showNoiDung"
          title="NỘI DUNG XỬ LÝ"
          icon="el-icon-view"
          :fields="noiDungXuLy"
          :full="isKhieuNai ? !showThamDinh : !showZalo"
        >
          <FormHoTro v-if="form === 'hotro'" ref="form" />
          <FormQuanLy v-else-if="form === 'quanly'" ref="form" :detail="detail" :goi-y="phieu.goiY" />
        </Card>
        <Card
          v-if="showThamDinh"
          title="ĐÁNH GIÁ &amp; THẨM ĐỊNH"
          icon="el-icon-star-off"
          :fields="thamDinh"
          :full="!showNoiDung"
        >
          <FormThamDinh v-if="form === 'thamdinh'" ref="form" :detail="detail" :tieu-chi="tieuChi" />
        </Card>

        <Card
          v-if="showZalo"
          title="THÔNG TIN ZALO"
          icon="el-icon-chat-dot-round"
          :fields="zalo"
          :full="isKhieuNai || !showNoiDung"
        >
          <Field v-if="lichSu.length" label="Lịch sử cập nhật" odd>
            <div v-for="(h, i) in lichSu" :key="i">
              <span class="tz-note">{{ h.thoi_gian }} · {{ h.nguon }}</span>
              <div v-for="c in h.changes" :key="c.field">{{ c.field }}: <s>{{ c.cu }}</s> → <b>{{ c.moi }}</b></div>
            </div>
          </Field>
        </Card>

        <Card v-if="images.length || hasFile || form === 'quanly'" title="TÀI LIỆU ĐÍNH KÈM" icon="el-icon-paperclip" full>
          <div v-if="images.length || hasFile" class="tz-docs">
            <div v-if="images.length">
              <h4>Ảnh khách gửi</h4>
              <div class="tz-images">
                <el-image v-for="src in images" :key="src" :src="src" :preview-src-list="images" fit="cover" />
              </div>
            </div>
            <div v-if="anhQL.length">
              <h4>Hình ảnh xử lý</h4>
              <div class="tz-images">
                <el-image v-for="src in anhQL" :key="src" :src="src" :preview-src-list="anhQL" fit="cover" />
              </div>
            </div>
            <div v-if="detail.mp3">
              <h4>File ghi âm</h4>
              <a :href="uploadUrl(detail.mp3)" target="_blank" rel="noopener">Link ghi âm</a>
            </div>
            <div v-if="detail.pdf">
              <h4>File PDF</h4>
              <a :href="uploadUrl(detail.pdf + '.pdf')" target="_blank" rel="noopener">Link PDF</a>
            </div>
          </div>
          <TaiLieuUpload v-if="form === 'quanly'" ref="files" />
        </Card>

        <Card :title="'CHI TIẾT BIÊN NHẬN ' + (detail.pbn || '')" icon="el-icon-document" full>
          <div v-loading="loadingPhieu" style="padding: 0 15px 15px">
            <el-table :data="phieu.hang" border :empty-text="phieu.message || 'Phiếu không có hàng hoá'">
              <el-table-column label="Mã hàng" prop="ma" width="140" />
              <el-table-column label="Tên hàng" prop="ten" />
              <el-table-column label="Số lượng" prop="sl" width="100" />
              <el-table-column label="Thành tiền" width="140" align="right">
                <template slot-scope="{ row }">{{ row.tien | tien }}</template>
              </el-table-column>
            </el-table>
          </div>
        </Card>
      </div>
    </div>
  </el-dialog>
</template>

<script>
import { getTieuChiZalo, updateTicketZalo } from '@/api/ticketZalo'
import {
  TABS,
  KHIEUNAI,
  ACTIONS,
  HINH_THUC_XU_LY,
  getStatus,
  getFormXuLy,
  formatMoney,
  safeUrl
} from '../config'
import filters from '../filters'
import { traPhieu } from '../phieu'
import Card from './Card'
import Field from './Field'
import TaiLieuUpload from './TaiLieuUpload'
import FormHoTro from './FormHoTro'
import FormQuanLy from './FormQuanLy'
import FormThamDinh from './FormThamDinh'

const join = (...parts) => parts.filter(Boolean).join(' - ')

// Chỉ giữ dòng có dữ liệu: dòng trống không hiện trong popup
const coDuLieu = (items) => items.filter((i) => i[1] !== '' && i[1] !== null && i[1] !== undefined)

const toText = (v) => {
  if (v === null || v === undefined || v === '') return '(trống)'
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

export default {
  name: 'TicketZaloDetail',
  components: { Card, Field, TaiLieuUpload, FormHoTro, FormQuanLy, FormThamDinh },
  filters,
  props: {
    detail: { type: Object, required: true },
    luong: { type: String, required: true },
    rule: { type: Number, required: true }
  },
  data() {
    return {
      saving: false,
      loadingPhieu: true,
      phieu: { message: '', hang: [], goiY: [] },
      tieuChi: []
    }
  },
  computed: {
    fc() {
      return this.detail.flag_content
    },
    isKhieuNai() {
      return this.luong === KHIEUNAI
    },
    tabLabel() {
      const tab = TABS.find((t) => t.key === this.luong)
      return tab ? tab.label : this.luong
    },
    status() {
      return getStatus(this.luong, this.detail.approved)
    },
    form() {
      return getFormXuLy(this.luong, this.detail.approved, this.rule)
    },
    actions() {
      return ACTIONS[this.form] || []
    },
    linkChat() {
      return safeUrl(this.fc.link_chat)
    },
    images() {
      return (Array.isArray(this.fc.images) ? this.fc.images : []).map(safeUrl).filter(Boolean)
    },
    anhQL() {
      const list = this.detail.multi_picture
      return (Array.isArray(list) ? list : []).map((a) => this.uploadUrl(a + '.png.webp'))
    },
    hasFile() {
      return !!(this.anhQL.length || this.detail.mp3 || this.detail.pdf)
    },
    khachHang() {
      const d = this.detail
      const p = this.phieu
      return coDuLieu([
        ['Tên KH', d.name],
        ['SĐT', d.phone],
        ['PBN', d.pbn],
        ['Ngày giao', filters.ngayGio(p.ngayGiao) || p.ngayGiao],
        ['NV bán hàng', p.nvBan],
        ['NV giao nhận', p.nvGiao],
        ['NV điều phối', p.nvDieu],
        ['Thời gian KH nhắn', filters.ngayGio(d.ngayvipham)],
        ['Ngày tạo ticket', filters.ngayGio(d.created_at)]
      ])
    },
    thongTinXuLy() {
      const d = this.detail
      const fc = this.fc
      const items = [
        ['Nội dung tin nhắn', d.description],
        ['AI tóm tắt', fc.ai_summary],
        ['Tag AI', d.type_chat_luong_cuoc_goi],
        ['NV khách nhắc tới', String(fc.nhan_vien_nhac_ten || '')],
        ['Chi nhánh nhận', fc.code_store_nhan || d.code_store],
        ['Chi nhánh xử lý', join(d.code_store_rate, d.store_name_rate)]
      ]
      if (this.isKhieuNai) {
        items.push(['CN có NV vi phạm', d.personnel_name ? join(d.code_store, d.store_name) : ''])
      }
      items.push(['Thời gian xử lý', filters.ngayGio(d.time_handle)], ['Tên QL xử lý', d.name_user])
      return coDuLieu(items)
    },
    // Đang có form nhập thì form tự hiện các mục này
    noiDungXuLy() {
      if (this.form === 'hotro' || this.form === 'quanly') return []
      const d = this.detail
      const items = [['Note xử lý KH', this.fc.note_user]]
      if (this.isKhieuNai) {
        const nv = d.flag_index.user || {}
        const hinhThuc = HINH_THUC_XU_LY.find((h) => h.value === Number(d.type_xu_ly))
        items.push(
          ['Mã NV vi phạm', join(d.personnel_name, nv.FullName)],
          ['Nội dung vi phạm', this.fc.personnel_note],
          ['Xử lý vi phạm', hinhThuc ? hinhThuc.label : '']
        )
      }
      return coDuLieu(items)
    },
    thamDinh() {
      if (this.form === 'thamdinh') return []
      const d = this.detail
      const loi = this.tieuChi.filter((t) => this.loiDaChon.includes(Number(t.id)))
      return coDuLieu([
        ['Nhận xét hướng xử lý', this.fc.note_user_expertise],
        ['Lỗi vi phạm', loi.map((t) => t.name).join(', ')],
        ['Tiền phạt', Number(d.tienphat) ? formatMoney(d.tienphat) : ''],
        ['Đề xuất hướng xử lý', d.note_nhan_xet_xu_ly],
        ['NV nhận xét', d.note_nhan_vien_nhan_xet]
      ])
    },
    zalo() {
      const fc = this.fc
      return coDuLieu([
        ['Tag phụ', String(fc.sub_tag || '')],
        ['Độ tin cậy AI', fc.ai_confidence],
        ['Mã tin nhắn Zalo', this.detail.idsystem],
        ['Zalo user ID', fc.zalo_user_id],
        ['OA ID', fc.oa_id],
        ['Conversation ID', fc.conversation_id]
      ])
    },
    showNoiDung() {
      return this.form === 'hotro' || this.form === 'quanly' || this.noiDungXuLy.length > 0
    },
    showThamDinh() {
      return this.isKhieuNai && (this.form === 'thamdinh' || this.thamDinh.length > 0)
    },
    showZalo() {
      return this.zalo.length > 0 || this.lichSu.length > 0
    },
    loiDaChon() {
      const list = this.detail.list_rate_ticket
      return Array.isArray(list) ? list.map(Number) : []
    },
    lichSu() {
      const list = this.fc.lich_su_cap_nhat
      return (Array.isArray(list) ? list : []).map((h) => ({
        thoi_gian: h.thoi_gian,
        nguon: h.nguon,
        changes: Object.keys(h.thay_doi || {}).map((field) => ({
          field,
          cu: toText((h.thay_doi[field] || {}).cu),
          moi: toText((h.thay_doi[field] || {}).moi)
        }))
      }))
    }
  },
  created() {
    this.loadPhieu()
    if (this.form === 'thamdinh' || this.loiDaChon.length) this.loadTieuChi()
  },
  methods: {
    uploadUrl(file) {
      return `${this.$apiTk}/public/uploads/${this.detail.id}/${file}`
    },
    async loadPhieu() {
      const phieu = await traPhieu(this.detail.pbn)
      this.phieu = { hang: [], goiY: [], ...phieu }
      this.loadingPhieu = false
    },
    async loadTieuChi() {
      try {
        const res = await getTieuChiZalo()
        const list = (res.data && res.data.data) || []
        this.tieuChi = list.filter((a) => Number(a.status) === 1)
      } catch (e) {
        // request() đã báo lỗi
      }
    },
    async submit({ approved, label }) {
      const formFields = this.$refs.form.getFields(approved)
      if (!formFields) return
      const fields = { approved, ...formFields }
      if (this.$refs.files) Object.assign(fields, this.$refs.files.getFields())
      try {
        await this.$confirm(`Xác nhận "${label}" cho ticket #${this.detail.id}?`, 'Xác nhận', {
          confirmButtonText: 'Đồng ý',
          cancelButtonText: 'Quay lại',
          type: 'warning'
        })
      } catch (e) {
        return
      }
      const data = new FormData()
      data.append('id', this.detail.id)
      data.append('status', 1)
      // Giá trị mảng -> key[] (list_rate, imageFiles)
      Object.keys(fields).forEach((key) => {
        const value = fields[key]
        if (Array.isArray(value)) value.forEach((v) => data.append(key + '[]', v))
        else if (value !== null && value !== undefined) data.append(key, value)
      })
      this.saving = true
      try {
        const res = await updateTicketZalo(data)
        if (Number(res.status) === 200) {
          this.$message.success(res.message || 'Cập nhật thành công')
          this.$emit('updated')
        } else {
          this.$message.error(res.message || 'Cập nhật không thành công')
        }
      } catch (e) {
        // request() đã báo lỗi
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style lang="scss">
@import "../popup.scss";
</style>
