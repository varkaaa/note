import { useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import { signIn, signUp } from '@/lib/auth';

interface Props {
  onAuthed: () => void;
}

export default function AuthScreen({ onAuthed }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err, data } = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (err) {
      const msg =
        err.message === 'Invalid login credentials'
          ? 'Неверный email или пароль'
          : err.message.includes('already registered')
            ? 'Пользователь с таким email уже зарегистрирован'
            : err.message.includes('Password')
              ? 'Пароль должен быть не менее 6 символов'
              : err.message;
      setError(msg);
      return;
    }
    if (mode === 'signup' && !data.session) { setError('Подтвердите адрес электронной почты, затем войдите.'); return; }
    onAuthed();
  };

  return (
    <div className="auth-page min-h-dvh flex items-center justify-center px-6" >
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="auth-mark w-14 h-14 rounded-2xl flex items-center justify-center " >
            <BookOpen className="w-7 h-7 text-white" strokeWidth={2.2} />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            note
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Личные записи, только для вас
          </p>
        </div>

        <form onSubmit={submit} className="rounded-2xl p-6 space-y-4" style={{background:'var(--surface)', border:'1px solid var(--line)', boxShadow:'var(--shadow-soft)'}}>
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#303030] px-3.5 py-2.5 text-[15px] text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/20 transition"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
              Пароль
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#303030] px-3.5 py-2.5 text-[15px] text-neutral-900 dark:text-neutral-100 outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/20 transition"
              placeholder="Минимум 6 символов"
            />
          </div>

          {error && (
            <p className="text-sm text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-950/40 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="auth-submit w-full flex items-center justify-center gap-2 rounded-xl active:scale-[0.98] text-white font-medium py-2.5 transition disabled:opacity-60" 
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signin' ? 'Войти' : 'Создать аккаунт'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
            }}
            className="w-full text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-400 transition"
          >
            {mode === 'signin' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </button>
        </form>
      </div>
    </div>
  );
}
