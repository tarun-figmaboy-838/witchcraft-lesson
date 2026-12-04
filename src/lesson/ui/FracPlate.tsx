/**
 * A stacked fraction on a small brass plate: the label under a vessel, a term on the equation
 * board, or a big fraction. '#n' / '#d' are answer boxes for the keypad — real buttons that take
 * focus (the keypad and the keyboard type into the active box). Presentation only.
 */
import type { FracLabel, Part } from '../types';

/** The answer boxes of the active entry question. */
export interface EntryView {
  readonly n: string;
  readonly d: string;
  readonly active: 'n' | 'd';
  readonly enabled: boolean;
  /** The last check was wrong: the boxes shake once and their digits are replaced by the next key. */
  readonly wrong: number;
  readonly onFocus: (field: 'n' | 'd') => void;
}

const BOX_NAME = { n: 'Top number (numerator)', d: 'Bottom number (denominator)' } as const;

export function FracNumber({ part, field, entry, hl, testId }: { readonly part: Part; readonly field: 'n' | 'd'; readonly entry: EntryView | null; readonly hl: boolean; readonly testId?: string }) {
  const isBox = part === '#n' || part === '#d';
  if (isBox && entry) {
    const value = entry[field];
    const active = entry.active === field && entry.enabled;
    return (
      <button
        type="button"
        className={`fp__box${active ? ' is-active' : ''}${value ? ' is-filled' : ''}`}
        onClick={() => entry.onFocus(field)}
        disabled={!entry.enabled}
        aria-label={`${BOX_NAME[field]}: ${value || 'empty'}`}
        aria-pressed={active}
        data-testid={testId ? `${testId}-${field}` : `lesson-box-${field}`}
        data-box={field}
      >
        <span key={entry.wrong} className={entry.wrong ? 'fp__box-digits is-wrong' : 'fp__box-digits'}>
          {value || ' '}
        </span>
      </button>
    );
  }
  if (isBox) return <span className="fp__box fp__box--idle" aria-hidden="true">{' '}</span>;
  return <span className={`fp__num${hl ? ' is-hl' : ''}${part === null ? ' is-blank' : ''}`}>{part ?? ' '}</span>;
}

interface Props {
  readonly label: FracLabel;
  readonly entry?: EntryView | null;
  readonly testId?: string;
  readonly glow?: boolean;
  readonly big?: boolean;
  readonly notes?: { readonly n?: string | null; readonly d?: string | null };
}

const spoken = (p: Part) => (p === null ? 'blank' : p === '#n' || p === '#d' ? 'answer box' : p);

export function FracPlate({ label, entry = null, testId, glow = false, big = false, notes }: Props) {
  const hl = label.hl ?? null;
  return (
    <span
      className={`fp${big ? ' fp--big' : ''}${label.tone ? ` fp--${label.tone}` : ''}${glow ? ' is-glow' : ''}`}
      data-testid={testId}
      data-value={`${label.n ?? ''}/${label.d ?? ''}`}
      role={entry ? 'group' : 'img'}
      aria-label={`${spoken(label.n)} over ${spoken(label.d)}`}
    >
      <span className="fp__row">
        <FracNumber part={label.n} field="n" entry={entry} hl={hl === 'n' || hl === 'nd'} testId={testId} />
        {notes?.n && <span className="fp__note fp__note--n">{notes.n}</span>}
      </span>
      <span className="fp__bar" aria-hidden="true" />
      <span className="fp__row">
        <FracNumber part={label.d} field="d" entry={entry} hl={hl === 'd' || hl === 'nd'} testId={testId} />
        {notes?.d && <span className="fp__note fp__note--d">{notes.d}</span>}
      </span>
    </span>
  );
}
