'use server';

import { type Area, AREAS, helperAreas, inviteAdult, inviteHelper } from '@avraverse/family';
import { type ActionResult, runFamilyAction } from '@/lib/pantry/run-family-action';

// The database decides who may do each of these.

const text = (formData: FormData, field: string): string =>
  (formData.get(field) as string | null) ?? '';

const areasIn = (values: readonly unknown[]): Area[] =>
  AREAS.filter((area) => values.includes(area));

export async function inviteAction(formData: FormData): Promise<ActionResult> {
  return runFamilyAction(async ({ ports, familyGroupId }) => {
    const email = text(formData, 'email');
    const details =
      text(formData, 'role') === 'helper'
        ? inviteHelper(email, areasIn(formData.getAll('areas')))
        : inviteAdult(email);
    await ports.invitations.invite(familyGroupId, details);
  });
}

export async function cancelInvitationAction(invitationId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.invitations.cancel(invitationId));
}

export async function changeAreasAction(
  userId: string,
  areas: readonly Area[],
): Promise<ActionResult> {
  return runFamilyAction(async ({ ports, familyGroupId }) =>
    ports.family.changeAreas(familyGroupId, userId, helperAreas(areasIn(areas))),
  );
}

export async function removePersonAction(userId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    ports.family.removePerson(familyGroupId, userId),
  );
}

export async function leaveHomeAction(): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId, userId }) =>
    ports.family.removePerson(familyGroupId, userId),
  );
}
