<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGarageFormat } from '@/composables/useGarageFormat'
import { fuelLitres, newestFirst } from '@/stores/garage/methods'
import type { Car, Entry, Refuel } from '@/stores/garage/types'

import Button from 'primevue/button'

// Данные журнала и переходы к редактору трат или заправок.
const props = defineProps<{ car: Car }>()
const emit = defineEmits<{ add: [kind: Entry['kind']]; edit: [entry: Entry] }>()
const { t } = useI18n()
const { formatMoney, formatDate, formatDistance, formatLitres, formatCategory, formatNumber } = useGarageFormat()
// Показывает объём заправки, когда известна сумма.
const formatFuelVolume = (entry: Refuel) => {
  const volume = fuelLitres(entry)
  return volume === null ? t('common.empty') : formatLitres(volume)
}

// Сортировка и разбиение списка на страницы для текущего фильтра.
const filters = ['all', 'fuel'] as const
const pageSize = 10
const filter = ref<(typeof filters)[number]>('all')
const page = ref(1)
const journalHeading = ref<HTMLHeadingElement | null>(null)
const sorted = computed(() => newestFirst(props.car.entries))
const fuel = computed(() => sorted.value.filter((entry): entry is Refuel => entry.kind === 'fuel'))
const entries = computed(() => filter.value === 'fuel' ? fuel.value : sorted.value)
const pageCount = computed(() => Math.max(1, Math.ceil(entries.value.length / pageSize)))
const visibleEntries = computed(() => entries.value.slice((page.value - 1) * pageSize, page.value * pageSize))

watch(pageCount, (count) => { page.value = Math.min(page.value, count) })

// Фильтр начинает показ с первой страницы, а пагинация возвращает фокус к началу журнала.
const setFilter = (next: typeof filter.value) => {
  if (next === filter.value) return
  filter.value = next
  page.value = 1
}

const turnPage = async (next: number) => {
  page.value = next
  await nextTick()
  journalHeading.value?.focus()
}
</script>

<template>
  <div class="page-stack">
    <!-- Заголовок раздела и создание записи выбранного типа. -->
    <div class="section-heading">
      <h1 id="journal-title" ref="journalHeading" class="page-title" tabindex="-1">{{ t('journal.title') }}</h1>
      <Button class="button button-primary" type="button" icon="pi pi-plus" :label="t('common.add')"
        @click="emit('add', filter === 'fuel' ? 'fuel' : 'expense')" />
    </div>

    <!-- Переключение между всеми тратами и заправками. -->
    <div class="segmented" role="group" :aria-label="t('journal.filter')">
      <Button v-for="item in filters" :key="item" type="button" class="segment" :aria-pressed="filter === item"
        :label="t(`journal.${item}`)" @click="setFilter(item)" />
    </div>

    <!-- Строки операций открывают редактор по нажатию. -->
    <section class="section-stack" aria-labelledby="journal-title">
      <ul v-if="visibleEntries.length" class="surface record-list">
        <li v-for="entry in visibleEntries" :key="entry.id">
          <Button type="button" class="record-row" @click="emit('edit', entry)">
            <span class="pi mt-0.75 hidden shrink-0 text-accent min-[24rem]:inline-block" :class="entry.kind === 'fuel' ? 'pi-gauge' : 'pi-wallet'" aria-hidden="true"></span>
            <span class="grid min-w-0 flex-1 gap-0.75 [overflow-wrap:anywhere]">
              <strong>{{ entry.kind === 'fuel' ? t('journal.fuelEntry') : formatCategory(entry.category) }}</strong>
              <span class="muted">
                {{ formatDate(entry.date) }}<template v-if="entry.odometer !== null"> · {{ formatDistance(entry.odometer) }}</template>
              </span>
              <span v-if="entry.comment" class="leading-[1.45] whitespace-pre-wrap">{{ entry.comment }}</span>
            </span>
            <!-- Денежная сумма и исходные данные заправки. -->
            <span class="grid min-w-0 flex-[0_1_41%] justify-items-end gap-0.75 text-right [overflow-wrap:anywhere]">
              <strong>{{ entry.amount === null ? t('common.empty') : formatMoney(entry.amount) }}</strong>
              <span v-if="entry.includeInExpenses === false" class="muted">{{ t('journal.excludedFromExpenses') }}</span>
              <span v-if="entry.kind === 'fuel'" class="muted">
                {{ formatFuelVolume(entry) }} · {{ t('units.litrePrice', { value: formatMoney(entry.litrePrice) }) }}
              </span>
            </span>
          </Button>
        </li>
      </ul>
      <p v-else class="surface empty-inline">{{ t(filter === 'fuel' ? 'journal.emptyFuel' : 'journal.empty') }}</p>

      <!-- Переход к соседним страницам истории. -->
      <nav v-if="pageCount > 1" class="flex flex-wrap items-center justify-center gap-2.5" :aria-label="t('journal.pagination')">
        <Button class="button button-secondary" type="button" :label="t('common.back')" :disabled="page === 1"
          @click="turnPage(page - 1)" />
        <span class="muted" aria-live="polite">{{ t('journal.page', { current: formatNumber(page), total: formatNumber(pageCount) }) }}</span>
        <Button class="button button-secondary" type="button" :label="t('common.next')" :disabled="page === pageCount"
          @click="turnPage(page + 1)" />
      </nav>
    </section>
  </div>
</template>
