import { Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { NavigationIcon, type NavigationIconProps } from '@/components/navigation-icon';
import { ThemedText } from '@/components/themed-text';
import { bottomBarInset, TAB_CONTROL_HEIGHT } from '@/utils/bottom-bar';
import { usePublishEntry } from '@/components/publish-entry';

const destinations: Record<string, { label: string; icon: NavigationIconProps['name'] }> = {
  index: { label: '首页', icon: 'home' }, community: { label: '社区', icon: 'community' },
  publish: { label: '发布内容', icon: 'publish' }, messages: { label: '消息', icon: 'messages' },
  profile: { label: '我的', icon: 'profile' },
};

export default function TabsLayout() {
  return <TabsContent />;
}

function TabsContent() {
  const { open } = usePublishEntry();
  const colors = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottomInset = bottomBarInset(insets.bottom, Platform.OS);
  const isCompactWeb = Platform.OS === 'web' && width <= 768;

  return (
    <Tabs
      safeAreaInsets={{ bottom: bottomInset }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primaryStrong,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14, fontWeight: '700', marginTop: 1 },
        tabBarItemStyle: { paddingVertical: 2 },
        // Every destination centers its complete visual group in the same row.
        tabBarButton: ({ onPress, onLongPress, testID, style, 'aria-selected': selected }) => {
          const { label, icon } = destinations[route.name];
          const featured = icon === 'publish';
          const color = selected ? colors.primaryStrong : colors.textSecondary;
          return <Pressable onPress={onPress} onLongPress={onLongPress} testID={testID}
            accessibilityRole={featured || Platform.OS === 'ios' ? 'button' : 'tab'}
            accessibilityLabel={label} accessibilityState={featured ? undefined : { selected: Boolean(selected) }}
            style={[style, styles.tabSlot]}>
            {({ pressed }) => featured ? <View style={[styles.publishButton, pressed && styles.pressed]}>
              <NavigationIcon name="publish" color={colors.onPrimary} />
            </View> : <View style={[styles.tabStack, pressed && styles.pressed]}>
              <NavigationIcon name={icon} color={color} />
              <ThemedText style={[styles.tabLabel, { color }]}>{label}</ThemedText>
            </View>}
          </Pressable>;
        },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: 0,
          height: Platform.OS === 'web' ? undefined : TAB_CONTROL_HEIGHT + bottomInset,
          minHeight: isCompactWeb ? 72 : Platform.OS === 'web' ? 64 : undefined,
          paddingBottom: isCompactWeb ? 8 : Platform.OS === 'web' ? 6 : undefined,
          paddingTop: isCompactWeb ? 5 : Platform.OS === 'web' ? 4 : undefined,
          shadowOpacity: 0,
        },
      })}>
      <Tabs.Screen
        name="index"
        options={{
          title: '首页',
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: '社区',
        }}
      />
      <Tabs.Screen
        name="publish"
        listeners={{ tabPress: event => { event.preventDefault(); open(); } }}
        options={{
          title: '发布',
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: '发布内容',
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: '消息',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '我的',
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabSlot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 0 },
  tabStack: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  publishButton: { width: 44, height: 40, borderRadius: 14, backgroundColor: Colors.light.primary, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
});
