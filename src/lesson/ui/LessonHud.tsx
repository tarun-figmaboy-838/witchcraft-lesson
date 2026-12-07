/**
 * The lesson's top bar, inside the 16:9 world: pause, sound on / off and Hear it again on the left,
 * the narration box (Willa's words) beside them — so the words never cover a control or the maths.
 * There is no skip: the lesson is the game's teaching (only the rotate notice offers a way on when a
 * phone is held upright). Every control is a real button (≥ 44 px, visible focus).
 */
import { useLayoutEffect, useRef } from 'react';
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
  const narrRef = useRef<HTMLDivElement>(null);
  // The box is centred on the screen while a sentence fits in two lines. On a narrow (phone) screen
  // a longer one would grow a third line down over the maths, so it takes the free space on the
  // right instead (data-wide). Measured centred each time the words or the screen change.
  useLayoutEffect(() => {
    const narr = narrRef.current;
    if (!narr) return undefined;
    const fit = () => {
      delete narr.dataset.wide;
      const box = narr.querySelector<HTMLElement>('.bubble');
      if (!box) return;
      const cs = getComputedStyle(box);
      const lineHeight = parseFloat(cs.lineHeight);
      const content = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (lineHeight > 0 && content > lineHeight * 2.5) narr.dataset.wide = 'true';
    };
    fit();
    const changes = new MutationObserver(fit);
    changes.observe(narr, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    return () => {
      changes.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);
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
      <div className="lhud__narr" aria-live="polite" ref={narrRef}>
        {narration}
      </div>
    </div>
  );
}
