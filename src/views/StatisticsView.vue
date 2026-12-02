<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGarageFormat } from '@/composables/useGarageFormat'
import { fuelConsumption, fuelLitres, newestFirst } from '@/stores/garage/methods'
import { categories } from '@/stores/garage/types'
import type { Car, Refuel } from '@/stores/garage/types'

import Button from 'primevue/button'

// Профиль, форматирование показателей и фильтр сводки.
const props = defineProps<{ car: Car }>()
const { t } = useI18n()
const { formatMoney, formatNumber, formatCategory, formatLitres, formatConsumption } = useGarageFormat()

const filters = ['all', 'fuel'] as const
const filter = ref<(typeof filters)[number]>('all')
const fuelOnly = computed(() => filter.value === 'fuel')
const fuel = computed(() => newestFirst(props.car.entries).filter((entry): entry is Refuel => entry.kind === 'fuel'))

// Суммы по категориям и объём заправок с заполненной суммой.
const totals = computed(() => {
  const breakdown = { fuel: 0, Ремонт: 0, Мойка: 0, Прочее: 0 }
  for (const entry of props.car.entries) breakdown[entry.kind === 'fuel' ? 'fuel' : entry.category] += entry.amount ?? 0
  return breakdown
})
const grandTotal = computed(() => Object.values(totals.value).reduce((sum, value) => sum + value, 0))
const totalLitres = computed(() => fuel.value.reduce((sum, entry) => sum + (fuelLitres(entry) ?? 0), 0))

// Берём самое свежее значение, рассчитанное по интервалу между полными баками.
const latestReading = computed(() => {
  if (!props.car.calculateFuel) return
  const readings = fuelConsumption(props.car.entries)
  const latest = fuel.value.find(({ id }) => readings.has(id))
  return latest ? readings.get(latest.id) : undefined
})
</script>

<template>
  <div class="page-stack">
    <!-- Заголовок и переключение между общей и топливной сводкой. -->
    <h1 class="page-title">{{ t('statistics.title') }}</h1>
    <div class="segmented" role="group" :aria-label="t('statistics.filter')">
      <Button v-for="item in filters" :key="item" type="button" class="segment" :aria-pressed="filter === item"
        :label="t(`journal.${item}`)" @click="filter = item" />
    </div>
    <!-- Показатели выбранной сводки и пояснение формулы расхода. -->
    <div class="surface panel section-stack">
      <dl class="facts-grid">
        <div class="fact col-span-full">
          <dt class="fact-label">{{ t(fuelOnly ? 'statistics.fuelTotal' : 'statistics.total') }}</dt>
          <dd class="text-xl font-[650]">{{ formatMoney(fuelOnly ? totals.fuel : grandTotal) }}</dd>
        </div>
        <template v-if="fuelOnly">
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fillCount') }}</dt>
            <dd class="font-[650]">{{ formatNumber(fuel.length) }}</dd>
          </div>
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fillVolume') }}</dt>
            <dd class="font-[650]">{{ formatLitres(totalLitres) }}</dd>
          </div>
          <div v-if="car.calculateFuel" class="fact">
            <dt class="fact-label">{{ t('statistics.latestConsumption') }}</dt>
            <dd class="font-[650]">{{ latestReading === undefined ? t('common.empty') : formatConsumption(latestReading) }}</dd>
          </div>
        </template>
        <template v-else>
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fuelCategory') }}</dt>
            <dd class="font-[650]">{{ formatMoney(totals.fuel) }}</dd>
          </div>
          <div v-for="category in categories" :key="category" class="fact">
            <dt class="fact-label">{{ formatCategory(category) }}</dt>
            <dd class="font-[650]">{{ formatMoney(totals[category]) }}</dd>
          </div>
        </template>
      </dl>
      <p v-if="fuelOnly && car.calculateFuel" class="muted">{{ t('statistics.consumptionHint') }}</p>
    </div>
  </div>
</template>
