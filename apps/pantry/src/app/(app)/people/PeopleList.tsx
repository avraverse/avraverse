'use client';

import { AREAS, type FamilyPerson, type Role } from '@avraverse/family';
import type { MessageKey } from '@/i18n';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import ConfirmButton from '../_components/ConfirmButton';
import { CARD } from '../_components/form-styles';
import { changeAreasAction, removePersonAction } from './actions';
import { AREA_LABELS } from './areas';

const ROLE_LABELS: Record<Role, MessageKey> = {
  owner: 'Administra el hogar',
  member: 'Adulto del hogar',
  helper: 'Ayudante',
};

interface Props {
  people: FamilyPerson[];
  /** The person who is looking. */
  userId: string;
  isOwner: boolean;
}

export default function PeopleList({ people, userId, isOwner }: Props) {
  const t = useTranslate();
  return (
    <ul className={`${CARD} divide-y divide-gray-100`}>
      {people.map((person) => (
        <li key={person.userId} className="p-4">
          <p className="break-words font-bold">
            {person.email}
            {person.userId === userId && (
              <span className="font-normal text-gray-500"> {t('(vos)')}</span>
            )}
          </p>
          <p className="text-sm text-gray-500">{t(ROLE_LABELS[person.role])}</p>
          {person.role === 'helper' && <HelperAreas person={person} canChange={isOwner} />}
          {isOwner && person.role !== 'owner' && (
            <div className="mt-1 -ml-3">
              <ConfirmButton
                label={t('Quitar')}
                question={t('¿Quitar a {name} de tu hogar?', { name: person.email })}
                action={() => removePersonAction(person.userId)}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** What a helper takes care of. The last area stays on: to take it away, remove the person. */
function HelperAreas({ person, canChange }: { person: FamilyPerson; canChange: boolean }) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  return (
    <fieldset className="mt-1">
      <legend className="sr-only">{t('Áreas de {name}', { name: person.email })}</legend>
      <div className="flex gap-4">
        {AREAS.map((area) => {
          const has = person.areas.includes(area);
          return (
            <label key={area} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--color-brand)]"
                checked={has}
                disabled={!canChange || pending || (has && person.areas.length === 1)}
                onChange={() =>
                  run(() =>
                    changeAreasAction(
                      person.userId,
                      has ? person.areas.filter((each) => each !== area) : [...person.areas, area],
                    ),
                  )
                }
              />
              {t(AREA_LABELS[area])}
            </label>
          );
        })}
      </div>
      <ActionError text={error} />
    </fieldset>
  );
}
