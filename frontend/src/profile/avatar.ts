// What an account can choose as its icon. The backend accepts exactly
// these values, see AVATAR_ICONS and AVATAR_COLORS in its db/schema.ts.
export const AVATAR_ICONS = [
  'user',
  'smile',
  'cat',
  'dog',
  'bird',
  'rocket',
  'star',
  'heart',
  'leaf',
  'coffee',
  'ghost',
  'zap',
] as const

export const AVATAR_COLORS = [
  'blue',
  'teal',
  'green',
  'amber',
  'red',
  'purple',
] as const

export type AvatarIcon = (typeof AVATAR_ICONS)[number]
export type AvatarColor = (typeof AVATAR_COLORS)[number]

export type AvatarChoice = {
  avatarIcon: AvatarIcon
  avatarColor: AvatarColor
}

export const AVATAR_ICON_LABELS: Record<AvatarIcon, string> = {
  user: 'Person',
  smile: 'Smiley',
  cat: 'Cat',
  dog: 'Dog',
  bird: 'Bird',
  rocket: 'Rocket',
  star: 'Star',
  heart: 'Heart',
  leaf: 'Leaf',
  coffee: 'Coffee',
  ghost: 'Ghost',
  zap: 'Lightning',
}

export const AVATAR_COLOR_LABELS: Record<AvatarColor, string> = {
  blue: 'Blue',
  teal: 'Teal',
  green: 'Green',
  amber: 'Amber',
  red: 'Red',
  purple: 'Purple',
}
