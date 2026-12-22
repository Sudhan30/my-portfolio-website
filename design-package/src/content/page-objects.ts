// The paper object in each list page's header. Parts of the workbench lead to
// their rows.
import type { EntryId, PageId } from './portfolio';

export type HeaderId = 'tower' | 'notebook' | 'bench';

export const pageObjects: Record<PageId, { id: HeaderId; alt: string; parts?: EntryId[] }> = {
  work: { id: 'tower', alt: 'A small paper office building whose floors are drawers of records.' },
  ai: { id: 'notebook', alt: 'An open paper notebook with loose notes scattered around it.' },
  projects: {
    id: 'bench', alt: 'A paper tray holding a phone, a watchtower and a storage drum.',
    parts: ['babblescribe', 'argus', 'backup'],
  },
};
