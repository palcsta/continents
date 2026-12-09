import React from 'react';
import { render, act } from '@testing-library/react';
import { CountryProvider, useCountry } from './CountryContext';

// jsdom has no matchMedia
beforeAll(() => {
  if (!window.matchMedia) {
    window.matchMedia = () => ({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    });
  }
});

jest.mock('../services/countriesService', () => ({
  countriesService: jest.fn(async () => ([
    { cca2: 'FR', cca3: 'FRA', name: { common: 'France' }, flags: { png: 'fr.png' } },
    { cca2: 'DE', cca3: 'DEU', name: { common: 'Germany' }, flags: { png: 'de.png' } },
    { cca2: 'US', cca3: 'USA', name: { common: 'United States' }, flags: { png: 'us.png' } }
  ]))
}));

jest.mock('../services/relService', () => ({
  relService: jest.fn(async () => [])
}));

// axios ships ESM that jest can't parse, so keep the service that imports it mocked
jest.mock('../services/blocService', () => ({
  getBlocsService: jest.fn(),
  saveBlocService: jest.fn()
}));

let ctx;
const Probe = () => {
  ctx = useCountry();
  return null;
};

const renderApp = async () => {
  const utils = render(
    <CountryProvider>
      <Probe />
    </CountryProvider>
  );
  await act(async () => {}); // let the initial fetch settle
  return utils;
};

beforeEach(() => {
  ctx = undefined;
});

test('game: clicking the right country grades the answer, wrong clicks paint red', async () => {
  await renderApp();

  act(() => ctx.startGameRound('fr', 'flagToMap'));
  expect(ctx.gameActive).toBe(true);
  expect(ctx.gameTargetId).toBe('fr');
  expect(ctx.gameResult).toBe(null);

  // wrong country
  act(() => ctx.clickOne('de'));
  expect(ctx.gameResult).toBe(false);
  expect(ctx.gameScore).toEqual({ correct: 0, wrong: 1 });
  expect(ctx.gameLastClick).toBe('de');
  expect(ctx.mapColor).toEqual([{ id: 'de', color: '#e74c3c' }]);
  expect(ctx.showDetail).toBe(null); // no details revealed on a miss

  // right country
  act(() => ctx.clickOne('fr'));
  expect(ctx.gameResult).toBe(true);
  expect(ctx.gameScore).toEqual({ correct: 1, wrong: 1 });
  // the miss stays painted until the round ends, the hit turns green
  expect(ctx.mapColor).toEqual([
    { id: 'de', color: '#e74c3c' },
    { id: 'fr', color: '#2ecc71' }
  ]);
  expect(ctx.showDetail).toBe('fr'); // answer is revealed
});

test('game: during a round the map does not run its normal selection', async () => {
  await renderApp();

  act(() => ctx.startGameRound('fr', 'flagToMap'));
  act(() => ctx.clickOne('de'));

  // a normal selection would have added de to `selected`; the game must not
  expect(ctx.selected).toEqual([]);
});

test('game: oceans are ignored and mapToFlag rounds only paint the gold prompt', async () => {
  await renderApp();

  act(() => ctx.startGameRound('fr', 'mapToFlag'));
  expect(ctx.mapColor).toEqual([{ id: 'fr', color: '#f1c40f' }]);

  // clicking the map is consumed but does not grade or paint anything
  act(() => ctx.clickOne('atlantic-ocean'));
  expect(ctx.gameResult).toBe(null);
  expect(ctx.gameScore).toEqual({ correct: 0, wrong: 0 });
  expect(ctx.mapColor).toEqual([{ id: 'fr', color: '#f1c40f' }]);

  act(() => ctx.clickOne('de'));
  expect(ctx.gameResult).toBe(null);
  expect(ctx.mapColor).toEqual([{ id: 'fr', color: '#f1c40f' }]);

  // the flag answer is graded through answerGame, and reveals the country
  act(() => ctx.answerGame(true, 'fr'));
  expect(ctx.gameResult).toBe(true);
  expect(ctx.gameScore).toEqual({ correct: 1, wrong: 0 });
  expect(ctx.mapColor).toEqual([{ id: 'fr', color: '#2ecc71' }]);
  expect(ctx.showDetail).toBe('fr');
});

test('game: ending a round clears the map and stops intercepting clicks', async () => {
  await renderApp();

  act(() => ctx.startGameRound('fr', 'flagToMap'));
  act(() => ctx.endGameRound());

  expect(ctx.gameActive).toBe(false);
  expect(ctx.gameTargetId).toBe(null);
  expect(ctx.mapColor).toEqual([]);
  expect(ctx.showDetail).toBe(null);

  // back to normal map behaviour
  act(() => ctx.clickOne('de'));
  expect(ctx.selected).toEqual(['de']);
});
