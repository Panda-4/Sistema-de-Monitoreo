export const OPINION_ESTADOS = [
  'En Opinión Técnica de Subdirección de Fianzas y Seguros',
  'En proceso de elaboración',
  'En Firma de Dirección General',
  'En autorización de la OM'
] as const;

export type OpinionEstado = typeof OPINION_ESTADOS[number];

export const DICTAMEN_TECNICO_ESTADOS = [
  'En proceso de elaboración',
  'En Firma de Dirección General',
  'En autorización de la OM'
] as const;

export type DictamenTecnicoEstado = typeof DICTAMEN_TECNICO_ESTADOS[number];

export const DICTAMEN_STATUS = [
  'En proceso de elaboración',
  'En Firma de Dirección General'
] as const;

export type DictamenStatus = typeof DICTAMEN_STATUS[number];
