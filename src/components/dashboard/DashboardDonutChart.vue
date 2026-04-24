<script setup>
import { computed } from 'vue'

const props = defineProps({
  segments: {
    type: Array,
    default: () => [],
  },
  totalLabel: {
    type: String,
    default: 'Total',
  },
})

const size = 176
const strokeWidth = 18
const radius = (size - strokeWidth) / 2
const circumference = 2 * Math.PI * radius

const total = computed(() =>
  props.segments.reduce((sum, segment) => sum + Number(segment?.value || 0), 0),
)

const chartSegments = computed(() => {
  let currentOffset = 0

  return props.segments.map((segment) => {
    const value = Number(segment?.value || 0)
    const ratio = total.value > 0 ? value / total.value : 0
    const dashLength = ratio * circumference
    const result = {
      ...segment,
      dashArray: `${dashLength} ${circumference - dashLength}`,
      dashOffset: -currentOffset,
      percentage: Math.round(ratio * 100),
    }

    currentOffset += dashLength
    return result
  })
})
</script>

<template>
  <div class="donut-card">
    <div class="chart-shell" aria-hidden="true">
      <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="chart-svg">
        <circle
          class="chart-track"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          :stroke-width="strokeWidth"
        />

        <circle
          v-for="segment in chartSegments"
          :key="segment.label"
          class="chart-segment"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          :stroke="segment.color"
          :stroke-width="strokeWidth"
          :stroke-dasharray="segment.dashArray"
          :stroke-dashoffset="segment.dashOffset"
        />
      </svg>

      <div class="chart-center">
        <strong>{{ total }}</strong>
        <span>{{ totalLabel }}</span>
      </div>
    </div>

    <div class="chart-legend">
      <article
        v-for="segment in chartSegments"
        :key="segment.label"
        class="legend-item"
      >
        <span class="legend-dot" :style="{ backgroundColor: segment.color }"></span>
        <div class="legend-copy">
          <strong>{{ segment.label }}</strong>
          <span>{{ segment.value }} • {{ segment.percentage }}%</span>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.donut-card {
  display: grid;
  gap: 1.25rem;
}

.chart-shell {
  position: relative;
  width: fit-content;
  margin: 0 auto;
}

.chart-svg {
  transform: rotate(-90deg);
}

.chart-track,
.chart-segment {
  fill: none;
}

.chart-track {
  stroke: #e7eef5;
}

.chart-segment {
  stroke-linecap: butt;
}

.chart-center {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  text-align: center;
}

.chart-center strong {
  color: #243142;
  font-size: 2rem;
  line-height: 1;
}

.chart-center span {
  color: #687488;
  font-size: 0.9rem;
  margin-top: 0.2rem;
}

.chart-legend {
  display: grid;
  gap: 0.75rem;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 0.95rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.88);
}

.legend-dot {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 999px;
  flex: 0 0 auto;
}

.legend-copy {
  display: grid;
  gap: 0.15rem;
}

.legend-copy strong {
  color: #243142;
  font-size: 0.96rem;
}

.legend-copy span {
  color: #687488;
  font-size: 0.9rem;
}
}</style>
