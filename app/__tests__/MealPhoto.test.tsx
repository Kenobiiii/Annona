// SPDX-License-Identifier: AGPL-3.0-or-later
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { MealPhoto } from '@/features/meals/MealPhoto';
import { fakeApi } from '../test-utils/fakeApi';
import { CONNECTION, renderConnected } from '../test-utils/render';

const route = 'GET /api/v1/meals/photo';
const commons = {
  source: 'wikimedia',
  url: '/api/v1/photos/recipes/3',
  author: 'Jan Harenburg',
  license: 'CC BY-SA 4.0',
  page_url: 'https://commons.wikimedia.org/wiki/File:Paella.jpg',
};

it('shows the photo with the token and credits its author and licence', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const server = fakeApi({ [route]: commons });
  await renderConnected(<MealPhoto day="2026-11-24" slot="lunch" title="Paella" />, server.fetchImpl);
  const image = await screen.findByLabelText('Foto de Paella');
  expect(image.props.source).toEqual({
    uri: `${CONNECTION.baseUrl}/api/v1/photos/recipes/3`,
    headers: { Authorization: `Bearer ${CONNECTION.token}` },
  });
  const credit = screen.getByRole('link', { name: 'Foto: Jan Harenburg · CC BY-SA 4.0 · Wikimedia Commons' });
  await fireEvent.press(credit);
  expect(open).toHaveBeenCalledWith(commons.page_url);
  expect(server.called(route)[0].query).toEqual({ day: '2026-11-24', slot: 'lunch' });
});

it('labels AI pictures as such', async () => {
  const server = fakeApi({ [route]: { source: 'ai', url: '/api/v1/photos/recipes/3', author: null, license: null, page_url: null } });
  await renderConnected(<MealPhoto day="2026-11-24" slot="lunch" title="Paella" />, server.fetchImpl);
  expect(await screen.findByText('Imagen generada por IA')).toBeTruthy();
});

it('keeps the coloured band when there is no photo', async () => {
  const server = fakeApi({ [route]: { source: 'none', url: null, author: null, license: null, page_url: null } });
  await renderConnected(<MealPhoto day="2026-11-24" slot="lunch" title="Paella" />, server.fetchImpl);
  await waitFor(() => expect(server.called(route)).toHaveLength(1));
  expect(screen.queryByLabelText('Foto de Paella')).toBeNull();
});
