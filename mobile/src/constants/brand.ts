/** D-070: sRGB samples converted from the owner's display-profile screenshots.
 * Screen approximations, not Pantone print values. Bright fills need dark ink.
 */
export const Brand = {
  name: 'SeaXX', blue: '#58C9D5', blueStrong: '#126B78',
  blueSoft: '#E8F7F9', blueTint: '#F3FAFB', blueBorder: '#C9E9ED', blueMuted: '#76A9B1',
  onBlue: '#123C43', yellow: '#FEE813', yellowSoft: '#FFFBD8', onYellow: '#514B12',
  ink: '#142F35', canvas: '#F8FAFA', white: '#FFFFFF',
} as const;

export const Night = {
  canvas: '#0F171E', surface: '#18232D', inset: '#22313C', border: '#384B56',
  ink: '#F2F6F8', muted: '#B2C2CC', link: '#74D5DF', tint: '#19373E',
  danger: '#FFACA7', alert: '#482B32', warm: '#433D20', gold: '#F4DF80',
} as const;

// Build immutable variants once. Switching schemes must never remount a form.
export function byScheme<T>(create: (night?: typeof Night) => T) {
  return { light: create(), dark: create(Night) };
}
