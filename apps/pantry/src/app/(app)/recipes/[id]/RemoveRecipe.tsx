'use client';

import { useRouter } from 'next/navigation';
import { useTranslate } from '@/i18n/client';
import ConfirmButton from '../../_components/ConfirmButton';
import { removeRecipeAction } from '../actions';

export default function RemoveRecipe({ id, name }: { id: string; name: string }) {
  const t = useTranslate();
  const router = useRouter();
  return (
    <ConfirmButton
      label={t('Eliminar receta')}
      question={t('¿Eliminar {name}? También sale del menú.', { name })}
      action={async () => {
        const result = await removeRecipeAction(id);
        if (!result.error) router.replace('/recipes');
        return result;
      }}
    />
  );
}
