/**
 * Shared JSDoc types for the frontend. These are only used by editors for
 * autocomplete and type hints — nothing is imported at runtime.
 */

/**
 * @typedef {Object} HawkerClosure
 * @property {string} label
 * @property {string} start
 * @property {string} end
 * @property {string} remarks
 */

/**
 * @typedef {Object} HawkerCentre
 * @property {number} id
 * @property {string} name
 * @property {string} address
 * @property {string} datasetStatus
 * @property {boolean} isOpen
 * @property {HawkerClosure | null} currentClosure
 * @property {HawkerClosure[]} closures
 */

/**
 * @typedef {Object} HawkerSearchResponse
 * @property {string} query
 * @property {number} count
 * @property {HawkerCentre[]} data
 */

/**
 * @typedef {Object} PaginationMeta
 * @property {number} page
 * @property {number} limit
 * @property {number} total
 * @property {number} totalPages
 * @property {boolean} hasNext
 * @property {boolean} hasPrev
 */

/**
 * @typedef {Object} HawkerSearchResponse
 * @property {string} query
 * @property {number} count
 * @property {PaginationMeta} pagination
 * @property {HawkerCentre[]} data
 */

export {};
