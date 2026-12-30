import type { Registrar, RegistrarId } from '@/src/types';

export const REGISTRARS: Record<RegistrarId, Registrar> = {
  mufg_intime: {
    id: 'mufg_intime',
    name: 'MUFG Intime (Link Intime)',
    shortName: 'MUFG Intime',
    allotmentUrl: 'https://in.mpms.mufg.com/Initial_Offer/public-issues.html',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Formerly Link Intime India. Handles the largest share of Indian Mainboard IPOs.',
    accentColor: '#1D4ED8',
  },
  kfintech: {
    id: 'kfintech',
    name: 'KFintech (KFin Technologies)',
    shortName: 'KFintech',
    allotmentUrl: 'https://ipostatus.kfintech.com/',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Major registrar for Mainboard and tech IPOs with PAN, App No, and Demat lookup.',
    accentColor: '#0F766E',
  },
  bigshare: {
    id: 'bigshare',
    name: 'Bigshare Services',
    shortName: 'Bigshare',
    allotmentUrl: 'https://www.bigshareonline.com/ipo_allotment.html',
    alternateUrl: 'https://ipo2.bigshareonline.com/',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Popular registrar for SME and Mainboard issues. Offers mirror servers on allotment day.',
    accentColor: '#7C3AED',
  },
  skyline: {
    id: 'skyline',
    name: 'Skyline Financial Services',
    shortName: 'Skyline',
    allotmentUrl: 'https://www.skylinerta.com/ipo.php',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Frequently handles SME and mid-cap public issues across NSE Emerge and BSE SME.',
    accentColor: '#B45309',
  },
  cameo: {
    id: 'cameo',
    name: 'Cameo Corporate Services',
    shortName: 'Cameo',
    allotmentUrl: 'https://ipostatus1.cameoindia.com/',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Chennai-based registrar handling Mainboard and SME equity issues.',
    accentColor: '#0369A1',
  },
  maashitla: {
    id: 'maashitla',
    name: 'Maashitla Securities',
    shortName: 'Maashitla',
    allotmentUrl: 'https://maashitla.com/allotment-status/public-issues',
    supportedMethods: ['PAN', 'Application No', 'DP / Client ID'],
    description: 'Active registrar for SME public offerings with PAN-based instant status lookup.',
    accentColor: '#4338CA',
  },
  purva: {
    id: 'purva',
    name: 'Purva Sharegistry',
    shortName: 'Purva',
    allotmentUrl: 'https://www.purvashare.com/investor-service/ipo-query',
    supportedMethods: ['PAN', 'Application No'],
    description: 'Registrar serving SME and Mainboard issues with direct online allotment queries.',
    accentColor: '#BE123C',
  },
  integrated: {
    id: 'integrated', name: 'Integrated Registry', shortName: 'Integrated Registry',
    allotmentUrl: 'https://www.integratedregistry.in/IRMS_V2/IPO.aspx',
    supportedMethods: ['PAN'],
    description: 'IPO allotment search', accentColor: '#0369A1',
  },
  mas: {
    id: 'mas', name: 'MAS Services', shortName: 'MAS Services',
    allotmentUrl: 'https://www.masserv.com/opt.asp',
    supportedMethods: ['PAN'],
    description: 'IPO allotment search', accentColor: '#0369A1',
  },
  mudra: {
    id: 'mudra', name: 'Mudra RTA', shortName: 'Mudra RTA',
    allotmentUrl: 'https://mudrarta.com/ipo.php',
    supportedMethods: ['PAN'],
    description: 'IPO allotment search', accentColor: '#0369A1',
  },
  bse: {
    id: 'bse',
    name: 'BSE India (Exchange Portal)',
    shortName: 'BSE India',
    allotmentUrl: 'https://www.bseindia.com/investors/appli_check.aspx',
    supportedMethods: ['PAN', 'Application No'],
    description: 'Official exchange backup portal. Useful whenever registrar websites face heavy load.',
    accentColor: '#0F172A',
    isExchange: true,
  },
};

export const REGISTRAR_LIST: Registrar[] = Object.values(REGISTRARS);
export const ISSUER_REGISTRARS: Registrar[] = REGISTRAR_LIST.filter((r) => !r.isExchange);

export function getRegistrar(id: RegistrarId): Registrar {
  return REGISTRARS[id] ?? REGISTRARS.bse;
}
