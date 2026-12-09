export type RolUsuario = 'bibliotecario' | 'auxiliar' | 'cliente';

export const getRolePrefix = (rol?: string): string => {
  const rolNormalizado = (rol || localStorage.getItem('rol') || '').toLowerCase();
  if (rolNormalizado === 'bibliotecario') return '/bibliotecario';
  if (rolNormalizado === 'auxiliar') return '/auxiliar';
  return '';
};
