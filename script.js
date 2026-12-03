/* NECTAR participant search - single ArcGIS FeatureServer source.
   Name search: live suggestions as the user types.
   Phone search: requires exactly 10 digits before querying.
   Suggestion rows show names only (no phone number or ObjectID).
   Full record view omits ObjectID; blank values show "Data not available". */

const CONFIG = {
  serviceUrl: "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer",
  portalUrl: "https://pims.nectar.org.in/portal",
  clientId: "PASTE_ARCGIS_OAUTH_CLIENT_ID_HERE",
  nameFieldOverride: "",
  phoneFieldOverride: "",
  suggestionsLimit: 30
};

const $ = id => document.getElementById(id);
const ui = {
  input: $("searchInput"), phone: $("phoneMode"), name: $("nameMode"),
  label: $("searchLabel"), helper: $("helperText"), status: $("status"),
  suggestionPanel: $("suggestionPanel"), suggestionTitle: $("suggestionTitle"),
  suggestionCount: $("suggestionCount"), suggestions: $("suggestions"),
  detailsSection: $("detailsSection"), recordCard: $("recordCard"),
  back: $("backButton")
};

let request, identityManager, authReady = false, authPromise = null;
let mode = "phone", debounceTimer = null, requestSequence = 0;
let activeLayer = null, nameField = null, phoneField = null;
let lastSuggestions = [];

require(["esri/request", "esri/identity/IdentityManager"], (esriRequest, IdentityManager) => {
  request = esriRequest;
  identityManager = IdentityManager;
  setStatus("Enter a name or your complete 10-digit mobile number to search.", "");
  initialiseLayer().catch(showError);
});

ui.phone.addEventListener("click", () => setMode("phone"));
ui.name.addEventListener("click", () => setMode("name"));
ui.input.addEventListener("input", onInput);
ui.back.addEventListener("click", () => {
  ui.detailsSection.hidden = true;
  ui.suggestionPanel.hidden = lastSuggestions.length === 0;
  ui.input.focus();
});

function setMode(next) {
  mode = next;
  const isPhone = mode === "phone";
  ui.phone.classList.toggle("active", isPhone);
  ui.name.classList.toggle("active", !isPhone);
  ui.phone.setAttribute("aria-pressed", String(isPhone));
  ui.name.setAttribute("aria-pressed", String(!isPhone));
  ui.label.textContent = isPhone ? "10-digit mobile number" : "Participant name";
  ui.input.inputMode = isPhone ? "numeric" : "search";
  ui.input.maxLength = isPhone ? 10 : 100;
  ui.input.placeholder = isPhone
    ? "Enter your 10-digit mobile number"
    : "Start typing a first or full name";
  ui.helper.textContent = isPhone
    ? "Enter all 10 digits of your registered mobile number to search."
    : "Matching names appear as you type. Select a name to view the full record.";
  ui.input.value = "";
  clearSuggestions();
  ui.detailsSection.hidden = true;
  setStatus("", "");
  ui.input.focus();
}

function onInput() {
  clearTimeout(debounceTimer);
  const raw = ui.input.value.trim();
  ui.detailsSection.hidden = true;

  if (mode === "phone") {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 10 || raw.replace(/\d/g, "").length > 0 && digits.length !== 10) {
      clearSuggestions();
      setStatus(raw ? "Please enter the complete 10-digit mobile number." : "", "");
      return;
    }
    // Only digits are accepted; do not query partial phone numbers.
    ui.input.value = digits;
    debounceTimer = setTimeout(() => loadSuggestions(digits, ++requestSequence), 300);
    return;
  }

  if (!raw) {
    clearSuggestions();
    setStatus("", "");
    return;
  }
  debounceTimer = setTimeout(() => loadSuggestions(raw, ++requestSequence), 300);
}

async function ensureAuthentication() {
  if (!CONFIG.clientId || CONFIG.clientId.includes("PASTE_")) return;
  if (authReady) return;
  if (authPromise) return authPromise;

  authPromise = (async () => {
    const OAuthInfo = await loadOAuthInfo();
    const info = new OAuthInfo({
      appId: CONFIG.clientId,
      portalUrl: CONFIG.portalUrl,
      popup: true
    });
    identityManager.registerOAuthInfos([info]);
    const sharingUrl = CONFIG.portalUrl.replace(/\/$/, "") + "/sharing";
    try {
      await identityManager.checkSignInStatus(sharingUrl);
    } catch (_) {
      await identityManager.getCredential(sharingUrl);
    }
    authReady = true;
  })();

  try { await authPromise; }
  finally { authPromise = null; }
}

function loadOAuthInfo() {
  return new Promise((resolve, reject) => {
    require(["esri/identity/OAuthInfo"], resolve, reject);
  });
}

async function arcgisJson(url, query = {}) {
  const response = await request(url, {
    query: { ...query, f: "json" },
    responseType: "json"
  });
  const data = response.data;
  if (data?.error) throw new Error(data.error.message || "ArcGIS service error");
  return data;
}

async function initialiseLayer() {
  await ensureAuthentication();
  const service = await arcgisJson(CONFIG.serviceUrl);
  let layers = service.layers || [];
  if (!layers.length) layers = [{ id: 0, name: "Layer 0" }];

  for (const info of layers) {
    const url = `${CONFIG.serviceUrl.replace(/\/$/, "")}/${info.id}`;
    const metadata = await arcgisJson(url);
    const fields = metadata.fields || [];
    const detectedName = findField(fields, CONFIG.nameFieldOverride,
      ["name", "participant_name", "delegate_name", "student_name", "full_name"]);
    const detectedPhone = findField(fields, CONFIG.phoneFieldOverride,
      ["contact_number", "contact_no", "phone_number", "mobile_number", "mobile_no", "phone", "mobile", "contact"]);

    if (detectedName && detectedPhone) {
      activeLayer = { url, metadata, fields };
      nameField = detectedName;
      phoneField = detectedPhone;
      break;
    }
  }

  if (!activeLayer) {
    throw new Error("Could not identify the Name and Phone fields. Set nameFieldOverride and phoneFieldOverride in script.js to the exact ArcGIS field names.");
  }
  setStatus(`Connected to ${activeLayer.metadata.name || "the accommodation layer"}. Start typing to search.`, "success");
}

function findField(fields, override, candidates) {
  if (override) return fields.find(f => f.name.toLowerCase() === override.toLowerCase()) || null;
  const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const c of candidates) {
    const f = fields.find(x => norm(x.name) === norm(c));
    if (f) return f;
  }
  for (const c of candidates) {
    const f = fields.find(x => norm(x.alias) === norm(c));
    if (f) return f;
  }
  if (candidates.includes("name")) {
    return fields.find(f => /(name|participantname|delegatename|studentname)/i.test(f.name)) || null;
  }
  return fields.find(f => /(phone|mobile|contact)/i.test(f.name) && !/email/i.test(f.name)) || null;
}

function clearSuggestions() {
  ui.suggestions.replaceChildren();
  ui.suggestionPanel.hidden = true;
  ui.detailsSection.hidden = true;
  lastSuggestions = [];
}

function setStatus(message, type) {
  ui.status.hidden = !message;
  ui.status.textContent = message;
  ui.status.className = "status" + (type ? " " + type : "");
}

function showError(error) {
  console.error(error);
  setStatus(error.message || "Unable to connect to the ArcGIS layer.", "error");
}

function sqlQuote(value) {
  return String(value).replace(/'/g, "''");
}

function phoneLikePattern(digits) {
  return "%" + [...digits].join("%") + "%";
}

async function loadSuggestions(raw, sequence) {
  if (!activeLayer) {
    setStatus("Connecting to the ArcGIS layer…", "");
    return;
  }

  const isPhone = mode === "phone";
  const searchValue = isPhone ? raw.replace(/\D/g, "") : raw.trim();
  if (isPhone && searchValue.length !== 10) return;

  setStatus("Finding matching participants…", "");
  ui.suggestionPanel.hidden = false;
  ui.suggestionTitle.textContent = "Matching participants";
  ui.suggestionCount.textContent = "";
  ui.suggestions.replaceChildren();

  try {
    const searchField = isPhone ? phoneField : nameField;
    let where;

    if (isPhone) {
      const numeric = /Integer|SmallInteger|Double|Single|BigInteger/i.test(searchField.type || "");
      if (numeric) {
        where = `${searchField.name} = ${Number(searchValue)}`;
      } else {
        where = `${searchField.name} LIKE '${sqlQuote(phoneLikePattern(searchValue))}'`;
      }
    } else {
      where = `UPPER(${searchField.name}) LIKE UPPER('${sqlQuote("%" + searchValue + "%")}')`;
    }

    const objectIdField = activeLayer.metadata.objectIdField ||
      activeLayer.fields.find(f => f.type === "esriFieldTypeOID")?.name;
    if (!objectIdField) throw new Error("The layer's ObjectID field could not be identified.");

    const response = await arcgisJson(`${activeLayer.url}/query`, {
      where,
      outFields: [objectIdField, nameField.name].join(","),
      returnGeometry: false,
      orderByFields: `${nameField.name} ASC`,
      resultRecordCount: CONFIG.suggestionsLimit
    });

    if (sequence !== requestSequence) return;
    let features = response.features || [];
    features = features.filter(feature => {
      const value = feature.attributes[searchField.name];
      return isPhone
        ? normalizeDigits(value) === searchValue
        : String(feature.attributes[nameField.name] ?? "").toLowerCase()
            .includes(searchValue.toLowerCase());
    });

    lastSuggestions = features;
    renderSuggestions(features, objectIdField);

    if (!features.length) {
      setStatus("No matching participant found. Check the details and try again.", "error");
    } else {
      setStatus("Select your name to view the participant record.", "success");
    }
  } catch (error) {
    if (sequence === requestSequence) showError(error);
  }
}

function normalizeDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function renderSuggestions(features, objectIdField) {
  ui.suggestions.replaceChildren();
  ui.suggestionPanel.hidden = false;
  ui.suggestionCount.textContent = `${features.length} found`;

  features.forEach(feature => {
    const attrs = feature.attributes;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    button.setAttribute("role", "option");

    const name = document.createElement("span");
    name.className = "suggestion-name";
    name.textContent = attrs[nameField.name] || "Name: Data not available";

    const arrow = document.createElement("span");
    arrow.className = "suggestion-arrow";
    arrow.textContent = "›";

    button.append(name, arrow);
    button.addEventListener("click", () => fetchAndShowRecord(attrs[objectIdField]));
    ui.suggestions.appendChild(button);
  });
}

async function fetchAndShowRecord(objectId) {
  try {
    setStatus("Loading the complete participant record…", "");
    const objectIdField = activeLayer.metadata.objectIdField ||
      activeLayer.fields.find(f => f.type === "esriFieldTypeOID")?.name;

    const response = await arcgisJson(`${activeLayer.url}/query`, {
      where: `${objectIdField} = ${Number(objectId)}`,
      outFields: "*",
      returnGeometry: false
    });

    const feature = response.features?.[0];
    if (!feature) throw new Error("The selected record could not be found.");

    renderFullRecord(feature.attributes);
    ui.detailsSection.hidden = false;
    ui.suggestionPanel.hidden = true;
    setStatus("Record loaded.", "success");
    ui.detailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showError(error);
  }
}

function renderFullRecord(attributes) {
  ui.recordCard.replaceChildren();

  const title = document.createElement("div");
  title.className = "record-top";
  const heading = document.createElement("h3");
  heading.textContent = attributes[nameField.name] || "Participant";
  const sub = document.createElement("p");
  sub.textContent = "Participant information";
  title.append(heading, sub);

  const grid = document.createElement("div");
  grid.className = "field-grid";
  const objectIdField = activeLayer.metadata.objectIdField ||
    activeLayer.fields.find(f => f.type === "esriFieldTypeOID")?.name;

  Object.entries(attributes).forEach(([fieldName, rawValue]) => {
    // Hide technical ObjectID from participant-facing details.
    if (fieldName === objectIdField) return;

    const fieldMeta = activeLayer.fields.find(f => f.name === fieldName);
    const label = fieldMeta?.alias || fieldName;
    const value = rawValue === null || rawValue === undefined || String(rawValue).trim() === ""
      ? "Data not available"
      : formatValue(rawValue, fieldMeta);

    const item = document.createElement("div");
    item.className = "field-item";
    const nameEl = document.createElement("span");
    nameEl.className = "field-name";
    nameEl.textContent = label;
    const valueEl = document.createElement("span");
    valueEl.className = "field-value";
    valueEl.textContent = value;
    item.append(nameEl, valueEl);
    grid.appendChild(item);
  });

  ui.recordCard.append(title, grid);
}

function formatValue(value, fieldMeta) {
  if (fieldMeta?.type === "esriFieldTypeDate" && typeof value === "number") {
    return new Date(value).toLocaleString();
  }
  return String(value);
}
