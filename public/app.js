const paginationNav = document.querySelector("#pagination");
const prevButton = document.querySelector("#prev-page");
const nextButton = document.querySelector("#next-page");
const pageInfo = document.querySelector("#page-info");
const nearbyButton = document.querySelector("#nearby-button");

const PAGE_SIZE = 5; // keep in sync with the limit you want
const NEARBY_RADIUS_KM = 2;

let currentPage = 1;
let currentQuery = "";
/** @type {{ lat: number, lng: number } | null} */
let currentLocation = null;

/**
 * Small vanilla frontend for the hawker API.
 * It only talks to GET /api/hawkers and renders the JSON it receives.
 */

const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const status = document.querySelector("#status");
const results = document.querySelector("#results");

let activeController = null;
let debounceTimer = undefined;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  window.clearTimeout(debounceTimer);
  search(input.value.trim());
});

// Search as the user types, without firing a request on every keystroke.
// Typing clears any "near me" filter, since the text is a new search.
input.addEventListener("input", () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    search(input.value.trim());
  }, 350);
});

prevButton.addEventListener("click", () => {
  window.clearTimeout(debounceTimer);
  search(currentQuery, currentPage - 1, currentLocation);
});

nextButton.addEventListener("click", () => {
  window.clearTimeout(debounceTimer);
  search(currentQuery, currentPage + 1, currentLocation);
});

nearbyButton.addEventListener("click", () => {
  window.clearTimeout(debounceTimer);
  searchNearby();
});

/**
 * Ask the browser for the user's position, then search within
 * NEARBY_RADIUS_KM of it.
 */
async function searchNearby() {
  if (!("geolocation" in navigator)) {
    setStatus("Location is not supported in this browser.", "error");
    return;
  }

  nearbyButton.disabled = true;
  setStatus("Getting your location…", "loading");

  try {
    const position = await getPosition();
    const { latitude, longitude } = position.coords;
    await search(input.value.trim(), 1, {
      lat: latitude,
      lng: longitude,
    });
  } catch (error) {
    console.error(error);
    results.replaceChildren();
    paginationNav.hidden = true;
    setStatus(locationErrorMessage(error), "error");
  } finally {
    nearbyButton.disabled = false;
  }
}

/** @returns {Promise<GeolocationPosition>} */
function getPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 60000,
    });
  });
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function locationErrorMessage(error) {
  const code = /** @type {{ code?: number }} */ (error)?.code;

  if (code === 1) {
    return "Location permission denied. Allow location access to use Near me.";
  }
  if (code === 2) {
    return "Your location is unavailable right now.";
  }
  if (code === 3) {
    return "Getting your location timed out. Please try again.";
  }
  return "Could not get your location. Please try again.";
}

/**
 * @param {string} query
 * @param {number} [page]
 * @param {{ lat: number, lng: number } | null} [location]
 */
async function search(query, page = 1, location = null) {
  currentPage = page;
  currentQuery = query;
  currentLocation = location;

  // Cancel the previous request so an older response cannot overwrite a newer one.
  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();

  if (location) {
    setStatus("Finding hawker centres near you…", "loading");
  } else {
    setStatus(
      query ? `Searching for “${query}”…` : "Loading all hawker centres…",
      "loading",
    );
  }

  try {
    const url = new URL("/api/hawkers", window.location.origin);
    if (query) url.searchParams.set("q", query);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", String(PAGE_SIZE));

    if (location) {
      url.searchParams.set("lat", String(location.lat));
      url.searchParams.set("lng", String(location.lng));
      url.searchParams.set("radius", String(NEARBY_RADIUS_KM));
    }

    const response = await fetch(url, {
      signal: activeController.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Request failed with ${response.status}`);
    }

    const payload = await response.json();
    renderResults(payload, location);
  } catch (error) {
    if (error.name === "AbortError") {
      return;
    }

    console.error(error);
    results.replaceChildren();
    paginationNav.hidden = true;
    setStatus("Could not load results. Please try again.", "error");
  }
}

/**
 * @param {import("./types.js").HawkerSearchResponse} payload
 * @param {{ lat: number, lng: number } | null} location
 */
function renderResults(payload, location) {
  results.replaceChildren();
  setNearbyActive(location !== null);

  const { pagination } = payload;

  if (pagination.total === 0) {
    paginationNav.hidden = true;
    setStatus(emptyMessage(payload, location), "empty");
    return;
  }

  // Handle a page number that is past the last page.
  if (payload.data.length === 0) {
    setStatus(`No results on page ${pagination.page}.`, "empty");
    renderPagination(pagination);
    return;
  }

  const first = (pagination.page - 1) * pagination.limit + 1;
  const last = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );
  const label = pagination.total === 1 ? "centre" : "centres";
  const suffix = payload.query ? ` for “${payload.query}”` : "";
  const scope = location ? ` within ${NEARBY_RADIUS_KM} km of you` : "";

  setStatus(
    `Showing ${first}–${last} of ${pagination.total} ${label}${suffix}${scope}.`,
    "ready",
  );

  const fragment = document.createDocumentFragment();
  for (const centre of payload.data) {
    fragment.append(createCard(centre));
  }
  results.append(fragment);

  renderPagination(pagination);
}

/**
 * @param {import("./types.js").HawkerSearchResponse} payload
 * @param {{ lat: number, lng: number } | null} location
 * @returns {string}
 */
function emptyMessage(payload, location) {
  if (payload.query) {
    return location
      ? `No hawker centres matching “${payload.query}” within ${NEARBY_RADIUS_KM} km of you.`
      : `No hawker centres found for “${payload.query}”.`;
  }

  if (location) {
    return `No hawker centres within ${NEARBY_RADIUS_KM} km of you.`;
  }

  return "No hawker centres found.";
}

/** @param {boolean} active */
function setNearbyActive(active) {
  nearbyButton.classList.toggle("is-active", active);
  nearbyButton.setAttribute("aria-pressed", String(active));
}

function renderPagination({ page, totalPages, hasPrev, hasNext }) {
  paginationNav.hidden = totalPages <= 1;
  pageInfo.textContent = `Page ${page} of ${totalPages}`;
  prevButton.disabled = !hasPrev;
  nextButton.disabled = !hasNext;
}

/**
 * @param {import("./types.js").HawkerCentre} centre
 * @returns {HTMLElement}
 */
function createCard(centre) {
  const card = el("article", "card");

  const header = el("div", "card-header");
  header.append(
    el("h2", "card-title", centre.name),
    el(
      "span",
      `badge ${centre.isOpen ? "badge-open" : "badge-closed"}`,
      centre.isOpen ? "Open" : "Closed",
    ),
  );

  const address = el("p", "card-address", centre.address);
  const summary = el("p", "card-summary", getSummary(centre));

  const details = document.createElement("details");
  details.className = "card-details";
  const detailsSummary = document.createElement("summary");
  detailsSummary.textContent = "All closure dates";
  details.append(detailsSummary, createClosureList(centre.closures));

  card.append(header, address);

  if (centre.distanceKm !== undefined) {
    card.append(createDistanceLine(centre));
  }

  card.append(summary, details);
  return card;
}

/**
 * @param {import("./types.js").HawkerCentre} centre
 * @returns {HTMLElement}
 */
function createDistanceLine(centre) {
  const line = el("p", "card-distance");
  line.append(el("span", "card-distance-value", `${formatDistance(centre.distanceKm)} away`));

  const directions = document.createElement("a");
  directions.className = "card-directions";
  directions.href = `https://www.google.com/maps/dir/?api=1&destination=${centre.latitude},${centre.longitude}`;
  directions.target = "_blank";
  directions.rel = "noreferrer";
  directions.textContent = "Directions";

  line.append(el("span", "card-distance-sep", " · "), directions);
  return line;
}

/** @param {number} km */
function formatDistance(km) {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

/**
 * @param {import("./types.js").HawkerClosure[]} closures
 * @returns {HTMLUListElement}
 */
function createClosureList(closures) {
  const list = el("ul", "closure-list");

  if (closures.length === 0) {
    list.append(el("li", "", "No scheduled closures."));
    return list;
  }

  for (const closure of closures) {
    const remarks =
      closure.remarks && closure.remarks.toLowerCase() !== "nil"
        ? ` — ${closure.remarks}`
        : "";
    list.append(
      el(
        "li",
        "",
        `${closure.label}: ${formatDateRange(closure.start, closure.end)}${remarks}`,
      ),
    );
  }

  return list;
}

/**
 * @param {import("./types.js").HawkerCentre} centre
 * @returns {string}
 */
function getSummary(centre) {
  if (centre.currentClosure) {
    const range = formatDateRange(
      centre.currentClosure.start,
      centre.currentClosure.end,
    );
    return `Closed for ${centre.currentClosure.label}: ${range}.`;
  }

  const today = todayIso();
  const next = centre.closures.find((closure) => closure.start >= today);

  if (next) {
    return `Open now. Next closure: ${next.label} on ${formatDateRange(next.start, next.end)}.`;
  }

  return "Open now. No further closures scheduled this year.";
}

/** @param {string} start @param {string} end */
function formatDateRange(start, end) {
  if (start === end) {
    return formatDate(start);
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

/** @param {string} iso */
function formatDate(iso) {
  const date = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Singapore's "today" as YYYY-MM-DD, so ISO date strings can be compared directly. */
function todayIso() {
  const parts = new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const value = (type) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** @param {string} text @param {string} state */
function setStatus(text, state) {
  status.textContent = text;
  status.dataset.state = state;
}

/**
 * Create an element with optional class and text.
 * @param {string} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

// Load every centre on first visit.
search("");
