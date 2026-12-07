/**
 * The lesson keypad, laid out like a phone (1–9, then delete, 0 and Check ✓). The physical keyboard works too (digits,
 * Backspace, Tab / arrows between boxes, Enter to check) — LessonScene listens for those keys.
 */
import { Icon } from '../../components/Icon';
import { LESSON_LABELS } from '../../content/lesson';

interface Props {
  readonly enabled: boolean;
  readonly onDigit: (digit: string) => void;
  readonly onDelete: () => void;
  readonly onCheck: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function Keypad({ enabled, onDigit, onDelete, onCheck }: Props) {
  return (
    <div className="keypad" role="group" aria-label="Number keypad" data-testid="lesson-keypad">
      {DIGITS.map((d) => (
        <button key={d} type="button" className="keypad__key" disabled={!enabled} onClick={() => onDigit(d)} data-testid={`key-${d}`}>
          {d}
        </button>
      ))}
      <button type="button" className="keypad__key keypad__key--del" disabled={!enabled} onClick={onDelete} aria-label="Delete" data-testid="key-del">
        ⌫
      </button>
      <button type="button" className="keypad__key" disabled={!enabled} onClick={() => onDigit('0')} data-testid="key-0">
        0
      </button>
      <button type="button" className="keypad__key keypad__key--check" disabled={!enabled} onClick={onCheck} aria-label={LESSON_LABELS.check} title={LESSON_LABELS.check} data-testid="lesson-check">
        <Icon name="check" size={28} />
      </button>
    </div>
  );
}
