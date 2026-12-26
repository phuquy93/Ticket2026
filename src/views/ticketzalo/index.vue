<template>
  <div class="tz-dash">
    <div class="tz-dash-head">
      <span class="tz-dash-icon"><i class="fas fa-comments" aria-hidden="true" /></span>
      <div>
        <h2>Ticket tin nhắn Zalo</h2>
        <p>
          Tổng quan trạng thái · {{ tong | so }} ticket ·
          <router-link :to="listUrl('')">Xem tất cả</router-link>
        </p>
      </div>
    </div>

    <div class="tz-dash-body">
      <LuongTabs v-model="luong" :tabs="tabs" />
      <div v-loading="loading" class="tz-dash-grid">
        <div class="tz-cards">
          <router-link
            v-for="s in items"
            :key="s.approved"
            :to="listUrl(s.approved)"
            class="tz-card"
            :style="{ background: s.color }"
          >
            <div class="tz-card-top">
              <span>{{ s.label }}</span>
              <em>{{ s.percent }}%</em>
            </div>
            <div class="tz-card-num">{{ s.count | so }}</div>
            <span class="tz-card-link">Xem ›</span>
          </router-link>
        </div>
        <div class="tz-chart">
          <h3>Số lượng theo trạng thái</h3>
          <BieuDo :items="items" @choose="(approved) => $router.push(listUrl(approved))" />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { getCountTrangThaiZalo } from '@/api/ticketZalo'
import { removeData } from '@/utils/auth'
import LuongTabs from './components/LuongTabs'
import BieuDo from './components/BieuDo'
import { STATUSES, userField, getTabs } from './config'

export default {
  name: 'TicketZaloDashboard',
  components: { LuongTabs, BieuDo },
  filters: {
    so: (n) => Number(n || 0).toLocaleString('en-US')
  },
  data() {
    const rule = Number(userField(this.$store.state.user.user, 'rule'))
    const tabs = getTabs(rule)
    return {
      tabs,
      luong: tabs.length ? tabs[0].key : '',
      dem: {},
      loading: false,
      seq: 0
    }
  },
  computed: {
    tong() {
      return (STATUSES[this.luong] || []).reduce((sum, s) => sum + (this.dem[s.approved] || 0), 0)
    },
    items() {
      return (STATUSES[this.luong] || []).map((s) => {
        const count = this.dem[s.approved] || 0
        return { ...s, count, percent: this.tong ? Math.round((count / this.tong) * 100) : 0 }
      })
    }
  },
  watch: {
    luong() {
      this.load()
    }
  },
  created() {
    if (this.luong) this.load()
  },
  methods: {
    listUrl(approved) {
      const query = { luong: this.luong }
      if (approved !== '') query.approved = String(approved)
      return { path: '/manage/ticket-zalo/list', query }
    },
    async load() {
      // Đổi tab nhanh thì bỏ kết quả của lượt gọi cũ về trễ
      const seq = ++this.seq
      this.dem = {}
      this.loading = true
      try {
        const res = await getCountTrangThaiZalo(this.luong)
        if (seq !== this.seq) return
        if (Number(res.status) !== 200) {
          this.$message.error(res.message || 'Không tải được số lượng ticket')
          // 400 = thiếu / hết hạn token -> đăng nhập lại
          if (Number(res.status) === 400) {
            removeData('ticket_user')
            this.$router.push('/login')
          }
          return
        }
        const dem = {}
        if (Array.isArray(res.data)) {
          res.data.forEach((a) => {
            dem[a.approved] = Number(a.count_ticket) || 0
          })
        }
        this.dem = dem
      } catch (e) {
        // request() đã báo lỗi
      } finally {
        if (seq === this.seq) this.loading = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.tz-dash {
  min-height: calc(100vh - 50px);
  padding: 16px;
  background: #f0f2f5;
}
.tz-dash-head,
.tz-dash-body {
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.tz-dash-head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  padding: 20px 24px;
  h2 {
    margin: 0;
    color: #1f2d3d;
    font-size: 20px;
    font-weight: 700;
  }
  p {
    margin: 4px 0 0;
    color: #909399;
    font-size: 13px;
  }
  a {
    color: #4f6ef7;
  }
}
.tz-dash-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: #eef2ff;
  color: #4f6ef7;
  font-size: 22px;
}
.tz-dash-body {
  padding: 20px;
}
.tz-dash-grid {
  display: grid;
  grid-template-columns: minmax(320px, 1fr) minmax(0, 1.2fr);
  gap: 16px;
  align-items: start;
}
.tz-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.tz-card {
  position: relative;
  min-height: 96px;
  padding: 16px 18px;
  border-radius: 12px;
  color: #fff;
  transition: transform 0.15s, box-shadow 0.15s;
  &:hover {
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
    transform: translateY(-2px);
  }
}
.tz-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  em {
    padding: 2px 10px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.28);
    font-size: 12px;
    font-style: normal;
  }
}
.tz-card-num {
  margin-top: 10px;
  font-size: 30px;
  font-weight: 700;
}
.tz-card-link {
  position: absolute;
  right: 16px;
  bottom: 14px;
  font-size: 12px;
}
.tz-chart {
  min-width: 0;
  h3 {
    margin: 0 0 8px;
    color: #606266;
    font-size: 14px;
    font-weight: 600;
  }
}
@media (max-width: 992px) {
  .tz-dash-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
