import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { Icon } from '../components/Icon';
import { SetupCheckSheet } from '../components/SetupCheck';
import { isAndroidWebView } from '../lib/platform';
import { checkFirebaseSetup } from '../lib/setupCheck';

const ANIM_FLAG = 'dgh_login_anim_done';

/** Port of LoginScreen.kt: branding, controller artwork and Google sign-in. */
export default function Login() {
  const navigate = useNavigate();
  const status = useAuth((s) => s.status);
  const signIn = useAuth((s) => s.signIn);
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const clearError = useAuth((s) => s.clearError);

  const [setupOpen, setSetupOpen] = useState(false);
  const [stage, setStage] = useState<'login' | 'loading'>('login');
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const started = useRef(false);
  const setup = checkFirebaseSetup();

  // Show login animation on every fresh sign-in.
  const initialStatus = useRef(status);
  useEffect(() => {
    if (status !== 'signedIn') return;
    const reloadSkip = initialStatus.current === 'signedIn' && sessionStorage.getItem(ANIM_FLAG) === '1';
    if (reloadSkip) {
      navigate('/', { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    setStage('loading');

    const timers: number[] = [];
    const run = async () => {
      setProgress(35);
      await pause(1200);
      setStep(1);
      setProgress(70);
      await pause(500);
      setStep(2);
      setProgress(100);
      await pause(1600);
      setStep(3);
      sessionStorage.setItem(ANIM_FLAG, '1');
      navigate('/', { replace: true });
    };
    void run();
    return () => timers.forEach(window.clearTimeout);
  }, [status, navigate]);

  useEffect(() => {
    if (status === 'signedOut') sessionStorage.removeItem(ANIM_FLAG);
  }, [status]);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-void">
      <Glow />

      <div className="scroll-area safe-top safe-bottom relative z-10 mx-auto flex h-full w-full max-w-md flex-col items-center px-5 py-4">
        <div className="flex flex-col items-center pt-3">
          <Logo />
          <div className="mt-3 flex items-center gap-1 text-[24px] font-black leading-none">
            <span className="text-white">DEVIL</span>
            <span className="neon-text">GAME HUB</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-px w-7 bg-purple/60" />
            <span className="text-[9px] font-bold tracking-[0.24em] text-secondary">
              DYNAMIC GAME PLATFORM
            </span>
            <span className="h-px w-7 bg-purple/60" />
          </div>
        </div>

        <div className="my-6 flex flex-1 items-center justify-center">
          <ControllerArt />
        </div>

        <div className="flex w-full flex-col items-center pb-2">
          <p className="text-[20px] font-bold text-white">Sign in to Continue</p>
          <p className="mt-1 text-center text-[12px] text-secondary">
            Access your games, friends and more
          </p>

          {!setup.ready && (
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="mt-3 flex w-full items-start gap-2 rounded-xl border border-amber/40 bg-amber/10 p-2.5 text-left"
            >
              <Icon name="info" size={14} className="mt-0.5 shrink-0 text-amber" />
              <span className="min-w-0 flex-1 text-[10.5px] leading-relaxed text-amber">
                Sign-in is not set up yet: {setup.todo[0]?.title}
                <span className="ml-1 font-bold underline underline-offset-2">Open setup check</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void signIn()}
            disabled={busy}
            className="mt-5 flex h-[52px] w-full items-center justify-center gap-3 rounded-full border border-cyan/50 bg-white px-4 text-[14px] font-bold text-[#1f1f1f] disabled:opacity-70"
          >
            {busy ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#1f1f1f]/30 border-t-[#1f1f1f]" />
            ) : (
              <GoogleMark />
            )}
            Continue with Google
          </button>

          {error && (
            <div className="mt-3 w-full rounded-xl border border-red/40 bg-red/10 p-3 text-center text-[11.5px] leading-relaxed text-red">
              {error}
              <div className="mt-1.5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="font-bold underline underline-offset-2"
                >
                  Setup check
                </button>
                <button type="button" onClick={clearError} className="underline underline-offset-2">
                  dismiss
                </button>
              </div>
            </div>
          )}

          {isAndroidWebView() && (
            <p className="mt-3 text-center text-[10.5px] leading-relaxed text-muted">
              Sign-in opens in the secure browser. Return to the app after you choose an account.
            </p>
          )}

          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="mt-2 text-[10px] text-muted underline underline-offset-2"
          >
            Firebase setup check
          </button>
        </div>

        <div className="mt-3 flex w-full items-center justify-evenly border-t border-edge/60 pt-3">
          <Feature icon="gamepad" tint="text-cyan" label="Play Games" />
          <Divider />
          <Feature icon="people" tint="text-purple" label="Add Friends" />
          <Divider />
          <Feature icon="bell" tint="text-pink" label="Get Updates" />
        </div>
      </div>

      <SetupCheckSheet open={setupOpen} onClose={() => setSetupOpen(false)} />

      {stage === 'loading' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-void/95 px-8">
          <div className="relative mb-8 flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-0 animate-pulseGlow rounded-full bg-purple/25 blur-xl" />
            <span className="absolute inset-0 rounded-full border border-purple/60" />
            <Icon name="gamepad" size={40} className="relative text-cyan" />
          </div>
          <p className="text-[18px] font-black text-white">Setting up your Hub</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-secondary">
            {progress}% complete
          </p>
          <div className="mt-5 h-2 w-full max-w-xs overflow-hidden rounded-full bg-surfaceLight">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan via-purple to-pink transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-6 w-full max-w-xs space-y-3">
            <LoadingStep label="Verifying Account" done={step > 0} />
            <LoadingStep label="Syncing Profile" done={step > 1} />
            <LoadingStep label="Preparing Your Hub" done={step > 2} />
          </div>
        </div>
      )}
    </div>
  );
}

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function LoadingStep({ label, done }: { label: string; done: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-edge bg-surface px-3 py-2">
      <span className="text-[12px] font-semibold text-white">{label}</span>
      {done ? <Icon name="check-circle" size={16} className="text-green" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted" />}
    </div>
  );
}

function Feature({ icon, tint, label }: { icon: 'gamepad' | 'people' | 'bell'; tint: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <Icon name={icon} size={18} className={tint} />
      <span className="text-[10px] font-semibold text-secondary">{label}</span>
    </div>
  );
}

const Divider = () => <span className="h-7 w-px bg-edge" />;

function Glow() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-24 top-10 h-64 w-64 rounded-full bg-purple/20 blur-[90px]" />
      <div className="absolute -right-20 bottom-24 h-72 w-72 rounded-full bg-pink/20 blur-[100px]" />
      <div className="absolute left-1/3 top-1/2 h-48 w-48 rounded-full bg-cyan/10 blur-[80px]" />
    </div>
  );
}

function Logo() {
  return (
    <div className="relative flex h-24 w-24 items-center justify-center">
      <span className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-purple via-pink to-cyan opacity-40 blur-md" />
      <div className="relative flex h-[88px] w-[88px] items-center justify-center rounded-[26px] border border-cyan/50 bg-[#101021]">
        <Icon name="gamepad" size={46} className="text-cyan" />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-pink" />
      </div>
    </div>
  );
}

function ControllerArt() {
  return (
    <div className="relative animate-floaty">
      <span className="absolute inset-0 rounded-full bg-cyan/20 blur-3xl" />
      <svg width="230" height="150" viewBox="0 0 230 150" className="relative">
        <defs>
          <linearGradient id="padBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2B1B4D" />
            <stop offset="55%" stopColor="#171428" />
            <stop offset="100%" stopColor="#0C0C17" />
          </linearGradient>
          <linearGradient id="padEdge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00F0FF" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#FF007F" />
          </linearGradient>
        </defs>
        <ellipse cx="115" cy="126" rx="78" ry="10" fill="#A855F7" opacity="0.15" />
        <path
          d="M58 36h114a26 26 0 0 1 25 21l6 33a20 20 0 0 1-33 18l-14-13H74l-14 13a20 20 0 0 1-33-18l6-33a26 26 0 0 1 25-21Z"
          fill="url(#padBody)"
          stroke="url(#padEdge)"
          strokeWidth="2"
        />
        <circle cx="84" cy="74" r="17" fill="#1E1B33" stroke="#00F0FF" strokeWidth="1.5" />
        <path d="M84 66v16M76 74h16" stroke="#00F0FF" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="152" cy="66" r="5" fill="#FF007F" />
        <circle cx="166" cy="80" r="5" fill="#00FF66" />
        <circle cx="138" cy="80" r="5" fill="#38BDF8" />
        <circle cx="152" cy="94" r="5" fill="#FFB800" />
        <circle cx="115" cy="58" r="6" fill="#0B0B14" stroke="#A855F7" strokeWidth="1.5" />
        <rect x="70" y="45" width="22" height="6" rx="3" fill="#2E2E48" />
        <rect x="138" y="45" width="22" height="6" rx="3" fill="#2E2E48" />
      </svg>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.4 5.4 2.5 13.2l7.8 6.1C12.2 13.3 17.6 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v9.4h12.5c-.3 2.1-1.8 5.2-5.1 7.3l7.6 5.9c4.5-4.2 7.1-10.3 7.1-18.5Z" />
      <path fill="#FBBC05" d="M10.3 28.7A14.6 14.6 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.6 2.5 10.9l7.8-6.2Z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2 1.4-4.7 2.4-8.3 2.4-6.4 0-11.8-3.8-13.7-9.8l-7.8 6.2C6.4 42.6 14.6 48 24 48Z" />
    </svg>
  );
}
