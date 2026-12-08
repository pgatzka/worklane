import {
  Bird,
  Cat,
  Coffee,
  Dog,
  Ghost,
  Heart,
  Leaf,
  Rocket,
  Smile,
  Star,
  User,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AvatarColor, AvatarIcon } from './avatar.ts'

const icons: Record<AvatarIcon, LucideIcon> = {
  user: User,
  smile: Smile,
  cat: Cat,
  dog: Dog,
  bird: Bird,
  rocket: Rocket,
  star: Star,
  heart: Heart,
  leaf: Leaf,
  coffee: Coffee,
  ghost: Ghost,
  zap: Zap,
}

export function AvatarGlyph({ icon }: { icon: AvatarIcon }) {
  const Icon = icons[icon]
  return <Icon aria-hidden="true" />
}

type Props = {
  icon: AvatarIcon
  color: AvatarColor
  size?: 'md' | 'lg'
}

/** The icon of an account. Decorative: show the username beside it. */
export default function Avatar({ icon, color, size = 'md' }: Props) {
  return (
    <span
      className={`avatar avatar-icon avatar-${size}`}
      data-color={color}
      data-icon={icon}
      aria-hidden="true"
    >
      <AvatarGlyph icon={icon} />
    </span>
  )
}
