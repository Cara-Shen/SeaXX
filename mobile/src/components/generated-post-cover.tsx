import { Brand } from '@/constants/brand';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Fonts } from '@/constants/theme';
import { coverTitle, coverTypography, resolveCoverStyle, type CoverStyle } from '@/utils/cover-style';
import { ThemedText } from './themed-text';

// Code-native title composition: no external artwork, generated claims or upload.
export function GeneratedPostCover({ title, seed = title, coverStyle, thumbnail = false, onOverflow }: {
  title: string; seed?: string; coverStyle?: CoverStyle; thumbnail?: boolean; onOverflow?: (value: boolean) => void;
}) {
  void seed;
  const variant = resolveCoverStyle(coverStyle, coverTitle(title));
  // A square in a two-column feed is much narrower than Detail. Never paint
  // speculative 320-point type before native layout reports the real width.
  void thumbnail;
  const [height, setHeight] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const type = width === null ? null : coverTypography(title, width, variant, height || width);
  return <View accessibilityLabel={`文字封面：${title}`} onLayout={event => { const next = event.nativeEvent.layout.width; setHeight(event.nativeEvent.layout.height); setWidth(Number.isFinite(next) && next > 0 ? next : null); }} style={[styles.canvas, backgrounds[variant]]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {variant === 'paper' ? <><View style={styles.paperStroke} /><View style={styles.paperDot} /></> : null}
      {variant === 'note' ? <><View style={styles.tape} /><View style={styles.margin} />{[32, 44, 56, 68, 80].map(top => <View key={top} style={[styles.rule, { top: `${top}%` }]} />)}</> : null}
      {variant === 'collage' ? <><View style={styles.coralCut} /><View style={styles.blueCut} /><View style={styles.paperSheet} /><View style={styles.collageTape} /></> : null}
      {variant === 'pool' ? <><View style={styles.sun} /><View style={styles.water} /><View style={styles.rippleOne} /><View style={styles.rippleTwo} /></> : null}
    </View>
    <View style={[styles.copy, variant === 'note' && styles.noteCopy, variant === 'collage' && styles.collageCopy, variant === 'pool' && styles.poolCopy]}>
      {type && onOverflow ? <View accessible={false} aria-hidden style={{ height: 0, overflow: 'hidden' }}>
        <ThemedText allowFontScaling={false} style={[styles.title, type, variant === 'pool' && styles.poolTitle]}
          onTextLayout={({ nativeEvent: { lines } }) => onOverflow(lines.length > 6 || lines.reduce((sum, line) => sum + line.height, 0) > height * (variant === 'paper' ? 0.76 : variant === 'note' ? 0.72 : 0.64))}>
          {coverTitle(title)}
        </ThemedText>
      </View> : null}
      {type ? <ThemedText adjustsFontSizeToFit allowFontScaling={false} numberOfLines={6} style={[styles.title, type, variant === 'pool' && styles.poolTitle]}>{coverTitle(title)}</ThemedText> : null}
    </View>
  </View>;
}
const backgrounds = StyleSheet.create({ paper: { backgroundColor: '#FCFCF8' }, note: { backgroundColor: Brand.yellowSoft }, collage: { backgroundColor: '#EBEAE5' }, pool: { backgroundColor: Brand.blueSoft } });
const styles = StyleSheet.create({
  canvas: { flex: 1, width: '100%', overflow: 'hidden', justifyContent: 'center' },
  copy: { paddingHorizontal: '10%', paddingVertical: '12%' },
  title: { color: '#202723', fontFamily: Fonts.rounded, fontWeight: '700', letterSpacing: -0.35 },
  paperStroke: { position: 'absolute', left: '10%', top: '14%', width: '13%', height: '1.5%', backgroundColor: Brand.blue, borderRadius: 9 },
  paperDot: { position: 'absolute', right: '10%', bottom: '10%', width: '3%', aspectRatio: 1, borderRadius: 99, backgroundColor: Brand.yellow },
  tape: { position: 'absolute', width: '25%', height: '9%', left: '38%', top: '5%', backgroundColor: '#E3D2AB', opacity: 0.6, transform: [{ rotate: '-5deg' }] },
  margin: { position: 'absolute', left: '12%', top: '22%', bottom: '12%', width: 1, backgroundColor: '#E2B8A6' },
  rule: { position: 'absolute', left: '8%', right: '8%', height: 1, backgroundColor: '#DED7C2' },
  noteCopy: { paddingLeft: '18%', paddingRight: '12%', paddingTop: '16%' },
  coralCut: { position: 'absolute', width: '32%', height: '25%', left: '-7%', top: '3%', backgroundColor: Brand.yellow, transform: [{ rotate: '-13deg' }] },
  blueCut: { position: 'absolute', width: '55%', height: '27%', right: '-4%', bottom: '2%', backgroundColor: Brand.blue, transform: [{ rotate: '8deg' }] },
  paperSheet: { position: 'absolute', left: '8%', right: '9%', top: '13%', bottom: '14%', backgroundColor: '#FFFEF9', transform: [{ rotate: '-3deg' }] },
  collageTape: { position: 'absolute', width: '28%', height: '7%', right: '7%', top: '11%', backgroundColor: '#E2DCC8', opacity: 0.8, transform: [{ rotate: '11deg' }] },
  collageCopy: { paddingHorizontal: '15%', paddingVertical: '18%' },
  sun: { position: 'absolute', right: '-7%', top: '-8%', width: '38%', aspectRatio: 1, backgroundColor: Brand.yellow, borderRadius: 999 },
  water: { position: 'absolute', bottom: 0, height: '22%', left: 0, right: 0, backgroundColor: Brand.blue },
  rippleOne: { position: 'absolute', bottom: '10%', left: '9%', width: '36%', height: '2%', backgroundColor: Brand.blueSoft, transform: [{ rotate: '-4deg' }], borderRadius: 99 },
  rippleTwo: { position: 'absolute', bottom: '6%', right: '9%', width: '28%', height: '1.5%', backgroundColor: Brand.blueSoft, transform: [{ rotate: '4deg' }], borderRadius: 99 },
  poolCopy: { paddingBottom: '24%' },
  poolTitle: { color: '#173D58' },
});
