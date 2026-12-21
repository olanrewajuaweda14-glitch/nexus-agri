import { WarningCircle as CircleAlert, Info, Warning as TriangleAlert, X } from '../components/icons';
import type { Alert, Severity } from '../lib/agenda';
import { useHub } from '../lib/hub';
import { useNav } from '../lib/nav';

const LOOK: Record<Severity, { Icon: typeof Info; icon: string }> = {
  urgent: { Icon: CircleAlert, icon: 'text-danger' },
  warn: { Icon: TriangleAlert, icon: 'text-warning' },
  info: { Icon: Info, icon: 'text-water' },
};

export function AlertRow({ alert, compact = false }: { alert: Alert; compact?: boolean }) {
  const nav = useNav();
  const { dismiss } = useHub();
  const look = LOOK[alert.severity];
  const open = () => {
    const t = alert.target;
    if (t.to === 'field') nav.openField(t.fieldId, t.tab);
    else if (t.to === 'group') nav.go('animals', { groupId: t.groupId });
    else if (t.to === 'store') nav.go('store', { itemId: t.itemId });
    else if (t.to === 'owed') nav.go('owed');
    else nav.backup();
  };
  return (
    <li className="flex overflow-hidden rounded-card border border-line bg-paper">
      <button type="button" onClick={open} className="flex min-w-0 flex-1 gap-3 p-3.5 text-left hover:bg-panel">
        <look.Icon className={`mt-0.5 h-5 w-5 shrink-0 ${look.icon}`} aria-hidden />
        <span className="min-w-0">
          <span className="block font-medium leading-snug">{alert.title}</span>
          {alert.where && <span className="block text-label text-ink-3">{alert.where}</span>}
          {!compact && alert.detail && <span className="mt-1 block text-body leading-relaxed text-ink-2">{alert.detail}</span>}
        </span>
      </button>
      <button type="button" onClick={() => dismiss(alert.id)} className="shrink-0 self-start p-3 text-ink-3 hover:text-ink" aria-label={`Dismiss "${alert.title}"`}>
        <X className="h-4 w-4" aria-hidden />
      </button>
    </li>
  );
}
