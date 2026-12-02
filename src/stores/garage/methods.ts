import type { Car, Entry, JournalLine, Profile, Refuel } from '@/stores/garage/types'

// Собирает стандартное название автомобиля из марки и модели.
export const vehicleName = (car: Profile) => `${car.make} ${car.model}`

// Показывает пользовательское название, если оно задано.
export const profileName = (car: Profile) => car.name || vehicleName(car)

// Восстанавливает объём заправки по сумме и цене за литр.
export const fuelLitres = (entry: Refuel) => entry.amount === null ? null : entry.amount / entry.litrePrice

// Создаёт идентификатор для новой записи в локальном гараже.
export const createId = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Возвращает текущую календарную дату в формате хранилища.
export const today = (): string => {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// Разбирает положительную денежную сумму в целых копейках.
export const parseMoney = (value: string): number | null => {
  const input = value.trim()
  if (!/^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(input)) return null
  const [whole, decimal = ''] = input.split(/[.,]/)
  const kopecks = Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
  return Number.isSafeInteger(kopecks) && kopecks > 0 ? kopecks : null
}

// Принимает только целый неотрицательный пробег.
export const parseOdometer = (value: string): number | null => {
  const input = value.trim()
  if (!/^\d+$/.test(input)) return null
  const odometer = Number(input)
  return Number.isSafeInteger(odometer) ? odometer : null
}

// Проверяет, что строка соответствует существующей календарной дате.
export const isValidDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

type JournalDate = Pick<JournalLine, 'date' | 'odometer'>

// Упорядочивает записи по дате, затем по пробегу за тот же день.
const chronological = (first: JournalDate, second: JournalDate): number =>
  first.date.localeCompare(second.date) || (first.odometer ?? -1) - (second.odometer ?? -1)

// Возвращает копию списка, начиная с самых свежих записей.
export const newestFirst = <Record extends JournalDate>(records: readonly Record[]): Record[] =>
  [...records].reverse().sort((first, second) => chronological(second, first))

// Старые записи без признака исключения участвуют в денежных итогах.
export const expenseAmount = (entry: Entry): number =>
  entry.includeInExpenses === false ? 0 : entry.amount ?? 0

// Суммирует учтённые расходы выбранного месяца.
export const monthlyExpenses = (entries: readonly Entry[], month: string): number =>
  entries.reduce((total, entry) => entry.date.slice(0, 7) === month ? total + expenseAmount(entry) : total, 0)

// Берёт последний известный пробег из журнала и замен масла.
export const latestOdometer = (car: Car): number | undefined =>
  newestFirst<JournalDate>([...car.entries, ...car.oilChanges])
    .find((record) => record.odometer !== null)?.odometer ?? undefined

// Оценивает средний расход по суммарным литрам и расстоянию между заправками.
export const fuelConsumption = (refuels: readonly Refuel[]): number | null => {
  let previousOdometer: number | null = null
  let pendingLitres: number | null = 0
  let totalLitres = 0
  let totalDistance = 0

  for (const entry of [...refuels].sort(chronological)) {
    const volume = fuelLitres(entry)
    pendingLitres = pendingLitres === null || volume === null ? null : pendingLitres + volume
    if (entry.odometer === null || entry.odometer === previousOdometer) continue

    // Учитываем только интервалы с ростом одометра и известным объёмом топлива.
    if (pendingLitres !== null && previousOdometer !== null && entry.odometer > previousOdometer) {
      totalLitres += pendingLitres
      totalDistance += entry.odometer - previousOdometer
    }
    previousOdometer = entry.odometer
    pendingLitres = 0
  }

  return totalDistance > 0 ? (totalLitres * 100) / totalDistance : null
}
