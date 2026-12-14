// Tests de getTokenFromCookieHeader, qui lit le token dans un header Cookie
// brut (utilisé par le WebSocket).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { getTokenFromCookieHeader } from '../../src/lib/authCookie.js';

describe('getTokenFromCookieHeader', () => {
  test('trouve le token seul', () => {
    assert.equal(getTokenFromCookieHeader('token=abc'), 'abc');
  });

  test('trouve le token parmi d’autres cookies', () => {
    assert.equal(getTokenFromCookieHeader('theme=dark; token=abc; a=1'), 'abc');
  });

  test('garde les « = » contenus dans la valeur', () => {
    assert.equal(getTokenFromCookieHeader('token=ab=c'), 'ab=c');
  });

  test('renvoie null sans cookie token', () => {
    assert.equal(getTokenFromCookieHeader('theme=dark'), null);
  });

  test('renvoie null sans header', () => {
    assert.equal(getTokenFromCookieHeader(undefined), null);
  });
});
