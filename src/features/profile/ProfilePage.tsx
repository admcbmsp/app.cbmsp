import { FormEvent, useEffect, useState } from 'react';
import { Badge, Button, CardBox, Heading, InputField } from '../../library';
import type { ApiAppUserDto as AppUser } from '../../services/api/dto';
import { getRoleLabel } from '../../utils/inventory';
import { ProfileUnitSelect } from './ProfileUnitSelect';
import { isAppProfileReady } from './profile.utils';
import type { ProfileFormValues, ProfilePageProps } from './profile.types';

function getNameParts(name: string): Pick<ProfileFormValues, 'firstName' | 'lastName'> {
  const [firstName = '', ...lastNameParts] = name.trim().split(/\s+/);
  return { firstName, lastName: lastNameParts.join(' ') };
}

function getProfileValues(user: AppUser): ProfileFormValues {
  return {
    ...getNameParts(user.name),
    patente: user.patente ?? '',
    unidade: user.unidade ?? '',
    telefoneContato: user.telefoneContato ?? '',
  };
}

export function ProfilePage({ user, saving, onSave, onApiError }: ProfilePageProps) {
  const [profile, setProfile] = useState(() => getProfileValues(user));
  const [nameError, setNameError] = useState('');
  const [unitError, setUnitError] = useState('');
  const [unitSelectionPending, setUnitSelectionPending] = useState(false);
  const [requiredFieldsError, setRequiredFieldsError] = useState('');

  useEffect(() => {
    setProfile(getProfileValues(user));
  }, [user]);

  const updateField = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => {
    setProfile((current) => ({ ...current, [key]: value }));
    setRequiredFieldsError('');
    if (key === 'firstName' || key === 'lastName') setNameError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (unitSelectionPending) {
      setUnitError('Selecione uma unidade sugerida antes de salvar.');
      return;
    }
    if (!profile.firstName.trim() || !profile.lastName.trim()) {
      setNameError('Informe nome e sobrenome.');
      return;
    }
    if (!profile.patente.trim() || !profile.unidade.trim() || !profile.telefoneContato.trim()) {
      setRequiredFieldsError('Preencha patente, unidade e telefone de contato.');
      return;
    }

    setNameError('');
    setRequiredFieldsError('');
    try {
      await onSave({
        ...profile,
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        patente: profile.patente.trim(),
        unidade: profile.unidade.trim(),
        telefoneContato: profile.telefoneContato.trim(),
      });
    } catch (error) {
      onApiError(error);
    }
  };

  return (
    <section aria-labelledby="profile-page-title" className="mx-auto max-w-4xl">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Conta pessoal</p>
          <Heading id="profile-page-title" level={1} className="mt-2 text-3xl sm:text-4xl">Meu perfil</Heading>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
            Mantenha seus dados de identificação e contato atualizados.
          </p>
        </div>
        <Badge variant="info" size="md">{getRoleLabel(user.role)}</Badge>
      </header>

      {!isAppProfileReady(user) && (
        <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Complete nome e sobrenome, patente, unidade e telefone de contato para continuar. Depois de preenchidos, esses campos não podem ser removidos.
        </p>
      )}

      <form onSubmit={(event) => { void handleSubmit(event); }}>
        <CardBox>
          <div className="mb-6 border-b border-slate-100 pb-5">
            <h2 className="text-base font-semibold text-slate-950">Dados do usuário</h2>
            <p className="mt-1 text-sm text-slate-500">E-mail e perfil de acesso são administrados separadamente.</p>
            <p className="mt-4 break-all text-sm font-medium text-slate-700">{user.email}</p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <InputField
              label="Patente"
              value={profile.patente}
              onChange={(event) => updateField('patente', event.target.value)}
              disabled={saving}
              required
              autoComplete="honorific-prefix"
              placeholder="Ex.: Cap."
            />
            <ProfileUnitSelect
              key={user.id}
              value={profile.unidade}
              disabled={saving}
              error={unitError}
              onChange={(unidade) => updateField('unidade', unidade)}
              onSelectionPendingChange={(pending) => {
                setUnitSelectionPending(pending);
                if (!pending) setUnitError('');
              }}
              onApiError={onApiError}
            />
            <InputField
              label="Nome"
              value={profile.firstName}
              onChange={(event) => updateField('firstName', event.target.value)}
              disabled={saving}
              autoComplete="given-name"
              error={nameError && !profile.firstName.trim() ? nameError : undefined}
              required
            />
            <InputField
              label="Sobrenome"
              value={profile.lastName}
              onChange={(event) => updateField('lastName', event.target.value)}
              disabled={saving}
              autoComplete="family-name"
              error={nameError && !profile.lastName.trim() ? nameError : undefined}
              required
            />
            <InputField
              label="Telefone de contato"
              type="tel"
              value={profile.telefoneContato}
              onChange={(event) => updateField('telefoneContato', event.target.value)}
              disabled={saving}
              autoComplete="tel"
              required
              placeholder="(00) 00000-0000"
              fieldClassName="sm:col-span-2"
            />
          </div>

          {requiredFieldsError && (
            <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {requiredFieldsError}
            </p>
          )}
        </CardBox>

        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={saving}>Salvar perfil</Button>
        </div>
      </form>
    </section>
  );
}
