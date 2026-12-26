<template>
  <div class="tz-field" :class="{ odd }">
    <label>{{ label }} <i v-if="required">*</i></label>
    <div>
      <slot>{{ value }}</slot>
    </div>
  </div>
</template>

<script>
// 1 dòng nhãn | giá trị trong popup; có slot thì hiện slot thay cho value
export default {
  name: 'TicketZaloField',
  props: {
    label: { type: String, required: true },
    value: { type: [String, Number], default: '' },
    required: { type: Boolean, default: false },
    odd: { type: Boolean, default: false }
  }
}
</script>
