// The words around each paper object in Engineering focus, in the order of
// focusPillars. A topic without an object keeps its drawing.
export type ObjectId = 'answer' | 'stream' | 'phone';

export interface FocusObject { id: ObjectId; action: string; caption: string; alt: string }

export const focusObjects: (FocusObject | null)[] = [
  {
    id: 'answer',
    action: 'Mark as wrong',
    caption: 'The wrong answer is now a test case.',
    alt: 'A paper speech bubble holding an answer beside a tray of test cards.',
  },
  {
    id: 'stream',
    action: 'Run nightly check',
    caption: 'The missing events are replayed from the source records.',
    alt: 'A paper conveyor of event tiles with two gaps, and the source records behind it.',
  },
  null,
  null,
  null,
  {
    id: 'phone',
    action: 'Speak',
    caption: 'The voice became text without leaving the phone.',
    alt: 'A paper phone with a voice wave of strips standing on its screen.',
  },
];
