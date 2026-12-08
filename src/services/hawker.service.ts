import {
  isWithinPeriod,
  parseDatasetDate,
  toIsoDate,
} from "../utils/date.js";

import type {
  HawkerCentre,
  HawkerClosure,
  HawkerRecord,
  HawkerPage,
  NearbyOptions,
} from "../types/hawker.js";

import {
  getRecords
} from "../utils/dataFetch.js"

import { distanceKm } from "../utils/geo.js";

// Every dataset field we read for closures is a string. Excluding "_id"
// keeps `record[slot.start]` typed as string instead of string | number.
type ClosureField = Exclude<keyof HawkerRecord, "_id">;

interface ClosureSlot {
  label: string;
  start: ClosureField;
  end: ClosureField;
  remarks: ClosureField;
}

// The dataset stores four quarterly cleaning periods plus "other works".
const CLOSURE_SLOTS: ClosureSlot[] = [
  {
    label: "Q1 cleaning",
    start: "q1_cleaningstartdate",
    end: "q1_cleaningenddate",
    remarks: "remarks_q1",
  },
  {
    label: "Q2 cleaning",
    start: "q2_cleaningstartdate",
    end: "q2_cleaningenddate",
    remarks: "remarks_q2",
  },
  {
    label: "Q3 cleaning",
    start: "q3_cleaningstartdate",
    end: "q3_cleaningenddate",
    remarks: "remarks_q3",
  },
  {
    label: "Q4 cleaning",
    start: "q4_cleaningstartdate",
    end: "q4_cleaningenddate",
    remarks: "remarks_q4",
  },
  {
    label: "Other works",
    start: "other_works_startdate",
    end: "other_works_enddate",
    remarks: "remarks_other_works",
  },
];



interface Match {
  record: HawkerRecord;
  distanceKm?: number;
}

export async function searchHawkerCentres(
  query = "",
  page = 1,
  limit = 5,
  nearby?: NearbyOptions,
): Promise<HawkerPage> {
  const records = await getRecords();
  const term = query.toLowerCase();

  const matches: Match[] = records
    .filter(
      (record) =>
        !term ||
        record.name.toLowerCase().includes(term) ||
        record.address_myenv.toLowerCase().includes(term),
    )
    .map((record) => ({
      record,
      distanceKm: nearby
        ? distanceKm(
            nearby.lat,
            nearby.lng,
            Number(record.latitude_hc),
            Number(record.longitude_hc),
          )
        : undefined,
    }))
    .filter(
      (match) =>
        nearby === undefined ||
        (match.distanceKm !== undefined && match.distanceKm <= nearby.radiusKm),
    );

  // Nearest first, so pagination walks outward from the user.
  if (nearby) {
    matches.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }

  const total = matches.length;
  const start = (page - 1) * limit;
  const pageMatches = matches.slice(start, start + limit);

  return {
    total,
    data: pageMatches.map(({ record, distanceKm }) =>
      toHawkerCentre(record, distanceKm),
    ),
  };
}

/** Convert one raw dataset row into the JSON shape our API returns. */
function toHawkerCentre(record: HawkerRecord, distance?: number): HawkerCentre {
  const closures = getClosurePeriods(record);
  const currentClosure = closures.find((closure) =>
    isWithinPeriod(new Date(), closure.start, closure.end),
  );

  return {
    id: record._id,
    name: record.name,
    address: record.address_myenv,
    datasetStatus: record.status,
    latitude: Number(record.latitude_hc),
    longitude: Number(record.longitude_hc),
    distanceKm: distance === undefined ? undefined : Math.round(distance * 100) / 100,
    isOpen: !currentClosure,
    currentClosure: currentClosure ?? null,
    closures,
  };
}

/** Pull every valid closure period out of a raw row. */
function getClosurePeriods(record: HawkerRecord): HawkerClosure[] {
  return CLOSURE_SLOTS.flatMap((slot) => {
    const start = parseDatasetDate(record[slot.start]);
    const end = parseDatasetDate(record[slot.end]);

    if (start === null || end === null) {
      return [];
    }

    return [
      {
        label: slot.label,
        start: toIsoDate(start),
        end: toIsoDate(end),
        remarks: record[slot.remarks],
      },
    ];
  });
}
