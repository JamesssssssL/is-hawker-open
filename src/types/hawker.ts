export interface HawkerClosure {
  label: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  remarks: string;
}

export interface HawkerCentre {
  id: number;
  name: string;
  address: string;
  datasetStatus: string;
  latitude: number;
  longitude: number;
  /** Present only when the request included `lat` and `lng`. */
  distanceKm?: number;
  isOpen: boolean;
  currentClosure: HawkerClosure | null;
  closures: HawkerClosure[];
}

/** Geo filter for "near me" requests. */
export interface NearbyOptions {
  lat: number;
  lng: number;
  radiusKm: number;
}

export interface PaginationMeta {
  page: number,
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}


export interface HawkerSearchResponse {
  query: string;
  count: number;
  pagination: PaginationMeta,
  data: HawkerCentre[];
}

export interface HawkerPage {
  total: number;
  data: HawkerCentre[];
}

/**
 * Only the fields this project reads from the dataset.
 * The raw API returns more columns, which we simply ignore.
 */
export interface HawkerRecord {
  _id: number;
  name: string;
  address_myenv: string;
  latitude_hc: string;
  longitude_hc: string;
  status: string;
  q1_cleaningstartdate: string;
  q1_cleaningenddate: string;
  remarks_q1: string;
  q2_cleaningstartdate: string;
  q2_cleaningenddate: string;
  remarks_q2: string;
  q3_cleaningstartdate: string;
  q3_cleaningenddate: string;
  remarks_q3: string;
  q4_cleaningstartdate: string;
  q4_cleaningenddate: string;
  remarks_q4: string;
  other_works_startdate: string;
  other_works_enddate: string;
  remarks_other_works: string;
}

export interface DatastoreSearchResponse {
  success: boolean;
  result: {
    total: number;
    records: HawkerRecord[];
  };
}
