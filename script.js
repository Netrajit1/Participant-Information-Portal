
/* =========================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   ArcGIS Enterprise 11.1
   Single Feature Service
========================================================= */

const CONFIG = {

    serviceUrl:
        "https://pims.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer",

    portalUrl:
        "https://pims.nectar.org.in/portal",

    // Keep blank for a publicly accessible layer.
    // Enter your registered OAuth Client ID for a private layer.
    clientId: "",

    suggestionsLimit: 30,

    // If automatic field detection fails, enter the EXACT
    // ArcGIS field names here. Do not enter field aliases.
    fields: {
        name: "",
        affiliation: "",
        contact: "",
        arrivalDateTime: "",
        arrivalDestination: "",
        hotelAccommodation: "",
        checkInDate: "",
        checkOutDate: "",
        departureDateTime: "",
        dropLocation: "",
        liaisonOfficer: "",
        liaisonOfficerContact: ""
    }

};


/* =========================================================
   HTML ELEMENTS
========================================================= */

const $ = id => document.getElementById(id);

const ui = {
    input: $("searchInput"),
    phoneMode: $("phoneMode"),
    nameMode: $("nameMode"),
    label: $("searchLabel"),
    helper: $("helperText"),
    status: $("status"),
    suggestionPanel: $("suggestionPanel"),
    suggestionTitle: $("suggestionTitle"),
    suggestionCount: $("suggestionCount"),
    suggestions: $("suggestions"),
    detailsSection: $("detailsSection"),
    recordCard: $("recordCard"),
    backButton: $("backButton")
};


/* =========================================================
   FIELD DEFINITIONS
========================================================= */

const FIELD_DEFINITIONS = [

    {
        key: "name",
        label: "Name",
        candidates: [
            "name", "participant_name", "delegate_name",
            "student_name", "full_name", "participant",
            "delegate", "student"
        ]
    },

    {
        key: "affiliation",
        label: "Affiliation",
        candidates: [
            "affiliation", "organisation", "organization",
            "institution", "college", "university"
        ]
    },

    {
        key: "contact",
        label: "Contact number",
        candidates: [
            "contact_number", "contact_no", "mobile_number",
            "mobile_no", "phone_number", "phone_no",
            "phone", "mobile", "contact"
        ]
    },

    {
        key: "arrivalDateTime",
        label: "Arrival date and time",
        candidates: [
            "arrival_date_and_time", "arrival_datetime",
            "arrival_date_time", "arrival"
        ]
    },

    {
        key: "arrivalDestination",
        label: "Arrival Destination",
        candidates: [
            "arrival_destination", "arrival_location",
            "arrival_place", "destination"
        ]
    },

    {
        key: "hotelAccommodation",
        label: "Hotel accommodation",
        candidates: [
            "hotel_accommodation", "accommodation",
            "hotel", "hotel_name", "accommodation_name"
        ]
    },

    {
        key: "checkInDate",
        label: "Check-in date",
        candidates: [
            "check_in_date", "checkin_date",
            "check_in", "checkin"
        ]
    },

    {
        key: "checkOutDate",
        label: "Check-out date",
        candidates: [
            "check_out_date", "checkout_date",
            "check_out", "checkout"
        ]
    },

    {
        key: "departureDateTime",
        label: "Departure date and time",
        candidates: [
            "departure_date_and_time", "departure_datetime",
            "departure_date_time", "departure"
        ]
    },

    {
        key: "dropLocation",
        label: "Drop Location (For Departure)",
        candidates: [
            "drop_location", "departure_drop_location",
            "departure_location", "drop"
        ]
    },

    {
        key: "liaisonOfficer",
        label: "Liaison Officer",
        candidates: [
            "liaison_officer", "liason_officer",
            "liaison", "liason"
        ]
    },

    {
        key: "liaisonOfficerContact",
        label: "Liaison Officer Contact",
        candidates: [
            "liaison_officer_contact",
            "liason_officer_contact",
            "liaison_contact", "liason_contact"
        ]
    }

];


/* =========================================================
   APPLICATION STATE
========================================================= */

let esriRequest;
let IdentityManager;
let OAuthInfo;

let activeLayerUrl = null;
let layerMetadata = null;
let layerFields = [];
let objectIdField = null;

let resolvedFields = {};

let mode = "phone";
let debounceTimer = null;
let requestSequence = 0;


/* =========================================================
   CHECK HTML ELEMENTS
========================================================= */

function checkHTML() {

    for (const [key, element] of Object.entries(ui)) {

        if (!element) {
            throw new Error(
                `HTML element missing: ${key}. Please check index.html.`
            );
        }

    }

}

checkHTML();


/* =========================================================
   INITIALISE ARCGIS
========================================================= */

require([
    "esri/request",
    "esri/identity/IdentityManager",
    "esri/identity/OAuthInfo"
], function (requestModule, identityModule, oauthModule) {

    esriRequest = requestModule;
    IdentityManager = identityModule;
    OAuthInfo = oauthModule;

    initialiseLayer().catch(showError);

});


/* =========================================================
   EVENT LISTENERS
========================================================= */

ui.phoneMode.addEventListener("click", () => {
    setMode("phone");
});

ui.nameMode.addEventListener("click", () => {
    setMode("name");
});

ui.input.addEventListener("input", handleInput);

ui.input.addEventListener("keydown", event => {

    if (event.key === "Enter") {

        event.preventDefault();

        if (mode === "phone") {
            runSearch();
        }

    }

});

ui.backButton.addEventListener("click", () => {

    ui.detailsSection.hidden = true;
    ui.suggestionPanel.hidden = false;

    ui.input.focus();

});


/* =========================================================
   AUTHENTICATION
========================================================= */

async function ensureAuthentication() {

    if (!CONFIG.clientId) {
        return;
    }

    const oauthInfo = new OAuthInfo({
        appId: CONFIG.clientId,
        portalUrl: CONFIG.portalUrl,
        popup: true
    });

    IdentityManager.registerOAuthInfos([oauthInfo]);

    const sharingURL =
        CONFIG.portalUrl.replace(/\/$/, "") + "/sharing";

    try {

        await IdentityManager.checkSignInStatus(sharingURL);

    } catch (error) {

        await IdentityManager.getCredential(sharingURL);

    }

}


/* =========================================================
   ARCGIS REST REQUEST
========================================================= */

async function arcgisJson(url, query = {}) {

    const response = await esriRequest(url, {

        query: {
            ...query,
            f: "json"
        },

        responseType: "json"

    });

    const data = response.data;

    if (data?.error) {

        throw new Error(
            data.error.message || "ArcGIS request failed."
        );

    }

    return data;

}


/* =========================================================
   FIELD NAME MATCHING
========================================================= */

function normalizeField(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

}


function findLayerField(fields, configured, candidates) {

    if (configured) {

        return fields.find(field =>
            field.name.toLowerCase() === configured.toLowerCase()
        ) || null;

    }

    const normalizedCandidates =
        candidates.map(normalizeField);

    // Match actual field names first.
    for (const candidate of normalizedCandidates) {

        const match = fields.find(field =>
            normalizeField(field.name) === candidate
        );

        if (match) return match;

    }

    // Then match field aliases.
    for (const candidate of normalizedCandidates) {

        const match = fields.find(field =>
            normalizeField(field.alias) === candidate
        );

        if (match) return match;

    }

    return null;

}


function getFieldsForLayer(fields) {

    const result = {};

    FIELD_DEFINITIONS.forEach(definition => {

        result[definition.key] = findLayerField(
            fields,
            CONFIG.fields[definition.key],
            definition.candidates
        );

    });

    return result;

}


/* =========================================================
   CONNECT TO THE CORRECT FEATURE LAYER
========================================================= */

async function initialiseLayer() {

    setStatus("Connecting to participant database...", "");

    await ensureAuthentication();

    const serviceUrl =
        CONFIG.serviceUrl.replace(/\/$/, "");

    const serviceInfo =
        await arcgisJson(serviceUrl);

    const availableLayers = [
        ...(serviceInfo.layers || []),
        ...(serviceInfo.tables || [])
    ];

    if (!availableLayers.length) {

        throw new Error(
            "No layers or tables were found in the Feature Service."
        );

    }

    let selectedLayer = null;

    // Do not automatically select the first layer.
    // Check which layer contains both required search fields.

    for (const layer of availableLayers) {

        const layerUrl =
            `${serviceUrl}/${layer.id}`;

        const metadata =
            await arcgisJson(layerUrl);

        if (!metadata.fields?.length) {
            continue;
        }

        const detectedFields =
            getFieldsForLayer(metadata.fields);

        const detectedObjectId =
            metadata.objectIdField ||
            metadata.objectIdFieldName ||
            metadata.fields.find(
                field => field.type === "esriFieldTypeOID"
            )?.name;

        if (
            detectedFields.name &&
            detectedFields.contact &&
            detectedObjectId
        ) {

            selectedLayer = {
                url: layerUrl,
                metadata,
                fields: metadata.fields,
                resolved: detectedFields,
                objectId: detectedObjectId
            };

            break;

        }

    }

    if (!selectedLayer) {

        console.error(
            "Available Feature Service layers:",
            availableLayers
        );

        throw new Error(
            "Could not identify the participant layer. Check the exact Name, Contact and Object ID field names in CONFIG.fields."
        );

    }

    activeLayerUrl = selectedLayer.url;
    layerMetadata = selectedLayer.metadata;
    layerFields = selectedLayer.fields;
    resolvedFields = selectedLayer.resolved;
    objectIdField = selectedLayer.objectId;

    console.log("Participant layer selected:", activeLayerUrl);
    console.log("Object ID field:", objectIdField);

    console.log(
        "Detected participant fields:",
        resolvedFields
    );

    console.log(
        "All ArcGIS fields:",
        layerFields.map(field => ({
            name: field.name,
            alias: field.alias,
            type: field.type
        }))
    );

    setStatus(
        "Database connected successfully. You can now search.",
        "success"
    );

}


/* =========================================================
   SEARCH MODE
========================================================= */

function setMode(nextMode) {

    mode = nextMode;

    const isPhone = mode === "phone";

    ui.phoneMode.classList.toggle("active", isPhone);
    ui.nameMode.classList.toggle("active", !isPhone);

    ui.phoneMode.setAttribute(
        "aria-pressed",
        String(isPhone)
    );

    ui.nameMode.setAttribute(
        "aria-pressed",
        String(!isPhone)
    );

    // Keep input type as text.
    // Change only the keyboard mode.

    ui.input.type = "text";

    ui.input.inputMode = isPhone
        ? "numeric"
        : "text";

    ui.input.autocomplete = "off";

    ui.label.textContent = isPhone
        ? "Registered Mobile Number"
        : "Participant Name";

    ui.input.placeholder = isPhone
        ? "Enter 10-digit mobile number"
        : "Start typing participant name";

    ui.helper.textContent = isPhone
        ? "Enter your complete 10-digit registered mobile number."
        : "Enter the first name or full name to see suggestions.";

    ui.input.value = "";

    clearSuggestions();

    setStatus("", "");

    ui.input.focus();

}


/* =========================================================
   INPUT HANDLING
========================================================= */

function handleInput() {

    clearTimeout(debounceTimer);

    const value = ui.input.value.trim();

    ui.detailsSection.hidden = true;

    if (mode === "phone") {

        const digits = value.replace(/\D/g, "");

        if (digits.length !== 10) {

            clearSuggestions();

            if (digits.length > 0) {

                setStatus(
                    "Please enter the complete 10-digit mobile number.",
                    "error"
                );

            } else {

                setStatus("", "");

            }

            return;

        }

    } else {

        clearSuggestions();

        if (value.length < 2) {

            setStatus("", "");

            return;

        }

    }

    debounceTimer = setTimeout(() => {

        runSearch();

    }, 350);

}


/* =========================================================
   SEARCH PARTICIPANTS
========================================================= */

async function runSearch() {

    if (!activeLayerUrl) {

        setStatus(
            "Please wait. Database is connecting...",
            ""
        );

        return;

    }

    const value = ui.input.value.trim();

    if (!value) {
        setStatus("Please enter a search value.", "error");
        return;
    }

    const isPhone = mode === "phone";

    const digits = value.replace(/\D/g, "");

    if (isPhone && digits.length !== 10) {

        setStatus(
            "Please enter exactly 10 digits.",
            "error"
        );

        return;

    }

    const sequence = ++requestSequence;

    const searchField = isPhone
        ? resolvedFields.contact
        : resolvedFields.name;

    if (!searchField) {

        setStatus(
            "The required search field was not identified.",
            "error"
        );

        return;

    }

    let whereClause;

    if (isPhone) {

        whereClause =
            buildPhoneWhereClause(searchField, digits);

    } else {

        whereClause =
            `UPPER(${searchField.name}) LIKE UPPER('${escapeSQL(value)}%')`;

    }

    setStatus("Searching participants...", "");

    showSuggestionPanel();

    try {

        let result = await arcgisJson(
            `${activeLayerUrl}/query`,
            {

                where: whereClause,

                outFields: [
                    objectIdField,
                    resolvedFields.name.name,
                    resolvedFields.contact.name
                ].filter(Boolean).join(","),

                returnGeometry: false,

                orderByFields:
                    `${resolvedFields.name.name} ASC`,

                resultRecordCount:
                    CONFIG.suggestionsLimit

            }
        );

        if (sequence !== requestSequence) return;

        if (result.exceededTransferLimit) {

            console.warn(
                "Search result limit reached. Consider increasing suggestionsLimit."
            );

        }

        let features = result.features || [];

        // Exact client-side phone comparison.
        if (isPhone) {

            features = features.filter(feature => {

                const stored = String(
                    feature.attributes[searchField.name] ?? ""
                ).replace(/\D/g, "");

                return stored === digits;

            });

        } else {

            features = features.filter(feature => {

                const name = String(
                    feature.attributes[searchField.name] ?? ""
                ).trim().toLowerCase();

                return name.startsWith(value.toLowerCase());

            });

        }

        renderSuggestions(features);

        if (!features.length) {

            setStatus(
                "No matching participant found. Please check your details.",
                "error"
            );

        } else {

            setStatus(
                "Select the participant's name to view the details.",
                "success"
            );

        }

    } catch (error) {

        if (sequence === requestSequence) {
            showError(error);
        }

    }

}


/* =========================================================
   PHONE NUMBER QUERY
========================================================= */

function buildPhoneWhereClause(field, digits) {

    const numericTypes = [
        "esriFieldTypeInteger",
        "esriFieldTypeSmallInteger",
        "esriFieldTypeDouble",
        "esriFieldTypeSingle",
        "esriFieldTypeBigInteger"
    ];

    if (numericTypes.includes(field.type)) {

        return `${field.name} = ${Number(digits)}`;

    }

    // First attempt: exact match.
    // The search function can retry using a contains query
    // if the exact text query returns no matching records.

    return `${field.name} = '${escapeSQL(digits)}'`;

}


function escapeSQL(value) {

    return String(value).replace(/'/g, "''");

}


/* =========================================================
   SUGGESTION PANEL
========================================================= */

function showSuggestionPanel() {

    ui.suggestionPanel.hidden = false;

    ui.suggestionTitle.textContent =
        "Matching Participants";

    ui.suggestionCount.textContent = "";

    ui.suggestions.replaceChildren();

}


function clearSuggestions() {

    ui.suggestions.replaceChildren();

    ui.suggestionPanel.hidden = true;

    ui.detailsSection.hidden = true;

}


function renderSuggestions(features) {

    showSuggestionPanel();

    ui.suggestionCount.textContent =
        `${features.length} ${features.length === 1 ? "match" : "matches"}`;

    if (!features.length) {

        const empty = document.createElement("p");

        empty.className = "no-suggestions";

        empty.textContent =
            "No matching participant found.";

        ui.suggestions.appendChild(empty);

        return;

    }

    features.forEach(feature => {

        const attributes = feature.attributes;

        const button = document.createElement("button");

        button.type = "button";

        button.className = "suggestion";

        const name = document.createElement("span");

        name.className = "suggestion-name";

        name.textContent =
            attributes[resolvedFields.name.name] ||
            "Name not available";

        const arrow = document.createElement("span");

        arrow.className = "suggestion-arrow";

        arrow.textContent = "›";

        // Only participant name is visible.
        // Phone number and Object ID remain hidden.

        button.append(name, arrow);

        button.addEventListener("click", () => {

            const objectId =
                attributes[objectIdField] ??
                feature.objectId;

            if (
                objectId === null ||
                objectId === undefined
            ) {

                showError(
                    new Error("Participant Object ID is missing.")
                );

                return;

            }

            fetchAndDisplayRecord(objectId);

        });

        ui.suggestions.appendChild(button);

    });

}


/* =========================================================
   FETCH COMPLETE PARTICIPANT RECORD
========================================================= */

async function fetchAndDisplayRecord(objectId) {

    try {

        setStatus(
            "Retrieving participant information...",
            ""
        );

        const result = await arcgisJson(
            `${activeLayerUrl}/query`,
            {

                // Use the ArcGIS objectIds parameter rather
                // than constructing a second SQL expression.

                objectIds: String(objectId),

                outFields: "*",

                returnGeometry: false

            }
        );

        const feature = result.features?.[0];

        if (!feature) {

            throw new Error(
                "The participant was found in search, but the complete record could not be retrieved. Check layer permissions and Object ID."
            );

        }

        renderParticipantDetails(feature.attributes);

        ui.suggestionPanel.hidden = true;

        ui.detailsSection.hidden = false;

        setStatus(
            "Participant information retrieved successfully.",
            "success"
        );

        ui.detailsSection.scrollIntoView({

            behavior: "smooth",
            block: "start"

        });

    } catch (error) {

        showError(error);

    }

}


/* =========================================================
   DISPLAY PARTICIPANT INFORMATION
========================================================= */

function renderParticipantDetails(attributes) {

    ui.recordCard.replaceChildren();

    const heading = document.createElement("div");

    heading.className = "record-top";

    const title = document.createElement("h3");

    title.textContent =
        getFieldValue(attributes, "name") ||
        "Participant Information";

    const subtitle = document.createElement("p");

    subtitle.textContent =
        "Participant accommodation and registration details";

    heading.append(title, subtitle);

    const grid = document.createElement("div");

    grid.className = "field-grid";

    FIELD_DEFINITIONS.forEach(definition => {

        const field = resolvedFields[definition.key];

        const rawValue = field
            ? attributes[field.name]
            : null;

        const item = document.createElement("div");

        item.className = "field-item";

        const label = document.createElement("span");

        label.className = "field-name";

        label.textContent = definition.label;

        const value = document.createElement("span");

        value.className = "field-value";

        value.textContent =
            formatFieldValue(rawValue, field);

        item.append(label, value);

        grid.appendChild(item);

    });

    ui.recordCard.append(heading, grid);

}


function getFieldValue(attributes, key) {

    const field = resolvedFields[key];

    if (!field) return "";

    return formatFieldValue(
        attributes[field.name],
        field
    );

}


/* =========================================================
   FORMAT VALUES
========================================================= */

function formatFieldValue(value, field) {

    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {

        return "Data not available";

    }

    if (
        field?.type === "esriFieldTypeDate" &&
        typeof value === "number"
    ) {

        const date = new Date(value);

        if (!Number.isNaN(date.getTime())) {

            return date.toLocaleString("en-IN", {

                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"

            });

        }

    }

    return String(value);

}


/* =========================================================
   STATUS AND ERROR HANDLING
========================================================= */

function setStatus(message, type = "") {

    ui.status.hidden = !message;

    ui.status.textContent = message;

    ui.status.className =
        "status" + (type ? ` ${type}` : "");

}


function showError(error) {

    console.error(
        "NECTAR Participant Portal:",
        error
    );

    setStatus(

        error?.message ||
        "Unable to retrieve information. Please try again.",

        "error"

    );

}
