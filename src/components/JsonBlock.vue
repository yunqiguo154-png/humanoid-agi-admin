<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  value: unknown
  emptyText?: string
}>()

const formattedValue = computed(() => {
  if (props.value === null || props.value === undefined || props.value === '') {
    return ''
  }

  return JSON.stringify(props.value, null, 2)
})
</script>

<template>
  <pre class="json-block">{{ formattedValue || emptyText || '暂无数据' }}</pre>
</template>

<style scoped>
.json-block {
  min-height: 120px;
  margin: 0;
  padding: 12px;
  overflow: auto;
  color: #d6deeb;
  background: #171923;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
