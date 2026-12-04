/**
 * The lesson's top bar, inside the 16:9 world: chapter progress (nine pips and the chapter name),
 * then Hear it again, sound on / off, pause, and Skip lesson. Every control is a real button
 * (≥ 44 px, visible focus).
 */
import { Icon } from '../../components/Icon';
import { LESSON_CHAPTERS, LESSON_LABELS } from '../../content/lesson';

interface Props {
  readonly chapter: number;
  readonly canReplay: boolean;
  readonly soundOn: boolean;
  readonly onReplay: () => void;
  readonly onSound: () => void;
  readonly onPause: () => void;
  readonly onSkip: () => void;
}

export function LessonHud({ chapter, canReplay, soundOn, onReplay, onSound, onPause, onSkip }: Props) {
  const name = LESSON_CHAPTERS[chapter - 1] ?? '';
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
        <div className="lhud__progress" role="progressbar" aria-label="Lesson progress" aria-valuemin={1} aria-valuemax={LESSON_CHAPTERS.length} aria-valuenow={chapter} aria-valuetext={`Chapter ${chapter} of ${LESSON_CHAPTERS.length}: ${name}`}>
          <span className="lhud__pips" aria-hidden="true">
            {LESSON_CHAPTERS.map((c, i) => (
              <span key={c} className={`lhud__pip${i + 1 < chapter ? ' is-done' : ''}${i + 1 === chapter ? ' is-current' : ''}`} />
            ))}
          </span>
          <span className="lhud__chapter" data-testid="lesson-chapter">
            {name}
          </span>
        </div>
      </div>
      <button type="button" className="chip-btn chip-btn--skip lhud__skip" onClick={onSkip} data-testid="skip-lesson">
        <span>{LESSON_LABELS.skip}</span> <Icon name="skip" size={16} />
      </button>
    </div>
  );
}
