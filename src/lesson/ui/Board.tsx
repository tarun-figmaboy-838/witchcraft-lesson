/**
 * The equation board above the vessels: terms appear left → right, numbers light up in time with
 * Willa's words ("2n" = numerator of term 2), small badges (×2) float over terms, and '#n' / '#d'
 * are the keypad's answer boxes. Uses the café's painted board plate. Presentation only.
 */
import type { Equation } from '../types';
import { FracNumber } from './FracPlate';
import type { EntryView } from './FracPlate';

export function Board({ eq, entry }: { readonly eq: Equation; readonly entry: EntryView | null }) {
  const hl = new Set(eq.hl ?? []);
  const shownText = eq.terms
    .slice(0, eq.shown)
    .map((t) => (t.t === 'o' ? t.v : `${t.n === '#n' ? 'blank' : (t.n ?? 'blank')} over ${t.d === '#d' ? 'blank' : (t.d ?? 'blank')}`))
    .join(' ');
  return (
    // Nothing written yet: the board keeps its place (no jump when it fills) but isn't drawn, so an
    // empty frame never waits on screen.
    <div className={`lboard${eq.shown === 0 ? ' is-empty' : ''}`} data-testid="lesson-board" role="group" aria-label={`Equation: ${shownText}`} aria-hidden={eq.shown === 0 || undefined}>
      {eq.terms.map((term, i) => {
        const shown = i < eq.shown;
        const whole = hl.has(String(i));
        const badge = eq.badges?.[i];
        if (term.t === 'o') {
          return (
            <span key={i} className={`lboard__op${shown ? ' is-shown' : ''}`} aria-hidden="true">
              {term.v}
            </span>
          );
        }
        return (
          <span key={i} className={`lboard__term${shown ? ' is-shown' : ''}${whole ? ' is-hl' : ''}${term.tone === 'result' ? ' is-result' : ''}`} aria-hidden={entry && (term.n === '#n' || term.d === '#d') ? undefined : true} data-testid={`lesson-term-${i}`}>
            {badge && <span className="lboard__badge">{badge}</span>}
            <FracNumber part={term.n} field="n" entry={entry} hl={hl.has(`${i}n`)} />
            <span className="lboard__bar" />
            <FracNumber part={term.d} field="d" entry={entry} hl={hl.has(`${i}d`)} />
          </span>
        );
      })}
    </div>
  );
}
