import type { AvatarIcon, Color } from '../api/types.ts'
import { avatarDrawing } from './avatarIcons.ts'

type Props = {
  icon: AvatarIcon
  color: Color
  size?: 'md' | 'lg'
}

/** The icon of an account. Decorative: show the username beside it. */
export default function Avatar({ icon, color, size = 'md' }: Props) {
  const { Icon } = avatarDrawing(icon)
  return (
    <span
      className={`avatar avatar-${size}`}
      data-color={color}
      aria-hidden="true"
    >
      <Icon />
    </span>
  )
}
