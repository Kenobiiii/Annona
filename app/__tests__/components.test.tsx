// SPDX-License-Identifier: AGPL-3.0-or-later
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '@/components/Button';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { Pill } from '@/components/Pill';
import { ProgressBar } from '@/components/ProgressBar';
import { StatTile } from '@/components/StatTile';
import { palettes } from '@/theme/tokens';

const light = palettes.light; // jest renders with the light scheme

function fillColor(name: string): string {
  const bar = screen.getByRole('progressbar', { name });
  const fill = bar.children[0] as unknown as { props: { style: { backgroundColor: string } } };
  return fill.props.style.backgroundColor;
}

describe('ProgressBar', () => {
  it('speaks its value as a percentage, clamped to 0-100', async () => {
    await render(
      <>
        <ProgressBar value={1240} max={2300} label="1240 de 2300 kcal" />
        <ProgressBar value={60} max={45} label="60 de 45 €" />
        <ProgressBar value={5} max={0} label="sin objetivo" />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: '1240 de 2300 kcal' }).props.accessibilityValue).toEqual({ min: 0, max: 100, now: 54 });
    expect(screen.getByRole('progressbar', { name: '60 de 45 €' }).props.accessibilityValue.now).toBe(100);
    expect(screen.getByRole('progressbar', { name: 'sin objetivo' }).props.accessibilityValue.now).toBe(0);
  });
});

describe('StatTile', () => {
  it('shows label and value, and colours the bar by how full it is', async () => {
    await render(
      <>
        <StatTile label="Calorías" value="1.240 / 2.300" progress={{ value: 1240, max: 2300, label: 'ok' }} />
        <StatTile label="Presupuesto" value="40 / 45 €" progress={{ value: 40, max: 45, label: 'near', cautionAt: 0.85 }} />
        <StatTile label="Presupuesto" value="50 / 45 €" progress={{ value: 50, max: 45, label: 'over', cautionAt: 0.85 }} />
      </>,
    );
    expect(screen.getByText('1.240 / 2.300')).toBeTruthy();
    expect(fillColor('ok')).toBe(light.primary);
    expect(fillColor('near')).toBe(light.caution);
    expect(fillColor('over')).toBe(light.danger);
  });
});

describe('ListRow', () => {
  it('is a button named after title and subtitle when pressable', async () => {
    const onPress = jest.fn();
    await render(<ListRow title="Tortilla de patata" subtitle="Cena" leading={<IconBadge name="weather-night" />} onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tortilla de patata, Cena' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is plain content when not pressable', async () => {
    await render(<ListRow title="Zanahorias" subtitle="1 kg" trailing={<Pill label="9 días" />} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('9 días')).toBeTruthy();
  });
});

describe('Button with an icon', () => {
  it('keeps the label as its accessible name', async () => {
    const onPress = jest.fn();
    await render(<Button label="Escanear ticket" icon="receipt" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Escanear ticket' }));
    expect(onPress).toHaveBeenCalled();
  });
});
