// ───── даты (локальные, без часовых поясов) ─────
export const pad = (n) => String(n).padStart(2, '0')
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseKey = (k) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (k, n) => {
  const d = parseKey(k)
  d.setDate(d.getDate() + n)
  return keyOf(d)
}
export const diffDays = (a, b) => Math.round((parseKey(a) - parseKey(b)) / 864e5)
export const todayKey = () => keyOf(new Date())
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']
const WD_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
export const fmtDay = (k) => {
  const d = parseKey(k)
  return `${d.getDate()} ${MON[d.getMonth()]}`
}
export const weekday = (k) => WD[parseKey(k).getDay()]
// «на среду», «на пятницу»
export const weekdayAcc = (k) => weekday(k).replace(/а$/, 'у')
export const weekdayShort = (k) => WD_SHORT[parseKey(k).getDay()]
export const isWeekend = (k) => [0, 6].includes(parseKey(k).getDay())
export const mondayOf = (k) => {
  const d = parseKey(k)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return keyOf(d)
}
