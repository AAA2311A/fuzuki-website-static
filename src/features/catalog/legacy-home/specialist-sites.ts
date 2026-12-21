export const specialistDomains = {
  crossref: 'https://fuzuki.zone/',
  export: 'https://fuzuki.shop/',
  drawings: 'https://fuzuki.space/',
} as const;

export function specialistLinks(production: boolean) {
  return (Object.keys(specialistDomains) as Array<keyof typeof specialistDomains>).map(id => ({
    id,
    href: production ? specialistDomains[id] : `/${id}/`,
  }));
}

export const specialistSites = specialistLinks(import.meta.env?.PUBLIC_PREVIEW === '0');
