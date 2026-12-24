import { canManagePeople } from '@avraverse/family';
import type { Metadata } from 'next';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import ConfirmButton from '../_components/ConfirmButton';
import { CARD } from '../_components/form-styles';
import { PageHeader } from '../_components/PageHeader';
import { leaveHomeAction } from './actions';
import { AREA_LABELS } from './areas';
import InviteForm from './InviteForm';
import PendingInvitations from './PendingInvitations';
import PeopleList from './PeopleList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Personas')} — Family Pantry` };
}

export default async function PeoplePage() {
  const t = await getTranslate();
  const { membership, familyGroupId, userId, ports } = await openFamilyPantry();
  const isOwner = canManagePeople(membership);
  const [people, invitations] = await Promise.all([
    ports.family.people(familyGroupId),
    isOwner ? ports.invitations.pending(familyGroupId, new Date()) : [],
  ]);

  return (
    <main className="pb-16">
      <PageHeader
        breadcrumbs={[{ label: 'Family Pantry', href: '/' }]}
        title={t('Personas')}
      />
      <div className="space-y-6">
        {membership.role === 'helper' ? (
          <p className={`${CARD} p-4`}>
            {t('Ayudás en {home}: {areas}.', {
              home: membership.familyGroupName,
              areas: membership.areas.map((area) => t(AREA_LABELS[area])).join(', '),
            })}
          </p>
        ) : (
          <PeopleList people={people} userId={userId} isOwner={isOwner} />
        )}
        {isOwner ? (
          <>
            <PendingInvitations invitations={invitations} />
            <InviteForm />
          </>
        ) : (
          <ConfirmButton
            label={t('Salir de este hogar')}
            question={t('¿Salir de {home}? Para volver vas a necesitar otra invitación.', {
              home: membership.familyGroupName,
            })}
            action={leaveHomeAction}
          />
        )}
      </div>
    </main>
  );
}
