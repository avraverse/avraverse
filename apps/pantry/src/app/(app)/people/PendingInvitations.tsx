'use client';

import type { Invitation } from '@avraverse/family';
import { useLocale, useTranslate } from '@/i18n/client';
import { dateLocales } from '@/i18n';
import { invitationPath } from '@/lib/invitation-link';
import { useShare } from '@/lib/use-share';
import ConfirmButton from '../_components/ConfirmButton';
import { CARD, SECONDARY_BUTTON } from '../_components/form-styles';
import { cancelInvitationAction } from './actions';
import { AREA_LABELS } from './areas';

export default function PendingInvitations({ invitations }: { invitations: Invitation[] }) {
  const t = useTranslate();
  if (invitations.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 text-lg font-bold">{t('Invitaciones pendientes')}</h2>
      <p className="mb-3 text-sm text-gray-500">
        {t('La app no manda correos: compartí vos el enlace con cada persona.')}
      </p>
      <ul className={`${CARD} divide-y divide-gray-100`}>
        {invitations.map((invitation) => (
          <PendingInvitation key={invitation.id} invitation={invitation} />
        ))}
      </ul>
    </section>
  );
}

function PendingInvitation({ invitation: { id, details, expiresAt } }: { invitation: Invitation }) {
  const t = useTranslate();
  const locale = useLocale();
  const { share, copied } = useShare();
  const who =
    details.role === 'helper'
      ? `${t('Ayudante')}: ${details.areas.map((area) => t(AREA_LABELS[area])).join(', ')}`
      : t('Adulto del hogar');

  return (
    <li className="p-4">
      <p className="break-words font-bold">{details.email}</p>
      <p className="text-sm text-gray-500">
        {who} ·{' '}
        {t('Vence {date}', {
          date: new Date(expiresAt).toLocaleDateString(dateLocales[locale], {
            day: '2-digit',
            month: '2-digit',
          }),
        })}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={SECONDARY_BUTTON}
          onClick={() =>
            share(t('Invitación a Family Pantry'), `${window.location.origin}${invitationPath(id)}`)
          }
        >
          {copied ? t('¡Copiado!') : t('Compartir enlace')}
        </button>
        <ConfirmButton
          label={t('Cancelar invitación')}
          question={t('¿Cancelar la invitación de {name}? El enlace deja de servir.', {
            name: details.email,
          })}
          action={() => cancelInvitationAction(id)}
        />
      </div>
    </li>
  );
}
