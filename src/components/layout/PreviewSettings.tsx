import { Sun, Moon, Monitor, Compass, ArrowRight, LogIn, Home } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import type { ThemePreference } from '../../types/auth';
import { getGuestQuotaRemaining, GUEST_LIMITS } from '../../utils/guestMode';

interface Props {
  preference: ThemePreference;
  onChange: (theme: ThemePreference) => void;
  onClose: () => void;
  onSignIn: () => void;
  onExit: () => void;
  onTour: () => void;
}
export function PreviewSettings({ preference, onChange, onClose, onSignIn, onExit, onTour }: Props) {
  const remaining = getGuestQuotaRemaining();
  return <Dialog title="Guest settings" description="You’re exploring Alex’s sample workspace. Guest activity isn’t saved to an account." maxWidth="md" isOpen onClose={onClose}>
    <h3 className="text-sm mb-3">Appearance</h3>
    <div className="grid grid-cols-3 gap-2">
      {([{id:'light', label:'Light', Icon: Sun}, {id:'dark', label:'Dark', Icon:Moon}, {id:'system', label:'System', Icon:Monitor}] as const).map(({id, label, Icon}) => (
        <button type="button" key={id} aria-pressed={preference === id} onClick={() => onChange(id)} className="rounded-xl border border-line aria-pressed:border-brand aria-pressed:bg-tint aria-pressed:text-brand-text flex flex-col items-center gap-2 py-4 font-semibold text-sm"><Icon size={20}/>{label}</button>
      ))}
    </div>
    <h3 className="text-sm mt-6 mb-2">Remaining in this preview</h3>
    <div className="bg-subtle p-3.5 rounded-xl text-sm space-y-2 text-ink-soft tabular-nums">
      <p className="flex justify-between">Practice questions <strong>{remaining.practiceRemaining} / {GUEST_LIMITS.practiceQuestions}</strong></p>
      <p className="flex justify-between">Tutor questions <strong>{remaining.doubtsRemaining} / {GUEST_LIMITS.doubts}</strong></p>
      <p className="flex justify-between">Studio creations <strong>{remaining.creationsRemaining} / {GUEST_LIMITS.creations}</strong></p>
    </div>
    <div className="my-3">
      <button className="menu-item" onClick={onTour}><Compass size={17}/>Take a tour</button>
      <button className="menu-item" onClick={onExit}><Home size={17}/>About LearnCo · Exit guest mode</button>
    </div>
    <Button className="w-full" onClick={onSignIn} leftIcon={<LogIn size={16}/>} rightIcon={<ArrowRight size={16}/>}>Sign in or create account</Button>
  </Dialog>;
}
