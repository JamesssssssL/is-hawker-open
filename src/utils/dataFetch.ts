import NodeCache from "node-cache";
import type {
  DatastoreSearchResponse,
  HawkerRecord,
} from "../types/hawker.js";
import { HttpError } from "../utils/httpError.js";


const DATASET_ID =
  process.env.HAWKER_DATASET_ID || "d_bda4baa634dd1cc7a6c7cad5f19e2d68";

const DATASTORE_SEARCH_URL = "https://data.gov.sg/api/action/datastore_search";
const ROW_LIMIT = 1000; // The dataset currently has ~123 rows.


/**
 * Caching mechanism
 */
const cache = new NodeCache({ stdTTL: 300, checkperiod: 60, useClones: false });
const CACHE_KEY = "hawker-dataset";


export async function getRecords(): Promise<HawkerRecord[]> {
  const cached = cache.get<HawkerRecord[]>(CACHE_KEY);
  if (cached) return cached;


  const url = new URL(DATASTORE_SEARCH_URL);
  url.searchParams.set("resource_id", DATASET_ID);
  url.searchParams.set("limit", String(ROW_LIMIT));

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new HttpError(`data.gov.sg responded with ${response.status}`, 502);
  }

  const payload = (await response.json()) as DatastoreSearchResponse;

  if (!payload.success) {
    throw new HttpError("data.gov.sg return an unsuccessful response", 502);
  }

  const records = payload.result.records;
  cache.set(CACHE_KEY, records);
  return records;

}

export function clearCache() {
  cache.flushAll();
}