// app/(tabs)/_layout.tsx — bottom tab bar with 6 tabs including Profile.

import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../src/constants/theme';

type IoniconsName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; label: string; icon: IoniconsName; activeIcon: IoniconsName; color: string }[] = [
  { name: 'home',      label: 'Portal',    icon: 'grid-outline'   as IoniconsName, activeIcon: 'grid'    as IoniconsName, color: COLORS.text2 },
  { name: 'sentience', label: 'Mind',      icon: 'heart-outline'  as IoniconsName, activeIcon: 'heart'   as IoniconsName, color: COLORS.sentience },
  { name: 'veritas',   label: 'Shield',    icon: 'shield-outline' as IoniconsName, activeIcon: 'shield'  as IoniconsName, color: COLORS.veritas },
  { name: 'setu',      label: 'Setu',      icon: 'mic-outline'    as IoniconsName, activeIcon: 'mic'     as IoniconsName, color: COLORS.setu },
  { name: 'anant',     label: 'Mentor',    icon: 'bulb-outline'   as IoniconsName, activeIcon: 'bulb'    as IoniconsName, color: COLORS.anant },
  { name: 'profile',   label: 'Self',      icon: 'person-outline' as IoniconsName, activeIcon: 'person'  as IoniconsName, color: COLORS.text2 },
];

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: COLORS.text1,
        tabBarInactiveTintColor: COLORS.text3,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      {TABS.map(tab => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.label,
            tabBarIcon: ({ focused }) => {
              const color = focused ? tab.color : COLORS.text3;
              const iconName = focused ? tab.activeIcon : tab.icon;
              return (
                <View style={[
                  styles.iconWrap,
                  focused && { backgroundColor: tab.color + '15', borderColor: tab.color + '30' }
                ]}>
                  <Ionicons name={iconName} size={20} color={color} />
                </View>
              );
            },
            tabBarActiveTintColor: tab.color,
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.bg1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    borderTopWidth: 1,
    height: Platform.OS === 'ios' ? 92 : 70,
    paddingBottom: Platform.OS === 'ios' ? 32 : 12,
    paddingTop: 10,
    elevation: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  tabItem: { paddingTop: 0 },
  tabLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, marginTop: 4, letterSpacing: 0.5 },
  iconWrap: {
    width: 44, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'transparent',
  },
});
