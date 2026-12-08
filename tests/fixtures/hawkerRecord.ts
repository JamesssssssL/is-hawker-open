import type { HawkerRecord } from "../../src/types/hawker.js";

/** A realistic dataset row, with overrides for individual tests. */
export function makeHawkerRecord(
  overrides: Partial<HawkerRecord> = {},
): HawkerRecord {
  return {
    _id: 1,
    name: "Adam Road Food Centre",
    address_myenv: "2, Adam Road, Singapore 289876",
    latitude_hc: "1.324131966",
    longitude_hc: "103.8141632",
    status: "Existing",
    q1_cleaningstartdate: "30/3/2026",
    q1_cleaningenddate: "31/3/2026",
    remarks_q1: "nil",
    q2_cleaningstartdate: "8/6/2026",
    q2_cleaningenddate: "8/6/2026",
    remarks_q2: "nil",
    q3_cleaningstartdate: "7/9/2026",
    q3_cleaningenddate: "7/9/2026",
    remarks_q3: "nil",
    q4_cleaningstartdate: "7/12/2026",
    q4_cleaningenddate: "8/12/2026",
    remarks_q4: "nil",
    other_works_startdate: "NA",
    other_works_enddate: "NA",
    remarks_other_works: "nil",
    ...overrides,
  };
}
