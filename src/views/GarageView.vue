<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { profileName, vehicleName } from '@/stores/garage/methods'
import type { Car, Note, OilChange } from '@/stores/garage/types'

import Button from 'primevue/button'

import VehicleView from '@/views/VehicleView.vue'

// Данные гаража и действия, которые сохраняет общий редактор.
const props = defineProps<{ cars: readonly Car[]; primaryCarId: string | null }>()
const emit = defineEmits<{
  add: []
  edit: [car: Car]
  primary: [car: Car]
  remove: [car: Car]
  note: [carId: string, note?: Note]
  oil: [carId: string, record?: OilChange]
}>()
const { t } = useI18n()

// По умолчанию открыты подробности главного авто. Другой профиль можно просмотреть временно.
const previewId = ref<string | null>(null)
const shownCar = computed(() => props.cars.find((car) => car.id === previewId.value)
  ?? props.cars.find((car) => car.id === props.primaryCarId))

const returnToPrimary = () => {
  previewId.value = null
}

// Диалог выбора авто и действий над профилями.
const manager = ref<HTMLDialogElement | null>(null)
const showManager = () => manager.value?.showModal()
const closeManager = () => manager.value?.close()

const preview = (car: Car) => {
  previewId.value = car.id === props.primaryCarId ? null : car.id
  closeManager()
}

const addProfile = () => {
  closeManager()
  emit('add')
}

const manageProfile = (action: 'edit' | 'primary' | 'remove', car: Car) => {
  closeManager()
  if (action === 'primary') {
    returnToPrimary()
    emit('primary', car)
  } else if (action === 'edit') {
    emit('edit', car)
  } else {
    emit('remove', car)
  }
}

// Свои поля и масло редактируются у открытого авто, даже при временном просмотре.
const openNote = (note?: Note) => {
  if (shownCar.value) emit('note', shownCar.value.id, note)
}

const openOil = (record?: OilChange) => {
  if (shownCar.value) emit('oil', shownCar.value.id, record)
}
</script>

<template>
  <div class="page-stack">
    <!-- Заголовок раздела и вход в управление гаражом. -->
    <div class="section-heading">
      <h1 class="page-title">{{ t('vehicle.title') }}</h1>
      <Button v-if="cars.length" class="button button-secondary" type="button" icon="pi pi-car"
        :label="t('garage.manage')" aria-haspopup="dialog" @click="showManager" />
      <Button v-else class="button button-primary" type="button" icon="pi pi-plus" :label="t('garage.add')" @click="addProfile" />
    </div>

    <!-- Выход из временного просмотра другого авто. -->
    <div v-if="shownCar && shownCar.id !== primaryCarId" class="section-heading">
      <Button class="button button-quiet" type="button" icon="pi pi-arrow-left"
        :label="t('garage.backToPrimary')" @click="returnToPrimary" />
    </div>

    <!-- Подробности профиля с собственными полями и историей замен масла. -->
    <VehicleView v-if="shownCar" :key="shownCar.id" :car="shownCar" :primary="shownCar.id === primaryCarId"
      @note="openNote" @oil="openOil" />
    <p v-else class="surface empty-inline">{{ t('garage.empty') }}</p>

    <!-- Управление профилями отделено от повседневного просмотра. -->
    <dialog ref="manager" class="modal" aria-labelledby="garage-manager-title">
      <div class="modal-heading">
        <h2 id="garage-manager-title" class="section-title">{{ t('garage.manage') }}</h2>
        <Button type="button" class="close-button" icon="pi pi-times" :aria-label="t('common.close')" @click="closeManager" />
      </div>
      <div class="grid gap-3 p-4">
        <!-- Просмотр, редактирование, назначение главным и удаление выбранного авто. -->
        <ul class="grid gap-2.5">
          <li v-for="car in cars" :key="car.id" class="surface grid gap-2.5 p-3">
            <div class="grid min-w-0 gap-1">
              <p class="font-[650]">{{ profileName(car) }}</p>
              <p v-if="car.name || car.year" class="muted">{{ [car.name && vehicleName(car), car.year].filter(Boolean).join(' · ') }}</p>
              <div v-if="car.id === primaryCarId || car.demo" class="flex flex-wrap gap-2">
                <span v-if="car.id === primaryCarId" class="badge">{{ t('garage.primary') }}</span>
                <span v-if="car.demo" class="badge">{{ t('garage.demo') }}</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <Button v-if="car.id !== shownCar?.id" type="button" class="button button-secondary"
                :label="t('garage.details')" @click="preview(car)" />
              <Button type="button" class="button button-quiet" :label="t('common.edit')" @click="manageProfile('edit', car)" />
              <Button v-if="car.id !== primaryCarId" type="button" class="button button-quiet"
                :label="t('garage.makePrimary')" @click="manageProfile('primary', car)" />
              <Button type="button" class="button button-quiet text-danger" :label="t('common.remove')" @click="manageProfile('remove', car)" />
            </div>
          </li>
        </ul>

        <!-- Создание нового авто из того же диалога. -->
        <Button class="button button-primary justify-self-start" type="button" icon="pi pi-plus" :label="t('garage.add')" @click="addProfile" />
      </div>
    </dialog>
  </div>
</template>
