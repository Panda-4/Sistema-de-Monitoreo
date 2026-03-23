export const REQUEST_TYPES = [
  'Opinión Técnica',
  'Dictamen Previo',
  'Dictamen Técnico'
] as const;

export type RequestType = typeof REQUEST_TYPES[number];
