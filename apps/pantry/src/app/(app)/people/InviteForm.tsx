'use client';

import { AREAS, type InvitationDetails } from '@avraverse/family';
import { type FormEvent, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, INPUT, LABEL, PRIMARY_BUTTON } from '../_components/form-styles';
import { inviteAction } from './actions';
import { AREA_LABELS } from './areas';

export default function InviteForm() {
  const t = useTranslate();
  const [role, setRole] = useState<InvitationDetails['role']>('member');
  const { run, pending, error } = useFamilyAction();

  // Not a form action, because React would empty the form after an error too.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    run(() => inviteAction(new FormData(form)), { onDone: () => form.reset() });
  };

  return (
    <form
      onSubmit={handleSubmit}
      onReset={() => setRole('member')}
      className={`${CARD} space-y-4 p-4`}
      noValidate
    >
      <h2 className="text-lg font-bold">{t('Invitar a alguien')}</h2>
      <div>
        <label htmlFor="invite-email" className={LABEL}>
          {t('Correo de su cuenta de Google')}
        </label>
        <input
          id="invite-email"
          name="email"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          className={INPUT}
        />
      </div>
      <fieldset className="space-y-1">
        <legend className={LABEL}>{t('¿Qué va a poder hacer?')}</legend>
        <RoleOption
          value="member"
          checked={role === 'member'}
          onChange={setRole}
          label={t('Adulto del hogar')}
          hint={t('Ve y cambia todo, también los precios y el presupuesto.')}
        />
        <RoleOption
          value="helper"
          checked={role === 'helper'}
          onChange={setRole}
          label={t('Ayudante')}
          hint={t('Alguien que cocina o limpia en casa. Ve solo los productos de sus áreas, sin precios.')}
        />
      </fieldset>
      {role === 'helper' && (
        <fieldset>
          <legend className={LABEL}>{t('Áreas')}</legend>
          <div className="flex gap-4">
            {AREAS.map((area) => (
              <label key={area} className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="areas"
                  value={area}
                  className="h-5 w-5 accent-[var(--color-brand)]"
                />
                {t(AREA_LABELS[area])}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? t('Creando invitación…') : t('Crear invitación')}
      </button>
      <ActionError text={error} />
    </form>
  );
}

interface RoleOptionProps {
  value: InvitationDetails['role'];
  checked: boolean;
  onChange: (role: InvitationDetails['role']) => void;
  label: string;
  hint: string;
}

function RoleOption({ value, checked, onChange, label, hint }: RoleOptionProps) {
  return (
    <label className="flex min-h-11 gap-3 py-1">
      <input
        type="radio"
        name="role"
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]"
      />
      <span className="text-sm">
        <span className="block font-medium">{label}</span>
        <span className="text-gray-500">{hint}</span>
      </span>
    </label>
  );
}
