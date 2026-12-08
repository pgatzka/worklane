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
import type { AvatarIcon } from '../api/types.ts'

type Drawing = { label: string; Icon: LucideIcon }

const drawings: Record<AvatarIcon, Drawing> = {
  user: { label: 'Person', Icon: User },
  smile: { label: 'Smiley', Icon: Smile },
  cat: { label: 'Cat', Icon: Cat },
  dog: { label: 'Dog', Icon: Dog },
  bird: { label: 'Bird', Icon: Bird },
  rocket: { label: 'Rocket', Icon: Rocket },
  star: { label: 'Star', Icon: Star },
  heart: { label: 'Heart', Icon: Heart },
  leaf: { label: 'Leaf', Icon: Leaf },
  coffee: { label: 'Coffee', Icon: Coffee },
  ghost: { label: 'Ghost', Icon: Ghost },
  zap: { label: 'Lightning', Icon: Zap },
}

/** A newer backend can send an icon that this page cannot draw yet. */
export function avatarDrawing(icon: AvatarIcon): Drawing {
  return (drawings[icon] as Drawing | undefined) ?? { label: icon, Icon: User }
}
