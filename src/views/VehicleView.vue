<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGarageFormat } from '@/composables/useGarageFormat'
import { newestFirst, profileName, vehicleName } from '@/stores/garage/methods'
import type { Car, Note, OilChange } from '@/stores/garage/types'

import Button from 'primevue/button'

// Профиль отображаемого авто и события редактирования его записей.
const props = defineProps<{ car: Car; primary: boolean }>()
const emit = defineEmits<{
  edit: [car: Car]
  note: [note?: Note]
  oil: [record?: OilChange]
}>()
const { t } = useI18n()
const { formatDate, formatDistance, formatMoney } = useGarageFormat()

// Паспортные сведения автомобиля и история обслуживания в обратном порядке.
const oilChanges = computed(() => newestFirst(props.car.oilChanges))
const facts = computed(() => [
  { label: 'vehicle.makeModel', value: vehicleName(props.car) },
  { label: 'vehicle.year', value: props.car.year },
  { label: 'vehicle.plate', value: props.car.plate },
  { label: 'vehicle.vehicleNumber', value: props.car.vehicleNumber },
  { label: 'vehicle.engineNumber', value: props.car.engineNumber },
  { label: 'vehicle.purchasePrice', value: props.car.purchasePrice == null ? undefined : formatMoney(props.car.purchasePrice) },
])
</script>

<template>
  <div class="page-stack">
    <!-- Паспортные данные и доступ к редактированию открытого авто. -->
    <section class="surface panel section-stack" aria-labelledby="vehicle-profile">
      <div class="section-heading">
        <div class="flex min-w-0 items-center gap-3">
          <span class="icon-tile pi pi-car" aria-hidden="true"></span>
          <div class="min-w-0">
            <p class="muted">{{ t(primary ? 'garage.primary' : 'vehicle.profile') }}</p>
            <h2 id="vehicle-profile" class="section-title">{{ profileName(car) }}</h2>
          </div>
        </div>
        <Button class="button button-secondary" type="button" icon="pi pi-pencil" :label="t('common.edit')"
          @click="emit('edit', car)" />
      </div>
      <dl class="facts-grid">
        <div v-for="fact in facts" :key="fact.label" class="fact">
          <dt class="fact-label">{{ t(fact.label) }}</dt><dd class="font-[650]">{{ fact.value || t('common.empty') }}</dd>
        </div>
      </dl>
    </section>

    <!-- Пользовательские сведения, например о двигателе, дворниках и страховке. -->
    <section class="section-stack" aria-labelledby="notes-title">
      <div class="section-heading">
        <h2 id="notes-title" class="section-title">{{ t('vehicle.notes') }}</h2>
        <Button class="button button-secondary" type="button" icon="pi pi-plus" :label="t('vehicle.addNote')" @click="emit('note')" />
      </div>
      <ul v-if="car.notes.length" class="surface record-list">
        <li v-for="note in car.notes" :key="note.id">
          <Button type="button" class="record-row" @click="emit('note', note)">
            <span class="grid min-w-0 flex-1 gap-0.75 [overflow-wrap:anywhere]">
              <strong>{{ note.title }}</strong>
              <span v-if="note.value" class="leading-[1.45] whitespace-pre-wrap">{{ note.value }}</span>
            </span>
          </Button>
        </li>
      </ul>
      <p v-else class="surface empty-inline">{{ t('vehicle.noNotes') }}</p>
    </section>

    <!-- Журнал замен масла с отметкой самой свежей записи. -->
    <section class="section-stack" aria-labelledby="oil-title">
      <div class="section-heading">
        <h2 id="oil-title" class="section-title">{{ t('vehicle.oil') }}</h2>
        <Button class="button button-secondary" type="button" icon="pi pi-plus" :label="t('vehicle.addOil')" @click="emit('oil')" />
      </div>
      <ul v-if="oilChanges.length" class="surface record-list">
        <li v-for="(record, index) in oilChanges" :key="record.id">
          <Button type="button" class="record-row" @click="emit('oil', record)">
            <span class="grid min-w-0 flex-1 gap-0.75 [overflow-wrap:anywhere]">
              <span v-if="index === 0" class="text-sm text-accent">{{ t('vehicle.latestOil') }}</span>
              <strong>{{ record.oil }}</strong>
              <span class="muted">{{ formatDate(record.date) }} · {{ formatDistance(record.odometer) }}</span>
              <span v-if="record.comment" class="leading-[1.45] whitespace-pre-wrap">{{ record.comment }}</span>
            </span>
          </Button>
        </li>
      </ul>
      <p v-else class="surface empty-inline">{{ t('vehicle.noOil') }}</p>
    </section>
  </div>
</template>
