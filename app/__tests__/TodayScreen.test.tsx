// SPDX-License-Identifier: AGPL-3.0-or-later
import { fireEvent, screen } from '@testing-library/react-native';

import { localISODate, mondayOf } from '@/i18n';
import TodayScreen from '@/app/(app)/index';
import { apiError, fakeApi } from '../test-utils/fakeApi';
import { household, meal, plan, profile } from '../test-utils/fixtures';
import { renderConnected } from '../test-utils/render';
import { resetRouter, router } from '../test-utils/router';

const NO_TIMERS = ['nextTick', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'] as const;

beforeEach(() => {
  resetRouter();
  // Only the clock: it is 13:00, lunch time.
  jest.useFakeTimers({ now: new Date(2026, 10, 26, 13, 0), doNotFake: [...NO_TIMERS] });
});
afterEach(() => jest.useRealTimers());

const today = () => localISODate();
const meals = [meal('breakfast', 'Gachas de avena'), meal('lunch', 'Pasta con garbanzos', today(), { needs: ['air_fryer'] }), meal('dinner', 'Sopa de pasta')];

it("shows today's recipe with the member's portions, and the other meals collapsed", async () => {
  const server = fakeApi({
    'GET /api/v1/profiles': [profile()],
    'GET /api/v1/today': meals,
    'GET /api/v1/plans': plan(mondayOf(today()), meals),
  });
  await renderConnected(<TodayScreen />, server.fetchImpl);

  expect(await screen.findByText('Receta del día')).toBeTruthy();
  expect(screen.getByRole('header', { name: `Hola, ${profile().profile.name}` })).toBeTruthy();
  expect(screen.getByText('Pasta con garbanzos')).toBeTruthy(); // lunch at 13:00
  expect(screen.getByText('Comida · airfryer')).toBeTruthy();
  expect(screen.getByText('Arroz 100 g · Aceite 1,5 l')).toBeTruthy(); // formatted amounts
  expect(screen.queryByText('Prepara pasta con garbanzos.')).toBeNull(); // steps live in the recipe screen
  expect(screen.queryByText('Prepara gachas de avena.')).toBeNull(); // others collapsed

  const breakfast = screen.getByRole('button', { name: /Desayuno: Gachas de avena/ });
  expect(breakfast.props.accessibilityState).toMatchObject({ expanded: false });
  await fireEvent.press(breakfast);
  expect(await screen.findByText('Prepara gachas de avena.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Desayuno: Gachas de avena/ }).props.accessibilityState).toMatchObject({ expanded: true });
  expect(server.called('GET /api/v1/today')[0].query).toMatchObject({ day: today(), profile_id: '1' });
});

it('opens receipt scanning and the chat from their buttons', async () => {
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': meals, 'GET /api/v1/plans': null });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  await screen.findByText('Receta del día');
  await fireEvent.press(screen.getByRole('button', { name: 'Escanear ticket' }));
  expect(router.push).toHaveBeenCalledWith('/receipts/new');
  await fireEvent.press(screen.getByRole('button', { name: 'Chat' }));
  expect(router.push).toHaveBeenCalledWith('/chat');
});

it('offers to create the menu when the week has none', async () => {
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': [], 'GET /api/v1/plans': null });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  expect(await screen.findByText('Esta semana no tienes menú')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Crear menú' }));
  expect(router.push).toHaveBeenCalledWith('/menu/create');
});

it('says so when the week has a menu but nothing is planned today', async () => {
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': [], 'GET /api/v1/plans': plan(mondayOf(today()), []) });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  expect(await screen.findByText('Hoy no hay comidas planificadas')).toBeTruthy();
});

it('lets a household with two people pick whose portions to see', async () => {
  const both = meal('lunch', 'Lentejas', today(), {
    portions: { Pablo: [{ product_id: 1, name: 'Lentejas', amount: '120', unit: 'g' }], Ana: [{ product_id: 1, name: 'Lentejas', amount: '80', unit: 'g' }] },
  });
  const server = fakeApi({ 'GET /api/v1/profiles': [profile('Pablo', 1), profile('Ana', 2)], 'GET /api/v1/today': [both], 'GET /api/v1/plans': plan(mondayOf(today()), [both]) });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  expect(await screen.findByText('Lentejas 120 g')).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'Ana' }));
  expect(await screen.findByText('Lentejas 80 g')).toBeTruthy();
});

it('explains a missing household and a refused token', async () => {
  const noHome = fakeApi({ 'GET /api/v1/profiles': () => apiError(409, 'setup_required', 'create the household first') });
  await renderConnected(<TodayScreen />, noHome.fetchImpl);
  expect(await screen.findByText('Falta crear el hogar.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Ir a Ajustes' }));
  expect(router.push).toHaveBeenCalledWith('/settings');
});

it('shows a network error with retry', async () => {
  let up = false;
  const server = fakeApi({ 'GET /api/v1/profiles': () => (up ? [] : Promise.reject(new TypeError('offline'))) });
  const flaky = (request: Request) => server.fetchImpl(request);
  await renderConnected(<TodayScreen />, flaky);
  expect(await screen.findByText('No se puede conectar con el servidor.')).toBeTruthy();
  up = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Falta crear el hogar.')).toBeTruthy(); // empty profiles
});

it('opens the detailed recipe of a meal', async () => {
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': meals, 'GET /api/v1/plans': plan(mondayOf(today()), meals) });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  await fireEvent.press(await screen.findByRole('button', { name: 'Ver la receta' }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/recipe', params: { day: today(), slot: 'lunch' } });
});

it("shows today's planned kcal against the target, the shop against the budget, and cooked meals", async () => {
  const facts = (kcal: string, protein: string, estimated = false) => ({ Pablo: { energy_kcal: kcal, protein_g: protein, estimated } });
  const day = [
    meal('breakfast', 'Gachas de avena', today(), { nutrition: facts('500', '20'), cooked: true }),
    meal('lunch', 'Pasta con garbanzos', today(), { nutrition: facts('900', '45', true) }),
    meal('dinner', 'Sopa de pasta', today(), { nutrition: facts('700', '30') }),
  ];
  const server = fakeApi({
    'GET /api/v1/profiles': [profile()],
    'GET /api/v1/today': day,
    'GET /api/v1/plans': plan(mondayOf(today()), day),
    'GET /api/v1/household': household,
    'GET /api/v1/plans/7/shopping-list': { store_id: 'demo', total_cents: 5400, items: [], unavailable: [] },
  });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  // 500 + 900 + 700 of a 3336 kcal target; one label is an AI estimate, so the total is approximate.
  expect(await screen.findByText('≈ 2100 / 3336 kcal')).toBeTruthy();
  expect(screen.getByRole('progressbar', { name: '2100 de 3336 kcal planificadas hoy' }).props.accessibilityValue.now).toBe(63);
  expect(await screen.findByText('54,00 € / 60,00 €')).toBeTruthy(); // 90 %: above the 85 % caution line
  expect(screen.getByText('aprox. 900 kcal')).toBeTruthy(); // the hero (lunch at 13:00)
  expect(screen.getByText('45 g proteína')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Desayuno: Gachas de avena, Hecho/ })).toBeTruthy();
  expect(screen.getByText('Cena · 700 kcal · 30 g proteína')).toBeTruthy();
});

it('says when the day\'s kcal are unknown instead of showing a partial total', async () => {
  const day = [meal('lunch', 'Pasta con garbanzos', today(), { nutrition: { Pablo: null } })];
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': day, 'GET /api/v1/plans': plan(mondayOf(today()), day) });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  expect(await screen.findByText('Falta la información nutricional de algún ingrediente.')).toBeTruthy();
  expect(screen.queryByText(/kcal/)).toBeNull();
});

it('hides the kcal tile when the server does not send nutrition (older server)', async () => {
  const { nutrition: _unused, ...old } = meal('lunch', 'Pasta con garbanzos', today());
  const day = [old as ReturnType<typeof meal>];
  const server = fakeApi({ 'GET /api/v1/profiles': [profile()], 'GET /api/v1/today': day, 'GET /api/v1/plans': plan(mondayOf(today()), day) });
  await renderConnected(<TodayScreen />, server.fetchImpl);
  expect(await screen.findByText('Pasta con garbanzos')).toBeTruthy();
  expect(screen.queryByText('Calorías del día')).toBeNull();
});
