<template>
  <div :style="{ width: '100%', height: height + 'px' }" />
</template>

<script>
import echarts from 'echarts'

// Biểu đồ cột ngang: số lượng theo trạng thái
export default {
  name: 'TicketZaloBieuDo',
  props: {
    // [{ approved, label, count, percent, color }]
    items: { type: Array, required: true }
  },
  computed: {
    height() {
      return Math.max(220, this.items.length * 50 + 40)
    }
  },
  watch: {
    // Đổi tab thì số dòng đổi -> chờ khung đổi chiều cao rồi vẽ lại
    items() {
      this.$nextTick(this.draw)
    }
  },
  mounted() {
    this.chart = echarts.init(this.$el)
    this.chart.on('click', (p) => this.$emit('choose', p.data.approved))
    window.addEventListener('resize', this.resize)
    this.draw()
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.resize)
    this.chart.dispose()
    this.chart = null
  },
  methods: {
    resize() {
      if (this.chart) this.chart.resize()
    },
    draw() {
      if (!this.chart) return
      this.chart.resize()
      // echarts vẽ từ dưới lên -> đảo lại cho đúng thứ tự
      const rows = [...this.items].reverse()
      const text = (d) => `${d.value.toLocaleString('en-US')}  (${d.percent}%)`
      const hidden = { axisLine: { show: false }, axisTick: { show: false }}
      this.chart.setOption(
        {
          grid: { left: 8, right: 96, top: 8, bottom: 8, containLabel: true },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            formatter: (p) => `${p[0].name}: ${text(p[0].data)}`
          },
          xAxis: {
            type: 'value',
            minInterval: 1,
            splitLine: { lineStyle: { color: '#f0f0f0' }},
            axisLabel: { color: '#909399' },
            ...hidden
          },
          yAxis: {
            type: 'category',
            data: rows.map((r) => r.label),
            axisLabel: { color: '#606266', fontSize: 13 },
            ...hidden
          },
          series: [
            {
              type: 'bar',
              barWidth: 16,
              data: rows.map((r) => ({
                value: r.count,
                percent: r.percent,
                approved: r.approved,
                itemStyle: { color: r.color, barBorderRadius: [0, 8, 8, 0] }
              })),
              label: {
                show: true,
                position: 'right',
                color: '#303133',
                fontWeight: 'bold',
                formatter: (p) => text(p.data)
              },
              animationDuration: 1000
            }
          ]
        },
        true
      )
    }
  }
}
</script>
