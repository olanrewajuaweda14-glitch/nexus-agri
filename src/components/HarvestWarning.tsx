import { Warning } from './icons';
import type { Farm } from '../lib/types';
import { dayDate, shortDate } from '../lib/dates';
import { useHub } from '../lib/hub';
import { fieldSprays, harvestHold } from '../lib/sprays';

/**
 * Shown while a harvest or crop sale is being recorded inside a spray's
 * harvest interval. It warns and does not block: the farmer may be recording
 * a part of the field that was not sprayed.
 */
export function HarvestWarning({ farm, day }: { farm: Farm; day: string }) {
  const hub = useHub();
  const hold = harvestHold(fieldSprays(hub.sprays, farm), day);
  if (!hold.until) return null;
  const { spray, until } = hold.running[0];
  return (
    <p role="note" className="flex gap-2 rounded-card border border-danger bg-danger-tint p-3 text-label text-ink">
      <Warning className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
      <span>
        {spray.product} was sprayed on {shortDate(spray.date)}. Crops from the sprayed part are not safe to eat or sell before <b className="font-medium">{dayDate(until)}</b>.
      </span>
    </p>
  );
}
