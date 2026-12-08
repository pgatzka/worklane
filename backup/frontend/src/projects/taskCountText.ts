/** How many tasks have a type or are in a state, as text. */
export function taskCountText(count: number) {
  if (count === 0) {
    return 'No tasks'
  }
  return count === 1 ? '1 task' : `${count} tasks`
}
