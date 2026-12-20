import {
  createBottomTabNavigator,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useTheme,
} from '@react-navigation/native';
import Calendar from 'lucide-react-native/icons/calendar';
import House from 'lucide-react-native/icons/house';
import User from 'lucide-react-native/icons/user';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LanguageSelector } from './LanguageSelector';
import { TrainingPhilosophyForm } from './TrainingPhilosophyForm';
import { palettes, spacing, typeSize } from './theme';
import TrainingOverviewScreen from './TrainingOverviewScreen';

type TabRoutes = {
  Today: undefined;
  MyWeek: undefined;
  MyProfile: undefined;
};

type LanguageSelectorProps = ComponentProps<typeof LanguageSelector>;

const Tab = createBottomTabNavigator<TabRoutes>();
const tabIcons = {
  Today: ({ color, size }) => <House color={color} size={size} aria-hidden />,
  MyWeek: ({ color, size }) => (
    <Calendar color={color} size={size} aria-hidden />
  ),
  MyProfile: ({ color, size }) => (
    <User color={color} size={size} aria-hidden />
  ),
} satisfies Record<
  keyof TabRoutes,
  NonNullable<BottomTabNavigationOptions['tabBarIcon']>
>;
const tabTitles = {
  Today: 'navigation.today',
  MyWeek: 'navigation.myWeek',
  MyProfile: 'navigation.myProfile',
} as const;

function TabContent({
  title,
  children,
  keyboardShouldPersistTaps,
}: {
  title: string;
  children: ReactNode;
  keyboardShouldPersistTaps?: 'handled';
}) {
  const { colors } = useTheme();

  return (
    <SafeAreaView edges={['left', 'right']} style={styles.scene}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

function TodayScreen() {
  const { t } = useTranslation();

  return (
    <TabContent title={t('navigation.today')}>
      <TrainingOverviewScreen />
    </TabContent>
  );
}

function MyWeekScreen() {
  const { t } = useTranslation();
  const { dark, colors } = useTheme();
  const palette = dark ? palettes.dark : palettes.light;

  return (
    <TabContent title={t('navigation.myWeek')}>
      <View style={styles.placeholder}>
        <Calendar size={32} color={colors.primary} aria-hidden />
        <Text style={[styles.placeholderText, { color: palette.muted }]}>
          {t('navigation.weekPlaceholder')}
        </Text>
      </View>
    </TabContent>
  );
}

function MyProfileScreen(props: LanguageSelectorProps) {
  const { t } = useTranslation();

  return (
    <TabContent
      title={t('navigation.myProfile')}
      keyboardShouldPersistTaps="handled"
    >
      <TrainingPhilosophyForm />
      <LanguageSelector {...props} />
    </TabContent>
  );
}

export function AppTabs({
  isDarkMode,
  ...language
}: Omit<LanguageSelectorProps, 'palette'> & { isDarkMode: boolean }) {
  const { t } = useTranslation();
  const palette = isDarkMode ? palettes.dark : palettes.light;
  const baseTheme = isDarkMode ? DarkTheme : DefaultTheme;
  const theme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: palette.accent,
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      border: palette.border,
    },
  };

  return (
    <NavigationContainer theme={theme}>
      <Tab.Navigator
        initialRouteName="Today"
        backBehavior="initialRoute"
        screenOptions={({ route }) => {
          const title = t(tabTitles[route.name]);
          return {
            title,
            headerShown: false,
            tabBarAccessibilityLabel: title,
            tabBarActiveTintColor: palette.accent,
            tabBarInactiveTintColor: palette.muted,
            tabBarLabelPosition: 'below-icon',
            tabBarIcon: tabIcons[route.name],
          };
        }}
      >
        <Tab.Screen name="Today" component={TodayScreen} />
        <Tab.Screen name="MyWeek" component={MyWeekScreen} />
        <Tab.Screen name="MyProfile">
          {() => <MyProfileScreen {...language} palette={palette} />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  scene: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    flexGrow: 1,
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.section,
    gap: spacing.section,
  },
  title: {
    fontSize: typeSize.heading,
    fontWeight: '700',
  },
  placeholder: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.section,
    gap: spacing.md,
  },
  placeholderText: {
    fontSize: typeSize.body,
    textAlign: 'center',
  },
});
