<template>
  <div class="tz-card-box" :class="{ full }">
    <header>
      <i :class="icon" />
      <h3>{{ title }}</h3>
    </header>
    <Field v-for="(f, i) in fields" :key="f[0]" :label="f[0]" :value="f[1]" :odd="i % 2 === 0" />
    <slot />
  </div>
</template>

<script>
import Field from './Field'

export default {
  name: 'TicketZaloCard',
  components: { Field },
  props: {
    title: { type: String, required: true },
    icon: { type: String, required: true },
    // [[nhãn, giá trị], ...]
    fields: { type: Array, default: () => [] },
    full: { type: Boolean, default: false }
  }
}
</script>
