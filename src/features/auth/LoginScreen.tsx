import { useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { ACCESS_RESTRICTION_MESSAGE } from '../../services/api';
import { isSupabaseConfigured } from '../../services/supabase';
import { Button, InputField as Input } from '../../library';
import type { LoginScreenProps } from './auth.types';

export function LoginScreen({ onLogin, onSignUp, busy }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === 'login') await onLogin(email.trim(), password);
    else await onSignUp(name.trim(), email.trim(), password);
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#0b1224] text-white">
      <div className="mx-auto grid min-h-screen max-w-[1500px] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden px-12 py-12 lg:flex xl:px-20">
          <div className="absolute -left-28 top-20 h-80 w-80 rounded-full bg-[var(--color-focus)] blur-3xl" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary">
              <Icon name="flame" className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-[0.18em]">CBM SP</p>
              <p className="text-xs text-slate-400">Gestão patrimonial</p>
            </div>
          </div>

          <div className="relative max-w-xl pb-10">
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-primary">
              Acesso integrado
            </p>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">
              Patrimônio confiável, operação preparada.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
              Consulte bens, acompanhe movimentações e registre atualizações com acesso controlado
              pelo servidor.
            </p>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                ['API', 'dados persistidos'],
                ['3', 'perfis autorizados'],
                ['JWT', 'sessão protegida'],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-2xl font-semibold">{value}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="relative text-xs text-slate-500">
            Perfil e permissões são verificados pelo backend.
          </p>
        </section>

        <section className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-8 text-slate-900 sm:px-8 lg:rounded-l-[2.5rem] lg:px-16">
          <div className="w-full max-w-md">
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-white">
                <Icon name="flame" className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-[0.18em]">CBM SP</p>
                <p className="text-xs text-slate-500">Gestão patrimonial</p>
              </div>
            </div>

            <div className="mb-8">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary">
                {mode === 'login' ? 'Bem-vindo de volta' : 'Acesso institucional'}
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                {mode === 'login' ? 'Entrar no almoxarifado' : 'Criar acesso'}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {mode === 'login'
                  ? 'Entre com a conta autorizada no sistema.'
                  : ACCESS_RESTRICTION_MESSAGE}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-5">
              {mode === 'signup' && (
                <Input
                  id="signup-name"
                  label="Nome completo"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Seu nome"
                />
              )}
              <Input
                id="login-email"
                label="E-mail"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
              />
              <Input
                id="login-password"
                label="Senha"
                type="password"
                minLength={6}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Digite sua senha"
              />
              <Button
                type="submit"
                disabled={!isSupabaseConfigured || busy}
                className="w-full"
              >
                {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
                <Icon name="arrow-up-right" className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              {mode === 'login' ? 'Ainda não tem acesso?' : 'Já possui uma conta?'}{' '}
              <button
                type="button"
                onClick={() => setMode((value) => value === 'login' ? 'signup' : 'login')}
                className="font-semibold text-primary"
              >
                {mode === 'login' ? 'Solicitar cadastro' : 'Entrar'}
              </button>
            </p>
            <p className="mt-7 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-400">
              O papel do usuário é carregado de <code>/api/v1/me</code> após autenticação.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
