// 1 задача, 2 задачи, 5 задач
export function plural(n, one, few, many) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few
  return many
}
export const tasksN = (n) => `${n} ${plural(n, 'задача', 'задачи', 'задач')}`
