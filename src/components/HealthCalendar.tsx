import { useState } from 'react';
import { CalendarPlus } from './icons';
import { deviceOffsetSec, healthEvents, toIcs } from '../lib/calendar';
import { localToday } from '../lib/dates';
import type { AnimalEvent, AnimalGroup } from '../lib/livestock';
import { fileSlug, saveFile } from '../lib/saveFile';

/**
 * Downloads the coming health steps of one or more animal groups as a
 * calendar file, so the phone rings on vaccine days without the app open.
 */
export function HealthCalendarButton({ views, label, name, fallback }: {
  views: { group: AnimalGroup; events: AnimalEvent[] }[];
  label: string;
  /** Names the calendar ("Nexus Agri — {name}") and the file. */
  name: string;
  /** What to do when the phone can't open the file. */
  fallback: string;
}) {
  const [note, setNote] = useState<string | null>(null);
  const save = () => {
    const events = healthEvents(views, localToday());
    if (!events.length) return setNote('No health dates coming up.');
    saveFile(toIcs(events, `Nexus Agri — ${name}`, deviceOffsetSec()), `nexus-agri-${fileSlug(name)}.ics`, 'text/calendar;charset=utf-8');
    setNote(`Saved ${events.length} reminder${events.length === 1 ? '' : 's'}. Open the downloaded file to add them to your calendar; each one rings at 7 am. ${fallback}`);
  };
  return (
    <div className="space-y-2">
      <button type="button" className="btn btn-secondary press w-full sm:w-auto" onClick={save}>
        <CalendarPlus className="h-4 w-4" aria-hidden /> {label}
      </button>
      {note && <p role="status" className="text-label text-ink-2">{note}</p>}
    </div>
  );
}
