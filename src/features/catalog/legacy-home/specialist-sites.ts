export const specialistDomains = {
  crossref: 'https://fuzuki.zone/',
  export: 'https://fuzuki.shop/',
  drawings: 'https://fuzuki.space/',
} as const;

// 三站备案、HTTPS 和询盘路由核验通过后再启用。预览始终留在本站。
export const specialistDomainsEnabled = false;

export function specialistLinks(production: boolean, enabled: boolean = specialistDomainsEnabled) {
  return (Object.keys(specialistDomains) as Array<keyof typeof specialistDomains>).map(id => ({
    id,
    href: production && enabled ? specialistDomains[id] : `/${id}/`,
  }));
}

export const specialistSites = specialistLinks(import.meta.env?.PUBLIC_PREVIEW === '0');
