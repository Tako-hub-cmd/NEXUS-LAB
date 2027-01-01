import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from './controls';

export function Panel({ icon: Icon, title, subtitle, action, children, className, body, i = 0 }: {
  icon?: LucideIcon; title?: string; subtitle?: string; action?: ReactNode; children?: ReactNode; className?: string; body?: string; /** Order in the entrance animation. */ i?: number;
}) {
  return (
    <section className={cx('panel enter flex min-h-0 min-w-0 flex-col', className)} style={{ '--i': i } as CSSProperties}>
      {title && (
        <header className="flex items-center gap-3 border-b border-white/[0.055] px-3.5 py-2.5 max-[899px]:flex-wrap">
          {Icon && <span className="head-icon"><Icon size="1.45rem" strokeWidth={1.9} /></span>}
          <div className="min-w-0 flex-1 leading-tight max-[899px]:min-w-36"><h2 className="title truncate text-[1.06rem]">{title}</h2>{subtitle && <p className="mt-0.5 truncate text-[0.8rem] text-dim">{subtitle}</p>}</div>
          {action}
        </header>
      )}
      <div className={cx('min-h-0 flex-1', body ?? 'p-3.5')}>{children}</div>
    </section>
  );
}

export const StatusBadge = ({ on, label, tone = 'text-ok' }: { on: boolean; label?: string; tone?: string }) => (
  <span className="badge"><span className={cx('dot', on ? tone : 'text-mute')} />{label ?? (on ? 'Enabled' : 'Disabled')}</span>
);
