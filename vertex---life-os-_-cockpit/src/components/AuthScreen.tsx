import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  TrendingUp,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  AuthSession,
  enterLocalMode,
  initiateGoogleSignIn,
  requestPasswordRecovery,
  resetLocalAccountPassword,
  signInWithEmail,
  signUpWithEmail,
} from '../services/authService';

interface AuthScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  initialInfoMessage?: string | null;
  onDismissInitialInfo?: () => void;
}

type AuthTabMode = 'signin' | 'signup';
type RecoveryStage = 'none' | 'request' | 'reset_local';

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.41-.19-2.04H12z"
    />
    <path
      fill="#34A853"
      d="M5.27 14.29l-.74.57-2.64 2.05C3.54 20.19 7.45 22.5 12 22.5c2.97 0 5.46-.98 7.28-2.66l-3.3-2.56c-.98.66-2.23 1.06-3.98 1.06-3.06 0-5.65-2.06-6.58-4.84l-.15.79z"
    />
    <path
      fill="#4A90E2"
      d="M1.89 7.09C1.16 8.54.75 10.22.75 12s.41 3.46 1.14 4.91l3.38-2.62A6.77 6.77 0 0 1 4.92 12c0-.8.14-1.57.35-2.29L1.89 7.09z"
    />
    <path
      fill="#FBBC05"
      d="M12 5.66c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.36 14.97 1.5 12 1.5 7.45 1.5 3.54 3.81 1.89 7.09l3.38 2.62C6.35 7.72 8.94 5.66 12 5.66z"
    />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  initialInfoMessage = null,
  onDismissInitialInfo,
}) => {
  const { showToast } = usePlanner();

  const [tabMode, setTabMode] = useState<AuthTabMode>('signin');
  const [recoveryStage, setRecoveryStage] = useState<RecoveryStage>('none');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(initialInfoMessage);
  const [showLocalQuickAction, setShowLocalQuickAction] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  useEffect(() => {
    if (initialInfoMessage) {
      setInfoMessage(initialInfoMessage);
    }
  }, [initialInfoMessage]);

  const clearFeedback = () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setShowLocalQuickAction(false);
    onDismissInitialInfo?.();
  };

  const handleSwitchTab = (next: AuthTabMode) => {
    setTabMode(next);
    setRecoveryStage('none');
    clearFeedback();
  };

  const handleEnterLocalMode = () => {
    const session = enterLocalMode();
    showToast('Modo Local-First ativado. Bem-vindo ao Vertex!', 'success');
    onAuthenticated(session);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    clearFeedback();
    setLoading(true);

    try {
      // Brief frame settle for crisp visual feedback
      await new Promise((resolve) => window.setTimeout(resolve, 180));

      if (recoveryStage === 'request') {
        const res = await requestPasswordRecovery(email);
        if (!res.ok) {
          setErrorMessage(res.error || 'Não foi possível iniciar a recuperação.');
          return;
        }
        setInfoMessage(res.info || 'Verifique seu e-mail para redefinir a senha.');
        if (res.info?.includes('Defina uma nova senha')) {
          setRecoveryStage('reset_local');
        }
        return;
      }

      if (recoveryStage === 'reset_local') {
        const res = await resetLocalAccountPassword(email, newPassword);
        if (!res.ok || !res.session) {
          setErrorMessage(res.error || 'Não foi possível redefinir a senha.');
          return;
        }
        showToast('Senha local atualizada com sucesso!', 'success');
        onAuthenticated(res.session);
        return;
      }

      const result =
        tabMode === 'signin'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password);

      if (!result.ok) {
        if (result.info) {
          setInfoMessage(result.info);
        } else {
          setErrorMessage(result.error || 'Credenciais inválidas. Tente novamente.');
        }
        return;
      }

      if (result.session) {
        showToast(
          tabMode === 'signin'
            ? 'Bem-vindo de volta ao Vertex!'
            : 'Conta criada! Seu cockpit Vertex está pronto.',
          'success'
        );
        onAuthenticated(result.session);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleContinue = async () => {
    if (loading) return;
    clearFeedback();
    setLoading(true);
    try {
      const res = await initiateGoogleSignIn();
      if (!res.ok) {
        if (res.error) {
          setErrorMessage(res.error);
        } else {
          setInfoMessage(
            res.info ||
              'Login com Google requer sincronização em nuvem configurada. Use o Modo Local abaixo.'
          );
          setShowLocalQuickAction(Boolean(res.requiresCloudConfig));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const headingTitle =
    recoveryStage !== 'none'
      ? 'Recuperar acesso'
      : tabMode === 'signin'
        ? 'Entrar no Vertex'
        : 'Criar conta no Vertex';

  const headingSubtitle =
    recoveryStage === 'request'
      ? 'Informe seu e-mail para recuperar ou redefinir sua senha.'
      : recoveryStage === 'reset_local'
        ? 'Defina uma nova senha para proteger seu acesso neste dispositivo.'
        : 'Acesse seu cockpit pessoal e sincronizado.';

  return (
    <div className="min-h-[100dvh] lg:h-screen lg:overflow-hidden grid grid-cols-1 lg:grid-cols-2 bg-[#0A0A0E] text-white antialiased selection:bg-[#8057E3]/30 selection:text-white">
      {/* =====================================================================
          DESKTOP LEFT PANEL (50%) — ATMOSPHERE & BRAND MONOLITH
         ===================================================================== */}
      <aside
        aria-label="Identidade visual do Vertex"
        className="hidden lg:flex relative flex-col justify-between bg-[#050508] border-r border-white/[0.06] px-10 xl:px-14 py-9 overflow-hidden select-none"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* Subtle edge vignette preserving the geometric dot matrix */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_44%,transparent_38%,rgba(5,5,8,0.72)_100%)]"
        />

        {/* Diffused Electric Purple (#8057E3) Halo centered behind the Monolithic Prism */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 h-[480px] w-[480px] xl:h-[540px] xl:w-[540px] rounded-full blur-3xl opacity-[0.22]"
          style={{
            background:
              'radial-gradient(circle, #8057E3 0%, rgba(128, 87, 227, 0.45) 42%, rgba(128, 87, 227, 0) 72%)',
          }}
        />

        {/* Top optical balance spacer */}
        <div className="relative z-10 h-4" aria-hidden="true" />

        {/* Center Monolithic Prism + Brand Typography + Tagline */}
        <div className="relative z-10 flex flex-col items-center justify-center text-center my-auto px-4">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-full bg-[#8057E3]/25 blur-3xl"
            />
            <img
              src="/icon-512x512.png"
              alt="Vertex — Prisma Monolítico"
              draggable={false}
              className="relative w-44 h-44 xl:w-52 xl:h-52 rounded-[40px] object-cover ring-1 ring-white/10 shadow-[0_28px_72px_-14px_rgba(0,0,0,0.92),0_0_70px_-8px_rgba(128,87,227,0.4)]"
            />
          </div>

          <h2 className="text-4xl xl:text-5xl font-bold tracking-[0.28em] pl-[0.28em] text-white mt-6 leading-none">
            VERTEX
          </h2>
          <p className="text-sm font-medium tracking-[0.35em] pl-[0.35em] text-zinc-400 mt-1.5 uppercase">
            LIFE OS
          </p>
          <p className="text-sm text-zinc-400 mt-5 text-center max-w-sm leading-relaxed">
            O ponto onde tempo, foco e execução convergem.
          </p>
        </div>

        {/* Bottom Glassmorphism Card (3 Icon Pills + Luminous Lime Green Local-First Seal) */}
        <div className="relative z-10 w-fit max-w-full mx-auto bg-white/[0.025] border border-white/10 rounded-xl px-5 py-3.5 backdrop-blur-md shadow-[0_12px_36px_-12px_rgba(0,0,0,0.8)]">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-[10px] tracking-wider font-medium text-zinc-300 whitespace-nowrap">
              <Shield className="h-3 w-3 text-[#9B7AF0] shrink-0" aria-hidden="true" />
              <span>TOP 3 INADIÁVEIS</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-[10px] tracking-wider font-medium text-zinc-300 whitespace-nowrap">
              <Clock className="h-3 w-3 text-[#9B7AF0] shrink-0" aria-hidden="true" />
              <span>TIMELINE 24H</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-[10px] tracking-wider font-medium text-zinc-300 whitespace-nowrap">
              <TrendingUp className="h-3 w-3 text-[#9B7AF0] shrink-0" aria-hidden="true" />
              <span>RITMO ANUAL</span>
            </span>
          </div>

          <div className="text-xs text-zinc-400 mt-2.5 flex items-center justify-center gap-2">
            <span
              className="w-2 h-2 rounded-full bg-[#8FD84A] shadow-[0_0_8px_rgba(143,216,74,0.85)] shrink-0"
              aria-hidden="true"
            />
            <span>Local-First • Criptografado</span>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          RIGHT PANEL (50% DESKTOP / 100% MOBILE) — ACCESS AREA
         ===================================================================== */}
      <main
        className="relative flex flex-col justify-between min-h-[100dvh] lg:min-h-0 lg:h-full bg-[#0A0A0E] px-5 sm:px-8 overflow-y-auto"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="h-2" aria-hidden="true" />

        {/* Centered Auth Container (max-w-[380px]) */}
        <div className="w-full max-w-[380px] mx-auto my-auto py-7">
          {/* Brand Prism Header (Prominent centered on Mobile, compact on Desktop) */}
          <div className="flex flex-col items-center lg:items-start">
            <div className="relative mb-5 lg:hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-3xl bg-[#8057E3]/20 blur-xl"
              />
              <img
                src="/icon-192x192.png"
                alt="Vertex"
                draggable={false}
                className="relative h-14 w-14 rounded-2xl object-cover ring-1 ring-white/15 shadow-lg"
              />
            </div>

            <div className="hidden lg:block mb-4">
              <img
                src="/icon-192x192.png"
                alt="Vertex"
                draggable={false}
                className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/15 shadow-sm"
              />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-white text-center lg:text-left text-balance">
              {headingTitle}
            </h1>
            <p className="mt-1.5 text-[13px] text-zinc-400 leading-relaxed text-center lg:text-left">
              {headingSubtitle}
            </p>
          </div>

          {/* Segmented Control: Entrar | Criar conta */}
          {recoveryStage === 'none' ? (
            <div
              role="tablist"
              aria-label="Modo de acesso"
              className="mt-6 grid grid-cols-2 gap-1 bg-[#111116] p-1 rounded-lg border border-white/10"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tabMode === 'signin'}
                onClick={() => handleSwitchTab('signin')}
                className={`h-9 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3] ${
                  tabMode === 'signin'
                    ? 'bg-[#1D1D28] text-white shadow-xs ring-1 ring-white/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tabMode === 'signup'}
                onClick={() => handleSwitchTab('signup')}
                className={`h-9 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3] ${
                  tabMode === 'signup'
                    ? 'bg-[#1D1D28] text-white shadow-xs ring-1 ring-white/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Criar conta
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRecoveryStage('none');
                clearFeedback();
              }}
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar para Entrar</span>
            </button>
          )}

          {/* Error Feedback */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200 leading-relaxed animate-fade-in"
            >
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Informational Feedback */}
          {infoMessage && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-[#8057E3]/35 bg-[#8057E3]/10 px-3.5 py-3 text-xs text-zinc-200 leading-relaxed space-y-2.5 animate-fade-in"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-[#a98bf5] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{infoMessage}</span>
              </div>
              {showLocalQuickAction && (
                <button
                  type="button"
                  onClick={handleEnterLocalMode}
                  className="w-full h-9 rounded-md bg-[#8057E3]/25 hover:bg-[#8057E3]/35 border border-[#8057E3]/40 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Entrar agora em Modo Local</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {/* Email Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="vertex-auth-email"
                className="block text-xs font-medium text-zinc-300"
              >
                E-mail
              </label>
              <input
                id="vertex-auth-email"
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                required
                disabled={loading || recoveryStage === 'reset_local'}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="seu@email.com"
                className="w-full bg-[#111116] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#8057E3] focus:ring-1 focus:ring-[#8057E3] disabled:opacity-60 transition-colors"
              />
            </div>

            {/* Password Field (Sign-in / Sign-up) */}
            {recoveryStage === 'none' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="vertex-auth-password"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Senha
                  </label>
                  {tabMode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryStage('request');
                        clearFeedback();
                      }}
                      className="text-xs font-medium text-zinc-400 hover:text-[#a98bf5] transition-colors cursor-pointer focus:outline-none focus-visible:underline"
                    >
                      Esqueceu a senha?
                    </button>
                  )}
                </div>

                <div className="relative">
                  <input
                    id="vertex-auth-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={tabMode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    disabled={loading}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder={tabMode === 'signup' ? 'Mínimo de 6 caracteres' : '••••••••'}
                    className="w-full bg-[#111116] border border-white/10 rounded-lg pl-3 pr-24 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#8057E3] focus:ring-1 focus:ring-[#8057E3] disabled:opacity-60 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#8057E3]"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Ocultar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Mostrar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Local Password Reset Field */}
            {recoveryStage === 'reset_local' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="vertex-auth-new-password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nova senha
                </label>
                <div className="relative">
                  <input
                    id="vertex-auth-new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    disabled={loading}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full bg-[#111116] border border-white/10 rounded-lg pl-3 pr-24 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#8057E3] focus:ring-1 focus:ring-[#8057E3] disabled:opacity-60 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Ocultar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Mostrar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Primary CTA Button (#8057E3) */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#8057E3] hover:bg-[#8E66ED] active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_28px_-8px_rgba(128,87,227,0.6)] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0E]"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <span>
                    {recoveryStage === 'request'
                      ? 'Continuar recuperação'
                      : recoveryStage === 'reset_local'
                        ? 'Atualizar senha e entrar'
                        : tabMode === 'signin'
                          ? 'Acessar Workspace'
                          : 'Criar Workspace'}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Divider + Secondary Access Options */}
          {recoveryStage === 'none' && (
            <>
              <div className="my-5 flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-[11px] font-medium text-zinc-500 whitespace-nowrap">
                  ou continue com
                </span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              {/* Secondary Google Button */}
              <button
                type="button"
                onClick={handleGoogleContinue}
                className="w-full h-11 rounded-lg bg-[#111116] hover:bg-[#191922] border border-white/10 hover:border-white/20 text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3]"
              >
                <GoogleMark />
                <span>Continuar com Google</span>
              </button>
            </>
          )}
        </div>

        {/* Discreet Footer */}
        <footer className="text-center text-[11px] text-zinc-500 pt-2">
          <span>Vertex © 2026</span>
          <span className="mx-1.5 text-zinc-600" aria-hidden="true">
            •
          </span>
          <button
            type="button"
            onClick={() => setLegalOpen(true)}
            className="text-zinc-400 hover:text-white transition-colors underline-offset-2 hover:underline cursor-pointer"
          >
            Termos & Privacidade
          </button>
        </footer>
      </main>

      {/* Lightweight Terms & Privacy Modal */}
      {legalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vertex-legal-title"
          onClick={() => setLegalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl md:rounded-3xl border border-white/10 bg-[#111116] shadow-2xl animate-sheet-up"
          >
            <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
              <span className="h-1 w-10 rounded-full bg-white/20" />
            </div>

            <div className="flex items-start justify-between gap-3 px-5 pt-2.5 pb-3.5 md:pt-4 md:pb-3.5 border-b border-white/10 shrink-0">
              <div className="min-w-0">
                <h2 id="vertex-legal-title" className="text-base font-semibold tracking-tight text-white">
                  Termos & Privacidade — Vertex
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Arquitetura Local-First com controle total dos seus dados
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLegalOpen(false)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-3 text-xs text-zinc-300 leading-relaxed">
              <p>
                O <strong className="text-white">Vertex (Life OS)</strong> armazena suas tarefas,
                rotinas, metas, treinos e anotações prioritariamente no armazenamento local do seu
                dispositivo (<code className="text-zinc-200">localStorage</code>).
              </p>
              <p>
                Suas credenciais locais utilizam hash criptográfico com salt no navegador e você
                pode exportar ou restaurar todo o seu workspace a qualquer momento via backup{' '}
                <code className="text-zinc-200">.json</code>.
              </p>
              <p>
                A sincronização em nuvem via Supabase é estritamente opcional e gerenciada apenas
                com as credenciais configuradas por você em Configurações.
              </p>
            </div>

            <div className="shrink-0 flex justify-end px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-white/10">
              <button
                type="button"
                onClick={() => setLegalOpen(false)}
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[40px] rounded-xl bg-[#8057E3] hover:bg-[#8E66ED] px-5 py-2 text-xs sm:text-sm font-semibold text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
