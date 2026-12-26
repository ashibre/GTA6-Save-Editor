// GET /api/slot?file=: the parts of a save the Ammo, Consumables and Stats pages edit. Read once per save, and again
// whenever the save changes on disk (an edit saved: slots[].applied / modified).
import { useEffect, useState } from 'react';
import { useS, slotOf } from './store';
import type { SlotDetail } from './types';

const cache = new Map<string, unknown>();

// path: an engine GET that takes ?file= (its answer kept per save and version, as above; failed: the request didn't go)
export function useSlotApi<T>(path: string): T | null {
  const s = slotOf(useS());
  const id = s ? path + '|' + s.file + '|' + JSON.stringify(s.applied || null) + '|' + !!s.modified : '';
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!s || cache.has(id)) return;
    let live = true;
    fetch(path + '?file=' + encodeURIComponent(s.file)).then(r => r.json()).catch(() => ({ failed: 'request_failed' }))
      .then(d => { cache.set(id, { file: s.file, ...d }); if (live) redraw(n => n + 1); });
    return () => { live = false; };
  }, [id]);
  return (cache.get(id) as T) || null;
}

export const useDetail = () => useSlotApi<SlotDetail>('/api/slot');
