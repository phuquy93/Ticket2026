<template>
  <div class="tz-tabs">
    <button
      v-for="t in tabs"
      :key="t.key"
      type="button"
      class="tz-tab"
      :class="{ active: t.key === value }"
      @click="t.key !== value && $emit('input', t.key)"
    >
      <i :class="t.icon" aria-hidden="true" />
      <span>{{ t.label }}</span>
      <em v-if="canXuLy[t.key]" :title="canXuLy[t.key] + ' ticket cần xử lý'">{{ canXuLy[t.key] > 99 ? '99+' : canXuLy[t.key] }}</em>
    </button>
  </div>
</template>

<script>
import { getCountXuLyZalo } from '@/api/ticketZalo'

// Tab Phản ánh / Hỗ trợ kèm số cần xử lý, dùng cho trang biểu đồ và trang danh sách
export default {
  name: 'TicketZaloLuongTabs',
  props: {
    value: { type: String, default: '' },
    tabs: { type: Array, required: true }
  },
  data() {
    return { canXuLy: {}}
  },
  created() {
    this.reload()
  },
  methods: {
    async reload(force = false) {
      try {
        const res = await getCountXuLyZalo(force)
        if (!Array.isArray(res.data)) return
        const canXuLy = {}
        this.tabs.forEach((t) => {
          const row = res.data.find((a) => Number(a.type) === 8 && Number(a.doitra) === t.doitra)
          canXuLy[t.key] = row ? Number(row.count_ticket) || 0 : 0
        })
        this.canXuLy = canXuLy
      } catch (e) {
        // request() đã báo lỗi
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.tz-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 100%;
  margin-bottom: 16px;
  padding: 4px;
  border-radius: 10px;
  background: #eef1f6;
}
.tz-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 18px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #5b6779;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  i {
    color: #98a2b3;
    font-size: 15px;
  }
  &:hover {
    color: #1f2d3d;
  }
  &:focus-visible {
    outline: 2px solid #2f6ca8;
  }
  &.active {
    background: #fff;
    box-shadow: 0 1px 3px rgba(16, 24, 40, 0.14);
    color: #2f6ca8;
    i {
      color: #2f6ca8;
    }
  }
  em {
    min-width: 20px;
    padding: 0 6px;
    border-radius: 10px;
    background: #e5484d;
    color: #fff;
    font-size: 12px;
    font-style: normal;
    line-height: 20px;
    text-align: center;
  }
}
</style>
