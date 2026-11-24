// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Actions pinned to the bottom-right corner over the content (e.g. scan, chat). */
  floating?: ReactNode;
};

/** Room left under the content so the floating actions never cover the last item. */
const FLOATING_CLEARANCE = 80;

/** A scrolling page with theme background, comfortable padding and pull-to-refresh. */
export function Screen({ children, onRefresh, refreshing = false, floating }: Props) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        padding: spacing.lg,
        paddingBottom: spacing.xl + insets.bottom + (floating ? FLOATING_CLEARANCE : 0),
        gap: spacing.lg,
      }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
    >
      {children}
    </ScrollView>
  );
  if (!floating) return scroll;
  return (
    <View style={{ flex: 1 }}>
      {scroll}
      <View
        style={{
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg + insets.bottom,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        {floating}
      </View>
    </View>
  );
}
