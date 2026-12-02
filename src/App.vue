<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useGarageEditor } from '@/composables/useGarageEditor'
import { navigation } from '@/plugins/router'
import { useGarageStore } from '@/stores/garage/garage'
import type { Car, Entry } from '@/stores/garage/types'

import Button from 'primevue/button'

import EditorDialog from '@/components/EditorDialog.vue'

// Состояние гаража и главное авто, по которому строятся обзор, журнал и статистика.
const { t } = useI18n()
const store = useGarageStore()
const { garage, loadError } = storeToRefs(store)
const primaryCar = computed(() => garage.value.cars.find(({ id }) => id === garage.value.primaryCarId))

// Заголовок текущего маршрута и перевод фокуса после навигации.
const route = useRoute()
const pageLabel = computed(() => navigation.find(({ name }) => name === route.name)?.label ?? 'home.title')
const main = ref<HTMLElement | null>(null)
const focusMain = () => main.value?.focus({ preventScroll: true })

// Общий редактор и обработка ошибок управления профилями.
const {
  editor, editorError, editorBlocked, open, close, clearError,
  editEntry, editNote, editOil, saveEditor, removeEditor,
} = useGarageEditor()
const pageError = ref<ReturnType<typeof store.makePrimary>>(null)

watch(() => route.name, () => {
  pageError.value = null
  close()
  focusMain()
  window.scrollTo(0, 0)
}, { flush: 'post' })

// Действия над профилем из диалога управления автомобилями.
const makePrimary = (car: Car) => {
  pageError.value = store.makePrimary(car.id)
}

const editProfile = (record?: Car) => {
  pageError.value = null
  open({ kind: 'profile', record })
}

const removeProfile = (record: Car) => {
  pageError.value = null
  open({ kind: 'profile', record, confirmRemoval: true })
}

// Записи из обзора и журнала относятся к главному автомобилю.
const addEntry = (kind: Entry['kind'] = 'expense') => {
  if (primaryCar.value) editEntry(primaryCar.value.id, kind)
}

const editJournalEntry = (entry: Entry) => {
  if (primaryCar.value) editEntry(primaryCar.value.id, entry.kind, entry)
}
</script>

<template>
  <!-- Быстрый переход к содержимому без изменения адреса раздела. -->
  <a class="fixed top-2.5 left-2.5 z-20 -translate-y-[calc(100%_+_1.25rem)] rounded-lg bg-surface px-3.5 py-2.5 text-accent focus:translate-y-0"
    href="#main-content" @click.prevent="focusMain">{{ t('app.skip') }}</a>

  <!-- Шапка приложения со ссылкой на главную. -->
  <header class="border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
    <div class="frame flex min-h-16.5 items-center">
      <RouterLink :to="{ name: 'home' }" class="inline-flex min-h-11 items-center gap-2 font-[650] hover:text-accent">
        <span class="pi pi-car grid size-8 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent" aria-hidden="true"></span>
        <span>{{ t('app.title') }}</span>
      </RouterLink>
    </div>
  </header>

  <!-- Текущий раздел, ошибка чтения или приглашение добавить первое авто. -->
  <main id="main-content" ref="main" class="frame pt-5.5 pb-[calc(5.5rem_+_env(safe-area-inset-bottom))] focus:outline-none sm:pt-10" tabindex="-1">
    <div v-if="loadError" class="error-message section-heading" role="alert">
      <p>{{ t(`storage.${loadError}`) }}</p>
      <Button class="button button-secondary" type="button" :label="t('common.retry')" @click="store.reload()" />
    </div>
    <template v-else>
      <p v-if="pageError" class="error-message mb-3" role="alert">{{ t(`storage.${pageError}`) }}</p>
      <RouterView v-slot="{ Component }">
        <!-- Автомобили доступны и при пустом гараже. -->
        <component :is="Component" v-if="route.name === 'vehicle'" :cars="garage.cars" :primary-car-id="garage.primaryCarId"
          @add="editProfile()" @edit="editProfile" @primary="makePrimary" @remove="removeProfile" @note="editNote" @oil="editOil" />

        <!-- Обзор, журнал и статистика используют один профиль. -->
        <template v-else-if="primaryCar">
          <component :is="Component" v-if="route.name === 'home'" :car="primaryCar" @add="addEntry()" />
          <component :is="Component" v-else-if="route.name === 'journal'" :key="'journal:' + primaryCar.id" :car="primaryCar"
            @add="addEntry" @edit="editJournalEntry" />
          <component :is="Component" v-else :key="primaryCar.id" :car="primaryCar" />
        </template>

        <!-- Пустой раздел с быстрым добавлением первого авто. -->
        <div v-else class="page-stack">
          <div class="section-heading">
            <h1 class="page-title">{{ t(pageLabel) }}</h1>
            <Button class="button button-primary" type="button" icon="pi pi-plus" :label="t('garage.add')" @click="editProfile()" />
          </div>
          <p class="surface empty-inline">{{ t('garage.empty') }}</p>
        </div>
      </RouterView>
    </template>
  </main>

  <!-- Нижнее меню с адресами разделов и подсветкой текущего маршрута. -->
  <nav v-if="!loadError" class="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    :aria-label="t('app.navigation')">
    <div class="frame grid min-h-16 max-w-lg grid-cols-4 gap-1.5 py-1.25">
      <RouterLink v-for="item in navigation" :key="item.name" :to="{ name: item.name }"
        class="grid min-h-11 content-center justify-items-center gap-1 rounded-[10px] px-0.5 py-1.25 text-xs font-[650] text-muted [overflow-wrap:anywhere] hover:bg-accent-soft aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent xs:text-sm">
        <span :class="item.icon" aria-hidden="true"></span>
        <span>{{ t(item.label) }}</span>
      </RouterLink>
    </div>
  </nav>

  <!-- Редактор общей записи или профиля с ошибкой сохранения. -->
  <EditorDialog v-if="editor" :editor="editor" :blocked="editorBlocked" :cars="garage.cars"
    :primary-car-id="garage.primaryCarId"
    :error="editorError ? t(editorError === 'conflict' ? 'storage.editorConflict' : `storage.${editorError}`) : ''"
    @close="close" @save="saveEditor" @remove="removeEditor" @clear-error="clearError" />
</template>
