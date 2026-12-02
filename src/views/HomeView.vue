<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useGarageFormat } from '@/composables/useGarageFormat'
import { latestOdometer, monthlyExpenses, profileName, today, vehicleName } from '@/stores/garage/methods'
import type { Car } from '@/stores/garage/types'

import Button from 'primevue/button'

// Данные для краткого обзора и событие открытия редактора.
const props = defineProps<{ car: Car }>()
const emit = defineEmits<{ add: [] }>()
const { t } = useI18n()
const { formatMoney, formatDistance } = useGarageFormat()

// Показатели месяца и краткое описание главного авто.
const total = computed(() => monthlyExpenses(props.car.entries, today().slice(0, 7)))
const odometer = computed(() => latestOdometer(props.car))
const carDetails = computed(() =>
  [props.car.name && vehicleName(props.car), props.car.year, props.car.plate].filter(Boolean).join(' · '),
)
</script>

<template>
  <div class="page-stack">
    <!-- Карточка главного автомобиля. -->
    <h1 class="page-title">{{ t('home.title') }}</h1>
    <section class="surface grid gap-5 p-4 sm:p-7" aria-labelledby="active-car">
      <div class="flex min-w-0 items-center gap-3.5">
        <span class="icon-tile pi pi-car size-13 text-[1.35rem]" aria-hidden="true"></span>
        <div class="grid min-w-0 gap-0.75">
          <p id="active-car" class="muted">{{ t('home.activeCar') }}</p>
          <h2 class="section-title text-xl sm:text-[1.55rem]">{{ profileName(car) }}</h2>
          <p v-if="carDetails" class="muted">{{ carDetails }}</p>
        </div>
      </div>
      <!-- Месячные расходы и последний известный пробег. -->
      <dl class="grid grid-cols-2 gap-3.5 border-y border-line py-4">
        <div class="grid content-start gap-1.25">
          <dt class="fact-label">{{ t('home.month') }}</dt>
          <dd class="text-xl leading-[1.15] font-bold tracking-[-.035em] sm:text-[1.85rem]">{{ formatMoney(total) }}</dd>
        </div>
        <div class="grid content-start gap-1.25">
          <dt class="fact-label">{{ t('home.odometer') }}</dt>
          <dd class="text-xl leading-[1.15] font-bold tracking-[-.035em] sm:text-[1.85rem]">{{ odometer === undefined ? t('common.empty') : formatDistance(odometer) }}</dd>
        </div>
      </dl>
      <!-- Быстрые действия с записями. -->
      <div class="grid gap-2 min-[24rem]:flex min-[24rem]:flex-wrap min-[24rem]:items-center">
        <Button class="button button-primary" type="button" icon="pi pi-plus" :label="t('common.add')" @click="emit('add')" />
        <RouterLink class="button button-quiet" :to="{ name: 'journal' }">{{ t('home.journal') }}</RouterLink>
      </div>
    </section>
  </div>
</template>
