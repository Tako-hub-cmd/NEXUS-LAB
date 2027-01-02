import { useEffect, useState } from 'react';
import { keyName, type KeyAction } from '@/core/settings';
import { bindKey, useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { cx } from '@/ui/controls';

export const KEYS: Record<KeyAction, string> = { forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', sprint: 'Sprint', jump: 'Jump', crouch: 'Crouch', reload: 'Reload', interact: 'Interact', menu: 'Open menu', radar: 'Toggle radar', esp: 'Toggle ESP', aimbot: 'Toggle aim assist', noclip: 'Toggle noclip', panic: 'Panic key', thirdPerson: 'Third person', mode: 'Switch interface mode' };

export function KeyBind({ action }: { action: KeyAction }) {
  const code = useSettings((s) => s.settings.controls.keys[action]), [wait, setWait] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const f = (e: KeyboardEvent): void => { e.preventDefault(); e.stopPropagation(); setWait(false); if (e.code === 'Escape' || !e.code) return; const clash = bindKey(action, e.code); if (clash) toast(`${keyName(e.code)} was in use. “${KEYS[clash]}” now uses ${keyName(code)}.`, 'info'); };
    const out = (): void => setWait(false);
    window.addEventListener('keydown', f, true); window.addEventListener('pointerdown', out, true);
    return () => { window.removeEventListener('keydown', f, true); window.removeEventListener('pointerdown', out, true); };
  }, [wait, action, code]);
  return <div className="flex h-9 items-center justify-between"><span className="text-[#c6ced8]">{KEYS[action]}</span><button type="button" data-capture aria-label={`${KEYS[action]}: ${keyName(code)}`} onClick={() => setWait(true)} className={cx('kbd min-w-20 transition-colors', wait && '!border-accent !text-accent')}>{wait ? 'Press a key' : keyName(code)}</button></div>;
}
