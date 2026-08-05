import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import { isTutorialDone, markTutorialDone } from '../../utils/offerViewerTutorial';

const VISIBLE_MS = 3000;
const FADE_MS = 450;

/**
 * First-open swipe hint — appears automatically, holds ~3s, fades out.
 * No tap/interaction required.
 */
export default function SwipeTutorial({ onComplete }) {
  const [phase, setPhase] = useState('hidden'); // hidden | enter | hold | exit
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (isTutorialDone()) {
      onCompleteRef.current?.();
      return undefined;
    }

    let enterId;
    const holdId = window.setTimeout(() => setPhase('hold'), 80);
    const exitId = window.setTimeout(() => setPhase('exit'), VISIBLE_MS);
    const doneId = window.setTimeout(() => {
      markTutorialDone();
      setPhase('hidden');
      onCompleteRef.current?.();
    }, VISIBLE_MS + FADE_MS);

    enterId = window.requestAnimationFrame(() => setPhase('enter'));

    return () => {
      if (enterId) window.cancelAnimationFrame(enterId);
      window.clearTimeout(holdId);
      window.clearTimeout(exitId);
      window.clearTimeout(doneId);
    };
  }, []);

  if (phase === 'hidden') return null;

  return (
    <div
      className={`offer-viewer-tutorial offer-viewer-tutorial--${phase}`}
      role="status"
      aria-live="polite"
    >
      <div className="offer-viewer-tutorial__content">
        <div className="offer-viewer-tutorial__gesture" aria-hidden>
          <ChevronUp size={30} className="offer-viewer-tutorial__arrow" />
        </div>
        <p className="offer-viewer-tutorial__text">اسحب للأعلى لرؤية عروض أكثر</p>
      </div>
    </div>
  );
}
