// The words around each paper object in Engineering focus, in the order of
// focusPillars.
export type ObjectId = 'answer' | 'stream' | 'signals' | 'records' | 'path' | 'phone';

export interface FocusObject { id: ObjectId; caption: string; alt: string }

export const focusObjects: FocusObject[] = [
  {
    id: 'answer',
    caption: 'The wrong answer is now a test case.',
    alt: 'A paper speech bubble holding an answer beside a tray of test cards.',
  },
  {
    id: 'stream',
    caption: 'The missing events are replayed from the source records.',
    alt: 'A paper conveyor of event tiles with two gaps, and the source records behind it.',
  },
  {
    id: 'signals',
    caption: 'Weak signals add up to one case a reviewer can read.',
    alt: 'An open paper case folder with weak signal tiles scattered around it.',
  },
  {
    id: 'records',
    caption: 'One change reaches every copy of the customer record.',
    alt: 'A paper customer record joined by strips to copies beside four different buildings.',
  },
  {
    id: 'path',
    caption: 'The order is credited to the partner, and the late file is flagged.',
    alt: 'A folded paper path from a partner storefront past a visit marker to an order parcel.',
  },
  {
    id: 'phone',
    caption: 'The voice became text without leaving the phone.',
    alt: 'A paper phone with a voice wave of strips standing on its screen.',
  },
];
