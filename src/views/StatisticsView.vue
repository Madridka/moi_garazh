<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGarageFormat } from '@/composables/useGarageFormat'
import { expenseAmount, fuelConsumption, fuelLitres } from '@/stores/garage/methods'
import { categories } from '@/stores/garage/types'
import type { Car, Refuel } from '@/stores/garage/types'

// Профиль автомобиля и форматирование денежных и топливных показателей.
const props = defineProps<{ car: Car }>()
const { t } = useI18n()
const { formatMoney, formatNumber, formatCategory, formatLitres, formatConsumption } = useGarageFormat()

// Складываем только учтённые записи, а цену покупки показываем отдельно.
const totals = computed(() => {
  const breakdown = { fuel: 0, Ремонт: 0, Мойка: 0, Прочее: 0 }
  for (const entry of props.car.entries) {
    breakdown[entry.kind === 'fuel' ? 'fuel' : entry.category] += expenseAmount(entry)
  }
  return breakdown
})
const grandTotal = computed(() => Object.values(totals.value).reduce((sum, value) => sum + value, 0))

// Топливная сводка использует все заправки, включая исключённые из денежных итогов.
const fuel = computed(() => props.car.entries.filter((entry): entry is Refuel => entry.kind === 'fuel'))
const totalLitres = computed(() => fuel.value.reduce((sum, entry) => sum + (fuelLitres(entry) ?? 0), 0))
const consumption = computed(() => fuelConsumption(fuel.value))
</script>

<template>
  <div class="page-stack">
    <!-- Обе сводки доступны на одном экране. -->
    <h1 class="page-title">{{ t('statistics.title') }}</h1>
    <div class="grid items-start gap-3 md:grid-cols-2 md:gap-4">
      <!-- Денежный итог без цены из профиля и разбивка по категориям. -->
      <section class="surface panel section-stack" aria-labelledby="statistics-expenses">
        <h2 id="statistics-expenses" class="section-title">{{ t('statistics.expenses') }}</h2>
        <dl class="facts-grid">
          <div class="fact col-span-full">
            <dt class="fact-label">{{ t('statistics.total') }}</dt>
            <dd class="text-xl font-[650]">{{ formatMoney(grandTotal) }}</dd>
          </div>
          <div class="fact col-span-full">
            <dt class="fact-label">{{ t('vehicle.purchasePrice') }}</dt>
            <dd class="font-[650]">{{ car.purchasePrice == null ? t('common.empty') : formatMoney(car.purchasePrice) }}</dd>
          </div>
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fuelCategory') }}</dt>
            <dd class="font-[650]">{{ formatMoney(totals.fuel) }}</dd>
          </div>
          <div v-for="category in categories" :key="category" class="fact">
            <dt class="fact-label">{{ formatCategory(category) }}</dt>
            <dd class="font-[650]">{{ formatMoney(totals[category]) }}</dd>
          </div>
        </dl>
      </section>

      <!-- Количество заправок, известный объём и оценка среднего расхода. -->
      <section class="surface panel section-stack" aria-labelledby="statistics-fuel">
        <h2 id="statistics-fuel" class="section-title">{{ t('journal.fuel') }}</h2>
        <dl class="facts-grid">
          <div class="fact col-span-full">
            <dt class="fact-label">{{ t('statistics.averageConsumption') }}</dt>
            <dd class="text-xl font-[650]">{{ consumption === null ? t('common.empty') : formatConsumption(consumption) }}</dd>
          </div>
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fillCount') }}</dt>
            <dd class="font-[650]">{{ formatNumber(fuel.length) }}</dd>
          </div>
          <div class="fact">
            <dt class="fact-label">{{ t('statistics.fillVolume') }}</dt>
            <dd class="font-[650]">{{ formatLitres(totalLitres) }}</dd>
          </div>
        </dl>
        <p class="muted">{{ t(consumption === null ? 'statistics.consumptionMissing' : 'statistics.consumptionHint') }}</p>
      </section>
    </div>
  </div>
</template>
