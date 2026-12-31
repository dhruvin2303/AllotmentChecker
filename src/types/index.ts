export type RegistrarId =
  | 'mufg_intime'
  | 'kfintech'
  | 'bigshare'
  | 'skyline'
  | 'cameo'
  | 'maashitla'
  | 'purva'
  | 'integrated' | 'mas' | 'mudra'
  | 'bse';

export type CheckMethod = 'PAN' | 'Application No' | 'DP / Client ID';

export interface Registrar {
  id: RegistrarId;
  name: string;
  shortName: string;
  allotmentUrl: string;
  alternateUrl?: string;
  supportedMethods: CheckMethod[];
  description: string;
  accentColor: string;
  isExchange?: boolean;
}

export type IpoCategory = 'Mainboard' | 'SME';

export type IpoStatus = 'declared' | 'awaiting' | 'upcoming';

export interface IpoItem {
  id: string;
  companyName: string;
  symbol?: string;
  logoUrl?: string;
  category: IpoCategory;
  registrarId: RegistrarId;
  status: IpoStatus;
  priceBand: string;
  lotSize: number | null;
  issueSize: string;
  openDate: string; // YYYY-MM-DD
  closeDate: string; // YYYY-MM-DD
  allotmentDate: string; // YYYY-MM-DD
  listingDate: string; // YYYY-MM-DD
  subscriptionTotal?: string;
  customRegistrarUrl?: string;
  documentUrl?: string;
  notes?: string;
  isCustom?: boolean;
  archived?: boolean;
  listed?: boolean;
  closed?: boolean;
  bidEnd?: number;
  minimumQuantity?: number;
  createdAt: string;
}

export type DematType = 'CDSL' | 'NSDL' | 'Not Set';

export interface ApplicantProfile {
  id: string;
  label: string; // e.g., "Self", "Mom", "HUF"
  fullName?: string;
  pan: string; // 10-char uppercase PAN
  dematType: DematType;
  dpClientId?: string;
  applicationNumber?: string;
  brokerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type AllotmentResultStatus =
  | 'pending'
  | 'allotted'
  | 'not_allotted'
  | 'not_applied'
  | 'rejected';

export interface AllotmentResult {
  ipoId: string;
  profileId: string;
  status: AllotmentResultStatus;
  sharesAllotted?: number;
  amountBlocked?: number;
  applicationNumber?: string;
  note?: string;
  checkedAt: string;
}

export interface NotificationPreference {
  enabled: boolean;
  reminderIds: Record<string, string>; // ipoId -> scheduled notification identifier
}

export interface PersistedAppData {
  version: number;
  calendar?: { ipos: IpoItem[]; fetchedAt: string };
  profiles: ApplicantProfile[];
  customIpos: IpoItem[];
  statusOverrides: Record<string, IpoStatus>;
  watchedIpoIds: string[];
  results: Record<string, AllotmentResult>; // key: `${ipoId}::${profileId}`
  activeProfileId: string | null;
  notifications: NotificationPreference;
  watchOnly: boolean;
  displayName?: string;
  phoneNumber?: string;
  email?: string;
  isLoggedIn?: boolean;
}
