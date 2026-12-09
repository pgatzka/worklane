import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import EditableList from './EditableList.tsx'

function Example({ names }: { names: string[] }) {
  const [items, setItems] = useState(names.map((name) => ({ key: name, name })))
  return (
    <EditableList
      title="Colors"
      noun="color"
      items={items}
      row={({ name }) => <span>{name}</span>}
      keepReason={({ name }) => (name === 'red' ? 'Red stays' : undefined)}
      deleteWarning="It is gone."
      form={(item, close) => (
        <button onClick={close}>Close {item?.name ?? 'new'}</button>
      )}
      deletion={{
        mutate: (key, { onSuccess }) => {
          setItems(items.filter((item) => item.key !== key))
          onSuccess()
        },
        isPending: false,
        error: null,
        reset: () => {},
      }}
    >
      Some colors.
    </EditableList>
  )
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name })
}

test('gives the focus back to what opened a form', async () => {
  const user = userEvent.setup()
  render(<Example names={['blue', 'green']} />)
  await user.click(button('Add color'))
  await user.click(button('Close new'))
  expect(document.activeElement).toBe(button('Add color'))

  await user.click(button('Edit green'))
  await user.click(button('Close green'))
  expect(document.activeElement).toBe(button('Edit green'))
})

test('moves the focus to a neighbor of a deleted row', async () => {
  const user = userEvent.setup()
  render(<Example names={['blue', 'green']} />)
  await user.click(button('Delete green'))
  await user.click(button('Delete color'))
  expect(document.activeElement).toBe(button('Edit blue'))

  await user.click(button('Delete blue'))
  await user.click(button('Delete color'))
  expect(document.activeElement).toBe(button('Add color'))
})

test('says in the row why an entry cannot be deleted', () => {
  render(<Example names={['red']} />)
  const reason = document.getElementById(
    button('Delete red').getAttribute('aria-describedby')!,
  )
  expect(button('Delete red').disabled).toBe(true)
  expect(reason?.textContent).toBe('Red stays')
})
