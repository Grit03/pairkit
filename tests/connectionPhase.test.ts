import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextConnectionPhase } from '../src/call/core/connectionPhase.ts';

test('only an established call enters recovery on media failure', () => {
  assert.equal(nextConnectionPhase('joining', 'failed'), 'joining');
  assert.equal(nextConnectionPhase('joining', 'disconnected'), 'joining');
  assert.equal(nextConnectionPhase('joining', 'connected'), 'connected');
  assert.equal(nextConnectionPhase('connected', 'failed'), 'recovering');
});

test('an interrupted connection can recover without an ICE restart', () => {
  assert.equal(nextConnectionPhase('connected', 'disconnected'), 'interrupted');
  assert.equal(nextConnectionPhase('interrupted', 'connecting'), 'interrupted');
  assert.equal(nextConnectionPhase('interrupted', 'connected'), 'connected');
});

test('repeated failures and intermediate states keep the original recovery', () => {
  assert.equal(nextConnectionPhase('interrupted', 'failed'), 'recovering');
  assert.equal(nextConnectionPhase('recovering', 'failed'), 'recovering');
  assert.equal(nextConnectionPhase('recovering', 'connecting'), 'recovering');
  assert.equal(nextConnectionPhase('recovering', 'disconnected'), 'recovering');
  assert.equal(nextConnectionPhase('recovering', 'connected'), 'connected');
});
