import type { Car, Garage } from '@/stores/garage/types'

type CreateDemoCar = () => Car

const storageKey = 'moy-garazh:auto:garage'

// Создаёт пустое состояние, совместимое с форматом хранения версии 1.
export const emptyGarage = (): Garage => ({ version: 1, primaryCarId: null, cars: [] })

export class RecordMissingError extends Error {}

// Переносит прежнее поле двигателя демо-профиля в паспорт автомобиля.
const migrateDemoEngine = (car: Car): Car => {
  if (!car.demo || car.engineNumber !== undefined) return car
  const engineNote = car.notes.find((note) => note.id === 'note-engine' && note.title === 'Двигатель')
  if (!engineNote) return car
  return {
    ...car,
    engineNumber: engineNote.value,
    notes: car.notes.filter((note) => note !== engineNote),
  }
}

// Читает гараж, проверяет его структуру и подставляет главное авто при необходимости.
const readGarage = (raw: string | null, createDemoCar: CreateDemoCar): Garage => {
  if (raw === null) {
    const demo = createDemoCar()
    return { ...emptyGarage(), cars: [demo], primaryCarId: demo.id }
  }
  const saved = JSON.parse(raw) as Garage | null
  if (saved?.version !== 1 || !Array.isArray(saved.cars)) throw new Error('Invalid garage data')
  if (!saved.cars.every((car) => car && typeof car.id === 'string'
    && typeof car.make === 'string' && typeof car.model === 'string'
    && Array.isArray(car.entries) && Array.isArray(car.oilChanges) && Array.isArray(car.notes))) {
    throw new Error('Invalid car data')
  }
  const primaryCarId = saved.cars.some((car) => car.id === saved.primaryCarId)
    ? saved.primaryCarId
    : saved.cars[0]?.id ?? null
  return { ...saved, primaryCarId, cars: saved.cars.map(migrateDemoEngine) }
}

// Хранит снимок прочитанных данных для обнаружения правок из другой вкладки.
export const createGarageStorage = (createDemoCar: CreateDemoCar) => {
  let savedRaw: string | null = null

  // Загружает данные и запоминает исходную строку для следующего сохранения.
  const load = () => {
    try {
      const raw = localStorage.getItem(storageKey)
      const garage = readGarage(raw, createDemoCar)
      savedRaw = raw
      return { garage }
    } catch {
      return { error: 'load' as const }
    }
  }

  // Применяет правку к отдельной копии и записывает её только без конфликта.
  const save = (change: (draft: Garage) => void) => {
    try {
      if (localStorage.getItem(storageKey) !== savedRaw) {
        const result = load()
        if (result.error) return result
        return { garage: result.garage, error: 'conflict' as const }
      }
      const next = readGarage(savedRaw, createDemoCar)
      change(next)
      const raw = JSON.stringify(next)
      localStorage.setItem(storageKey, raw)
      savedRaw = raw
      return { garage: next }
    } catch (error) {
      return { error: error instanceof RecordMissingError ? 'missing' as const : 'save' as const }
    }
  }

  return { load, save }
}
