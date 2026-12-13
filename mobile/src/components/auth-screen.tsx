import { useRef, useState, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MobileTopBar } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { SocialIcon } from './social-icon';

export function PasswordField({ label = '密码', error, editable = true, ...props }: TextInputProps & { label?: string; error?: string }) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const input = useRef<TextInput>(null);
  return <View style={styles.passwordField}>
    <ThemedText type="smallBold">{label}</ThemedText>
    <View style={[styles.passwordShell, { borderColor: error ? theme.error : theme.border, backgroundColor: theme.backgroundElement }]}>
      <TextInput keyboardType={Platform.OS === 'ios' ? 'ascii-capable' : 'default'} {...props} ref={input} accessibilityLabel={label} editable={editable} autoCapitalize="none" autoCorrect={false} secureTextEntry={!visible} placeholderTextColor={theme.textSecondary} underlineColorAndroid="transparent" style={[styles.passwordInput, { color: theme.text }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={visible ? '隐藏密码' : '显示密码'} accessibilityState={{ disabled: !editable, selected: visible }} disabled={!editable} onPress={() => setVisible(value => !value)} style={({ pressed }) => [styles.visibility, { opacity: !editable ? 0.4 : pressed ? 0.55 : 1 }]}>
        <SocialIcon name={visible ? 'hide' : 'eye'} color={theme.primaryStrong} size={21} />
      </Pressable>
      {props.value && props.onChangeText ? <ClearInputAction label={label} disabled={!editable} onPress={() => { props.onChangeText?.(''); input.current?.focus(); }} /> : null}
    </View>
    {error ? <ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">{error}</ThemedText> : null}
  </View>;
}

export function AuthInputField({ label, editable = true, ...props }: TextInputProps & { label: string }) {
  const theme = useTheme();
  const input = useRef<TextInput>(null);
  return <View style={styles.passwordField}>
    <ThemedText type="smallBold">{label}</ThemedText>
    <View style={[styles.passwordShell, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
      <TextInput {...props} ref={input} accessibilityLabel={label} editable={editable} autoCapitalize="none" placeholderTextColor={theme.textSecondary} underlineColorAndroid="transparent" style={[styles.passwordInput, { color: theme.text }]} />
      {props.value && props.onChangeText ? <ClearInputAction label={label} disabled={!editable} onPress={() => { props.onChangeText?.(''); input.current?.focus(); }} /> : null}
    </View>
  </View>;
}

function ClearInputAction({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`清除${label}`} accessibilityState={{ disabled }} disabled={disabled}
    onPress={() => { if (!disabled) onPress(); }} style={({ pressed }) => [styles.visibility, { opacity: disabled ? 0.4 : pressed ? 0.55 : 1 }]}>
    <SocialIcon name="clear" size={18} color={theme.textSecondary} />
  </Pressable>;
}

export function AuthScreen({ title, description, onBack, children }: PropsWithChildren<{
  title: string; description: string; onBack: () => void;
}>) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.root, { backgroundColor: theme.background }]}>
      <MobileTopBar title={title} onBack={onBack} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.heading}>
              <ThemedText type="subtitle">{title}</ThemedText>
              <ThemedText themeColor="textSecondary">{description}</ThemedText>
            </View>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AuthTextAction({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.textAction, { opacity: disabled ? 0.45 : 1 }]}>
      <ThemedText themeColor="primary" type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 18, paddingBottom: 32 },
  card: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24, padding: 20, gap: 20 },
  heading: { gap: 10, marginBottom: 2 },
  textAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  passwordField: { gap: 9 },
  passwordShell: { minHeight: 54, borderWidth: 1, borderRadius: 16, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  passwordInput: { flex: 1, minWidth: 0, minHeight: 54, paddingHorizontal: 15, paddingVertical: 13, fontSize: 16 },
  visibility: { minWidth: 48, minHeight: 54, alignItems: 'center', justifyContent: 'center' },
});
