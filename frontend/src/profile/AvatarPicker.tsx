import { avatarIconValues } from '../api/generated/schema.ts'
import type { Me } from '../api/types.ts'
import ColorPicker from '../shared/ColorPicker.tsx'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import IconPicker from '../shared/IconPicker.tsx'
import Avatar from './Avatar.tsx'
import { avatarDrawing } from './avatarIcons.ts'
import './AvatarPicker.css'
import { useChangeAvatar } from './useChangeAvatar.ts'

type Props = { me: Me }

/** Saves a choice at once and shows it before the answer is there. */
export default function AvatarPicker({ me }: Props) {
  const { mutate, variables, isPending, error } = useChangeAvatar()
  const shown = isPending
    ? variables
    : { icon: me.avatarIcon, color: me.avatarColor }

  // The choices stay enabled, because a disabled one would lose the focus
  // in the middle of choosing with the arrow keys.
  function choose(change: Partial<typeof shown>) {
    if (!isPending) {
      mutate({ ...shown, ...change })
    }
  }

  return (
    <div className="avatar-picker" aria-busy={isPending}>
      <div className="avatar-picker-preview">
        <Avatar {...shown} size="lg" />
        <div>
          <p className="avatar-picker-name">{me.username}</p>
          <p className="muted">
            This is how you appear in worklane. A change is saved at once.
          </p>
        </div>
      </div>
      <IconPicker
        icons={avatarIconValues}
        drawing={avatarDrawing}
        value={shown.icon}
        onChange={(icon) => choose({ icon })}
      />
      <ColorPicker
        value={shown.color}
        onChange={(color) => choose({ color })}
      />
      <ErrorAlert title="Could not save your icon" error={error} />
    </div>
  )
}
