/**
 * Shared Playwright fixtures: browser tests never make a sound on the machine running them.
 *
 * Every sound in the game (voice, music, effects) is Web Audio routed to `ctx.destination`, the
 * speakers. Each page gets an init script that sends anything connected to the speakers through a
 * zero-volume gain instead, so the whole graph still runs exactly as in play (clip lengths, `ended`
 * events, the lip-sync analyser) but nothing is heard. `window.__testAudioMuted` turns true once a
 * connection has been silenced, so a test can check it. The browsers are also launched muted where
 * they allow it (playwright.config.ts).
 */
import { test as base, expect } from '@playwright/test';

function silenceSpeakers() {
  const Node = window.AudioNode;
  const Speakers = window.AudioDestinationNode;
  if (!Node || !Speakers) return;
  const connect = Node.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
  const gates = new WeakMap<BaseAudioContext, GainNode>();
  Node.prototype.connect = function (this: AudioNode, target: unknown, ...rest: unknown[]) {
    if (target instanceof Speakers) {
      let gate = gates.get(target.context);
      if (!gate) {
        gate = target.context.createGain();
        gate.gain.value = 0;
        connect.call(gate, target);
        gates.set(target.context, gate);
      }
      (window as unknown as { __testAudioMuted?: boolean }).__testAudioMuted = true;
      return connect.call(this, gate, ...rest);
    }
    return connect.call(this, target, ...rest);
  } as typeof Node.prototype.connect;
}

export const test = base.extend({
  // (Playwright's `use`, named `provide` so the React-hooks lint rule doesn't mistake it for a hook.)
  context: async ({ context }, provide) => {
    await context.addInitScript(silenceSpeakers);
    await provide(context);
  },
});

export { expect };
