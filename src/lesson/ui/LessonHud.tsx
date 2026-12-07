/**
 * The lesson's top bar, inside the 16:9 world: pause, sound on / off and Hear it again on the left,
 * the narration box (Willa's words) beside them — so the words never cover a control or the maths.
 * There is no skip: the lesson is the game's teaching (only the rotate notice offers a way on when a
 * phone is held upright). Every control is a real button (≥ 44 px, visible focus).
 */
import type { ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import { LESSON_LABELS } from '../../content/lesson';

interface Props {
  readonly canReplay: boolean;
  readonly soundOn: boolean;
  readonly onReplay: () => void;
  readonly onSound: () => void;
  readonly onPause: () => void;
  readonly narration: ReactNode;
}

export function LessonHud({ canReplay, soundOn, onReplay, onSound, onPause, narration }: Props) {
  return (
    <div className="lhud">
      <div className="lhud__left">
        <button type="button" className="round-btn lhud__btn" onClick={onPause} aria-label="Pause" data-testid="lesson-pause">
          <Icon name="pause" />
        </button>
        <button type="button" className="round-btn lhud__btn" onClick={onSound} aria-label={soundOn ? 'Mute sound' : 'Turn sound on'} aria-pressed={!soundOn} data-testid="lesson-mute">
          <Icon name={soundOn ? 'sound' : 'mute'} />
        </button>
        <button type="button" className="round-btn lhud__btn" onClick={onReplay} disabled={!canReplay} aria-label={LESSON_LABELS.replay} title={LESSON_LABELS.replay} data-testid="lesson-replay">
          <Icon name="replay" />
        </button>
      </div>
      <div className="lhud__narr" aria-live="polite">
        {narration}
      </div>
    </div>
  );
}
