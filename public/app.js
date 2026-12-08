

const paginationNav = document.querySelector("#pagination");
const prevButton = document.querySelector("#prev-page");
const nextButton = document.querySelector("#next-page");
const pageInfo = document.querySelector("#page-info");

const PAGE_SIZE = 5; // keep in sync with the limit you want
let currentPage = 1;
let currentQuery = "";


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
input.addEventListener("input", () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    search(input.value.trim());
  }, 350);
});

prevButton.addEventListener("click", () => {
  window.clearTimeout(debounceTimer);
  search(currentQuery, currentPage - 1);
});

nextButton.addEventListener("click", () => {
  window.clearTimeout(debounceTimer);
  search(currentQuery, currentPage + 1);
});

/**
 * @param {string} query
 */
async function search(query, page = 1) {
  currentPage = page;
  currentQuery = query

  // Cancel the previous request so an older response cannot overwrite a newer one.
  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();

  setStatus(
    query ? `Searching for “${query}”…` : "Loading all hawker centres…",
    "loading",
  );

  try {
    const url = new URL("/api/hawkers", window.location.origin)
    if (query) url.searchParams.set("q", query);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", String(PAGE_SIZE));

    const response = await fetch(url, {
      signal: activeController.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Request failed with ${response.status}`);
    }

    const payload = await response.json();
    renderResults(payload);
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
 * @param {{ query: string, count: number, data: import("./types.js").HawkerCentre[] }} payload
 */
function renderResults(payload) {
  results.replaceChildren();

  const { pagination } = payload;

  if (pagination.total === 0) {
    paginationNav.hidden = true;
    setStatus(
      payload.query
        ? `No hawker centres found for “${payload.query}”.`
        : "No hawker centres found.",
      "empty",
    );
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

  setStatus(
    `Showing ${first}–${last} of ${pagination.total} ${label}${suffix}.`,
    "ready",
  );

  const fragment = document.createDocumentFragment();
  for (const centre of payload.data) {
    fragment.append(createCard(centre));
  }
  results.append(fragment);

  renderPagination(pagination);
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

  card.append(header, address, summary, details);
  return card;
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
