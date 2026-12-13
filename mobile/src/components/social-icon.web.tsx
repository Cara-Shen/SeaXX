import type { SocialIconProps } from './social-icon';

const paths = {
  chevronDown: 'm6 9 6 6 6-6',
  clear: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3 6 6 6m0-6-6 6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  calendar: 'M3 5h18v16H3Zm0 5h18M7 3v4m10-4v4M7 14h2m6 0h2m-10 4h2',
  drafts: 'M5 3h10l4 4v14H5Zm9 0v5h5M8 12h8m-8 4h6',
  location: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  pin: 'm9 3 6 0-1 6 4 4v2H6v-2l4-4Zm3 12v7',
  trash: 'M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  lock: 'M6 10h12v11H6Zm3 0V6a3 3 0 0 1 6 0v4m-3 4v3',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2Z',
  camera: 'M3 6h4l2-3h6l2 3h4v15H3Zm13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  settings: 'm9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h4l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Zm6 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  back: 'M15 4l-8 8 8 8',
  share: 'm14 3 8 7-8 7v-4C8 13 4 15 2 20c0-9 4-13 12-13Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  heartFilled: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  star: 'm12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8L2.2 9.2l6.8-1Z',
  starFilled: 'm12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8L2.2 9.2l6.8-1Z',
  comment: 'M21 11.5a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5Z',
  hide: 'm3 3 18 18M10 5c5-1 9 3 12 7l-3 3M6 6c-2 2-4 4-5 6 4 6 10 9 16 6M10 10a3 3 0 0 0 4 4',
  edit: 'm16 3 5 5L8 21H3v-5Zm-1 1 5 5',
  image: 'M3 3h18v18H3Zm0 13 5-5 5 5 3-3 5 5M16 7h.01',
  plus: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-4 9h8m-4-4v8',
};

// Local SVGs keep Web previews crisp without external icon-font requests.
export function SocialIcon({ name, size = 24, color = '#14233B' }: SocialIconProps) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block', flexShrink: 0 }} fill={name.endsWith('Filled') ? color : 'none'} stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
