import { Brand, Night } from '@/constants/brand';
import { useState, type Ref } from 'react';
import { useColorScheme, Platform, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { hashtagSegments } from '@/utils/post-presentation';
import { bodyReferenceSegments, type BodyReference } from '@/utils/body-references';

// Native marked text must have exactly one painter throughout IME composition.
// Use the inert highlight mirror only after native editing ends. Web can keep
// its transparent input from the initial empty render, without a color switch.
export function HashtagInput({ value = '', knownLabels = [], references = [], inputRef, style, onScroll, onFocus, onBlur, ...props }: TextInputProps & { knownLabels?: string[]; references?: BodyReference[]; inputRef?: Ref<TextInput> }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const [offset, setOffset] = useState(0);
  const [focused, setFocused] = useState(false);
  const useMirror = Platform.OS === 'web' || (!focused && value.length > 0);
  const flat = StyleSheet.flatten(style) ?? {};
  const textStyle: TextStyle = { ...flat, height: undefined, minHeight: undefined, maxHeight: undefined,
    borderWidth: 0, borderBottomWidth: 0, backgroundColor: 'transparent', color: flat.color ?? (night?.ink ?? '#14233B'),
    transform: [{ translateY: -offset }] };
  return <View style={{ position: 'relative', height: flat.height, minHeight: flat.minHeight }}>
    {useMirror && value ? <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Text style={textStyle}>{bodyReferenceSegments(value, references).flatMap(part => part.reference ? [{ text: part.text, tag: 'reference' }] : hashtagSegments(part.text, knownLabels)).map((part, index) => <Text key={index} style={part.tag ? { color: night?.link ?? Brand.blueStrong } : undefined}>{part.text}</Text>)}</Text>
    </View> : null}
    <TextInput {...props} ref={inputRef} multiline value={value} style={[style, useMirror ? { color: 'transparent' } : null]}
      onFocus={event => { setFocused(true); onFocus?.(event); }}
      onBlur={event => { setFocused(false); onBlur?.(event); }}
      onScroll={event => { setOffset(Math.max(0, event.nativeEvent.contentOffset.y)); onScroll?.(event); }} />
  </View>;
}
