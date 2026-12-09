type Props = {
  label: string
  at: string
  /** The username; nothing for the system. */
  by: string | undefined
}

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** When something happened to a task and who did it. */
export default function TaskFact({ label, at, by }: Props) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <time dateTime={at}>{dateFormat.format(new Date(at))}</time>{' '}
        <span className="muted">by {by ?? 'the system'}</span>
      </dd>
    </div>
  )
}
