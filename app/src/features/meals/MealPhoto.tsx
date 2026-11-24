// SPDX-License-Identifier: AGPL-3.0-or-later
import { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';

import type { Schemas } from '@/api/client';
import { useMealPhoto } from '@/api/hooks';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useConnection } from '@/connection/ConnectionProvider';
import { slotHue, slotIcon } from '@/features/meals/slotIcon';
import { t } from '@/i18n';
import { useTheme } from '@/theme';

type Props = { day: string; slot: Schemas['MealSlot']; title: string; height?: number };

/** The dish photo with its credit, or the slot's coloured band while loading or when there is none. */
export function MealPhoto({ day, slot, title, height = 180 }: Props) {
  const { hues, spacing } = useTheme();
  const { connection } = useConnection();
  const photo = useMealPhoto(day, slot);
  const [broken, setBroken] = useState(false);
  const hue = hues[slotHue(slot)];
  const data = photo.data;
  const show = data?.url && connection && !broken;

  const band = (
    <View style={{ height: Math.round(height * 0.6), backgroundColor: hue.band, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={slotIcon(slot)} size={52} color={hue.fg} />
    </View>
  );
  if (!show || !data?.url || !connection) return band;

  const credit =
    data.source === 'ai'
      ? t('photo.ai')
      : data.author
        ? t('photo.credit', { author: data.author, license: data.license ?? '' })
        : t('photo.credit.noAuthor', { license: data.license ?? '' });
  return (
    <View>
      <Image
        source={{ uri: `${connection.baseUrl}${data.url}`, headers: { Authorization: `Bearer ${connection.token}` } }}
        accessibilityLabel={t('photo.alt', { dish: title })}
        resizeMode="cover"
        onError={() => setBroken(true)}
        style={{ width: '100%', height, backgroundColor: hue.band }}
      />
      {data.page_url ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={credit}
          accessibilityHint={t('photo.credit.hint')}
          onPress={() => void Linking.openURL(data.page_url as string)}
          style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, minHeight: 24 }}
        >
          <AppText variant="caption" muted numberOfLines={1}>
            {credit}
          </AppText>
        </Pressable>
      ) : (
        <AppText variant="caption" muted style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
          {credit}
        </AppText>
      )}
    </View>
  );
}
