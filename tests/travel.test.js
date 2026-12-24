// Проверяем, что место на странице запоминается одинаково с полётом и без него.
// Настоящая страница здесь не нужна: подставляем простую модель её размеров.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeOf, scrollFor } from '../src/flight/place.js';

const withFlight = { on: true, travel: 2250, landing: 2880 };
const without = { on: false, travel: 0, landing: 1130 };

test('место ниже полёта одно и то же в обеих версиях страницы', () => {
  for (const below of [0, 300, 5000]) {
    const saved = placeOf(withFlight, withFlight.landing + below);
    assert.equal(saved, below);
    assert.equal(scrollFor(without, saved), without.landing + below);
    assert.equal(placeOf(without, scrollFor(without, saved)), below);
  }
});

test('место внутри полёта возвращает к началу', () => {
  const saved = placeOf(withFlight, 1200);
  assert.equal(saved, null);
  assert.equal(scrollFor(withFlight, saved), 0);
  assert.equal(scrollFor(without, saved), 0);
});

test('с первого экрана без полёта не попадаем в середину полёта', () => {
  assert.equal(scrollFor(withFlight, placeOf(without, 0)), 0);
});
