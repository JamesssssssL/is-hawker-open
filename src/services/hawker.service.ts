import {
  isWithinPeriod,
  parseDatasetDate,
  toIsoDate,
} from "../utils/date.js";

import type {
  HawkerCentre,
  HawkerClosure,
  HawkerRecord,
  HawkerPage
} from "../types/hawker.js";

import {
  getRecords
} from "../utils/dataFetch.js"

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



export async function searchHawkerCentres(
  query = "",
  page = 1,
  limit = 5,
): Promise<HawkerPage> {
  const records = await getRecords();
  const term = query.toLowerCase();

  const matches = records
    .filter((record) =>
      !term ||
      record.name.toLowerCase().includes(term) ||
      record.address_myenv.toLowerCase().includes(term),
    );

  const total = matches.length;
  const start = (page - 1) * limit;
  const pageRecords = matches.slice(start, start + limit);

  return {
    total,
    data: pageRecords.map(toHawkerCentre)
  };


}

/** Convert one raw dataset row into the JSON shape our API returns. */
function toHawkerCentre(record: HawkerRecord): HawkerCentre {
  const closures = getClosurePeriods(record);
  const currentClosure = closures.find((closure) =>
    isWithinPeriod(new Date(), closure.start, closure.end),
  );

  return {
    id: record._id,
    name: record.name,
    address: record.address_myenv,
    datasetStatus: record.status,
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
