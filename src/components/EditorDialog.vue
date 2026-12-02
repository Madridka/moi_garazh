<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGarageFormat } from '@/composables/useGarageFormat'
import type { Editor, EditorValue } from '@/stores/garage/editor.types'
import { isValidDate, parseMoney, parseOdometer, profileName, today } from '@/stores/garage/methods'
import { categories } from '@/stores/garage/types'
import type { Car, Category, Entry } from '@/stores/garage/types'

import Button from 'primevue/button'

// Входные данные редактора и события сохранения или удаления.
const props = defineProps<{
  editor: Editor
  error: string
  blocked: boolean
  primaryCarId: string | null
  cars: Car[]
}>()

const emit = defineEmits<{
  close: []
  save: [data: EditorValue]
  remove: [replacement: string]
  clearError: []
}>()

const { t } = useI18n()
const { formatCategory, formatLitres } = useGarageFormat()

// Нативный диалог удерживает фокус, пока редактируется запись.
const dialog = ref<HTMLDialogElement | null>(null)
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())

// Черновик заполняется данными выбранной записи или значениями для новой.
const active = props.editor
const profile = active.kind === 'profile' ? active.record : undefined
const entry = active.kind === 'entry' ? active.record : undefined
const note = active.kind === 'note' ? active.record : undefined
const oil = active.kind === 'oil' ? active.record : undefined
const draft = reactive({
  make: profile?.make ?? '',
  model: profile?.model ?? '',
  name: profile?.name ?? '',
  year: profile?.year ?? '',
  plate: profile?.plate ?? '',
  vehicleNumber: profile?.vehicleNumber ?? '',
  engineNumber: profile?.engineNumber ?? '',
  purchasePrice: profile?.purchasePrice != null ? String(profile.purchasePrice / 100) : '',
  title: note?.title ?? '',
  value: note?.value ?? '',
  oil: oil?.oil ?? '',
  date: entry?.date ?? oil?.date ?? today(),
  odometer: String(entry?.odometer ?? oil?.odometer ?? ''),
  amount: entry?.amount != null ? String(entry.amount / 100) : '',
  litrePrice: entry?.kind === 'fuel' ? String(entry.litrePrice / 100) : '',
  includeInExpenses: entry?.includeInExpenses ?? true,
  category: (entry?.kind === 'expense' ? entry.category : categories[0]) as Category,
  comment: entry?.comment ?? oil?.comment ?? '',
  entryKind: (entry?.kind ??
    (active.kind === 'entry' ? active.initialKind : 'expense')) as Entry['kind'],
})

// Состояние подтверждения удаления и список возможных замен главного авто.
const localError = ref('')
const confirmProfileRemoval = active.kind === 'profile' && active.confirmRemoval === true
const confirming = ref(confirmProfileRemoval)
const replacement = ref('')
const alternatives = computed(() => props.cars.filter((car) => car.id !== profile?.id))
const needsReplacement = computed(() =>
  Boolean(profile && profile.id === props.primaryCarId && alternatives.value.length > 1),
)

const title = computed(() =>
  t(
    confirming.value
      ? profile
        ? 'editor.removeCar'
        : 'editor.removeRecord'
      : `editor.heading.${active.kind}.${active.record ? 'edit' : 'create'}`,
  ),
)

// Предварительный объём заправки по введённой сумме и цене.
const litres = computed(() => {
  const amount = parseMoney(draft.amount)
  const price = parseMoney(draft.litrePrice)
  return amount !== null && price !== null ? amount / price : null
})

// Сбрасывает сообщения об ошибке при правке полей.
const clearError = () => {
  localError.value = ''
  emit('clearError')
}

// Переключает форму на подтверждение удаления или возвращает к редактору.
const setConfirm = (value: boolean) => {
  if (!value && confirmProfileRemoval) {
    emit('close')
    return
  }
  clearError()
  replacement.value = ''
  confirming.value = value
}

// Проверка полей перед отправкой сохранения или подтверждённого удаления.
const save = () => {
  if (props.blocked) return
  clearError()
  if (confirming.value) {
    if (needsReplacement.value && !alternatives.value.some((car) => car.id === replacement.value)) {
      localError.value = t('editor.validation.replacement')
      return
    }
    emit('remove', replacement.value)
    return
  }

  // Для профиля обязательны марка и модель, год и цена покупки проверяются при заполнении.
  if (active.kind === 'profile') {
    const { make, model, name, year, plate, vehicleNumber, engineNumber } = draft
    if (!make.trim() || !model.trim()) {
      localError.value = t('editor.validation.makeModel')
      return
    }
    if (year.trim() && !/^\d{4}$/.test(year.trim())) {
      localError.value = t('editor.validation.year')
      return
    }
    const purchasePrice = parseMoney(draft.purchasePrice)
    if (purchasePrice === null && draft.purchasePrice.trim()) {
      localError.value = t('editor.validation.purchasePrice')
      return
    }
    emit('save', {
      kind: 'profile',
      value: {
        make: make.trim(),
        model: model.trim(),
        name: name.trim(),
        year: year.trim(),
        plate: plate.trim(),
        vehicleNumber: vehicleNumber.trim(),
        engineNumber: engineNumber.trim(),
        purchasePrice,
      },
    })
    return
  }

  // Для своего поля достаточно названия.
  if (active.kind === 'note') {
    if (!draft.title.trim()) {
      localError.value = t('editor.validation.noteTitle')
      return
    }
    emit('save', { kind: 'note', value: { title: draft.title.trim(), value: draft.value.trim() } })
    return
  }

  // Дата общая для журнала и масла, пробег обязателен только для замены масла.
  if (!isValidDate(draft.date)) {
    localError.value = t('editor.validation.date')
    return
  }
  const odometer = parseOdometer(draft.odometer)
  const common = { date: draft.date, comment: draft.comment.trim() }
  if (active.kind === 'oil') {
    if (odometer === null) {
      localError.value = t('editor.validation.odometer')
      return
    }
    if (!draft.oil.trim()) {
      localError.value = t('editor.validation.oil')
      return
    }
    emit('save', { kind: 'oil', value: { ...common, odometer, oil: draft.oil.trim() } })
    return
  }

  if (odometer === null && draft.odometer.trim()) {
    localError.value = t('editor.validation.odometer')
    return
  }

  // Сумма необязательна, а у заправки нужно указать цену литра.
  const amount = parseMoney(draft.amount)
  if (amount === null && draft.amount.trim()) {
    localError.value = t('editor.validation.amount')
    return
  }

  // Одинаковый признак денежного учёта сохраняется у трат и заправок.
  const entryFields = { ...common, odometer, amount, includeInExpenses: draft.includeInExpenses }
  if (draft.entryKind === 'expense') {
    emit('save', {
      kind: 'entry',
      value: { ...entryFields, kind: 'expense', category: draft.category },
    })
    return
  }

  const litrePrice = parseMoney(draft.litrePrice)
  if (litrePrice === null) {
    localError.value = t('editor.validation.litrePrice')
    return
  }
  emit('save', {
    kind: 'entry',
    value: { ...entryFields, kind: 'fuel', litrePrice },
  })
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal"
    aria-labelledby="editor-title"
    @cancel.prevent="emit('close')"
  >
    <form class="grid" novalidate @submit.prevent="save" @input="clearError">
      <!-- Заголовок текущей формы и выход без сохранения. -->
      <header class="modal-heading">
        <h2 id="editor-title" class="section-title">{{ title }}</h2>
        <Button
          type="button"
          class="close-button"
          icon="pi pi-times"
          :aria-label="t('common.close')"
          @click="emit('close')"
        />
      </header>

      <div class="grid gap-3 px-4 py-3.5">
        <!-- Подтверждение удаления и при необходимости выбор главного авто. -->
        <template v-if="confirming">
          <p v-if="profile">{{ t('editor.removeCarHint', { car: profileName(profile) }) }}</p>
          <p v-else>{{ t('editor.removeRecordHint') }}</p>
          <label v-if="needsReplacement" class="field"
            ><span
              >{{ t('editor.replacement') }}
              <span class="text-danger" aria-hidden="true">*</span></span
            >
            <select v-model="replacement" class="field-control" required>
              <option disabled value="">{{ t('editor.selectCar') }}</option>
              <option v-for="car in alternatives" :key="car.id" :value="car.id">
                {{ profileName(car) }}
              </option>
            </select>
          </label>
        </template>

        <!-- Паспортные данные и отдельная стоимость покупки автомобиля. -->
        <template v-else-if="active.kind === 'profile'">
          <div class="grid gap-2.5 xs:grid-cols-2">
            <label class="field"
              ><span
                >{{ t('vehicle.make') }}
                <span class="text-danger" aria-hidden="true">*</span></span
              ><input v-model="draft.make" class="field-control" required placeholder="Toyota"
            /></label>
            <label class="field"
              ><span
                >{{ t('vehicle.model') }}
                <span class="text-danger" aria-hidden="true">*</span></span
              ><input v-model="draft.model" class="field-control" required placeholder="Aqua"
            /></label>
          </div>
          <label class="field">{{ t('vehicle.name') }}<input v-model="draft.name" class="field-control" /></label>
          <div class="grid gap-2.5 xs:grid-cols-2">
            <label class="field"
              >{{ t('vehicle.year')
              }}<input v-model="draft.year" class="field-control" inputmode="numeric" maxlength="4" placeholder="2017"
            /></label>
            <label class="field"
              >{{ t('vehicle.plate') }}<input v-model="draft.plate" class="field-control" autocapitalize="characters"
            /></label>
          </div>
          <label class="field"
            >{{ t('vehicle.vehicleNumber')
            }}<input
              v-model="draft.vehicleNumber"
              class="field-control"
              autocapitalize="characters"
              spellcheck="false"
              placeholder="NHP10-0000000"
          /></label>
          <label class="field">
            {{ t('vehicle.engineNumber') }}
            <input v-model="draft.engineNumber" class="field-control" autocapitalize="characters" spellcheck="false" />
          </label>
          <label class="field">
            {{ t('vehicle.purchasePriceInput') }}
            <input v-model="draft.purchasePrice" class="field-control" inputmode="decimal" aria-describedby="purchase-price-hint" />
          </label>
          <p id="purchase-price-hint" class="muted">{{ t('vehicle.purchasePriceHint') }}</p>
        </template>

        <!-- Название и значение пользовательского поля автомобиля. -->
        <template v-else-if="active.kind === 'note'">
          <label class="field"
            ><span
              >{{ t('editor.noteTitle') }}
              <span class="text-danger" aria-hidden="true">*</span></span
            ><input v-model="draft.title" class="field-control" required :placeholder="t('editor.noteExample')"
          /></label>
          <label class="field"
            >{{ t('editor.noteValue')
            }}<textarea v-model="draft.value" class="field-control resize-y" rows="4" :placeholder="t('editor.valueExample')" />
          </label>
        </template>

        <template v-else>
          <!-- Переключатель между обычной тратой и заправкой. -->
          <fieldset v-if="active.kind === 'entry'" class="flex min-w-0 gap-1 rounded-[10px] bg-[#e9edf5] p-1">
            <legend class="sr-only">{{ t('editor.entryKind') }}</legend>
            <label class="min-w-0 flex-1">
              <input v-model="draft.entryKind" class="peer sr-only" type="radio" name="entry-kind" value="expense" />
              <span class="segment grid place-items-center peer-checked:bg-surface peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                {{ t('journal.expenseEntry') }}
              </span>
            </label>
            <label class="min-w-0 flex-1">
              <input v-model="draft.entryKind" class="peer sr-only" type="radio" name="entry-kind" value="fuel" />
              <span class="segment grid place-items-center peer-checked:bg-surface peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                {{ t('journal.fuelEntry') }}
              </span>
            </label>
          </fieldset>
          <!-- Название масла и общие поля даты и пробега. -->
          <label v-if="active.kind === 'oil'" class="field"
            ><span
              >{{ t('vehicle.oil') }} <span class="text-danger" aria-hidden="true">*</span></span
            ><input v-model="draft.oil" class="field-control" required placeholder="0W-20"
          /></label>
          <div class="grid gap-2.5 xs:grid-cols-2">
            <label class="field"
              ><span
                >{{ t('editor.date') }}
                <span class="text-danger" aria-hidden="true">*</span></span
              ><input v-model="draft.date" class="field-control appearance-none [&::-webkit-date-and-time-value]:text-left" type="date" required
            /></label>
            <label class="field"
              ><span
                >{{ t('editor.odometer') }}
                <span v-if="active.kind === 'oil'" class="text-danger" aria-hidden="true"
                  >*</span
                ></span
              ><input
                v-model="draft.odometer"
                class="field-control"
                inputmode="numeric"
                :required="active.kind === 'oil'"
            /></label>
          </div>
          <!-- Сумма и категория траты либо цена литра и предварительный объём. -->
          <template v-if="active.kind === 'entry'">
            <div class="grid gap-2.5 xs:grid-cols-2">
              <label class="field"
                >{{ t('editor.amount') }}<input v-model="draft.amount" class="field-control" inputmode="decimal"
              /></label>
              <label v-if="draft.entryKind === 'expense'" class="field"
                >{{ t('editor.category') }}
                <select v-model="draft.category" class="field-control">
                  <option v-for="category in categories" :key="category" :value="category">
                    {{ formatCategory(category) }}
                  </option>
                </select>
              </label>
              <label v-else class="field"
                ><span
                  >{{ t('editor.litrePrice') }}
                  <span class="text-danger" aria-hidden="true">*</span></span
                ><input v-model="draft.litrePrice" class="field-control" inputmode="decimal" required
              /></label>
            </div>
            <p v-if="draft.entryKind === 'fuel' && litres !== null" class="muted">
              {{ t('editor.fuelVolume', { volume: formatLitres(litres) }) }}
            </p>
            <!-- Запись остаётся в журнале независимо от участия в денежных итогах. -->
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-[650]">
              <input v-model="draft.includeInExpenses" class="size-4.5 shrink-0 accent-accent" type="checkbox" />
              <span>{{ t('editor.includeInExpenses') }}</span>
            </label>
          </template>
          <!-- Свободный комментарий для деталей записи. -->
          <label class="field">{{ t('editor.comment') }}<textarea v-model="draft.comment" class="field-control resize-y" rows="3" /></label>
        </template>

        <!-- Ошибки заполнения и сохранения данных. -->
        <p v-if="localError || error" class="error-message" role="alert">
          {{ localError || error }}
        </p>
      </div>

      <!-- Основные действия формы или подтверждения удаления. -->
      <footer class="flex flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3.5">
        <Button
          v-if="confirming"
          type="button"
          class="button button-secondary"
          :label="t('common.back')"
          @click="setConfirm(false)"
        />
        <Button
          v-else-if="active.record && active.kind !== 'profile'"
          type="button"
          class="button button-quiet text-danger"
          :disabled="blocked"
          :label="t('common.remove')"
          @click="setConfirm(true)"
        />
        <Button
          type="submit"
          class="button ml-auto"
          :class="confirming ? 'button-danger' : 'button-primary'"
          :disabled="blocked"
          :label="t(confirming ? 'common.remove' : 'common.save')"
        />
      </footer>
    </form>
  </dialog>
</template>

