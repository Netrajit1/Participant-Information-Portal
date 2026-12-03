
/* =========================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   Main JavaScript: script.js
   ArcGIS Enterprise / Experience Builder
========================================================= */


/* ---------------------------------------------------------
   1. CONFIGURATION
--------------------------------------------------------- */

// Portal Web Map Item ID shared earlier
const WEBMAP_ITEM_ID = "7178a20e47504da9805e553c788a6a67";

// Maximum name suggestions
const MAX_SUGGESTIONS = 10;

// Number of digits required for phone search
const PHONE_LENGTH = 10;


/* ---------------------------------------------------------
   2. FIELD NAME DETECTION

   The script checks common field names and aliases.
   If your actual field names differ, update these lists.
--------------------------------------------------------- */

const FIELD_CANDIDATES = {

    name: [
        "Name",
        "Participant Name",
        "Full Name",
        "Delegate Name"
    ],

    phone: [
        "Contact number",
        "Contact Number",
        "Phone Number",
        "Mobile Number",
        "Mobile No",
        "Phone",
        "Contact"
    ],

    affiliation: [
        "Affiliation",
        "Organization",
        "Organisation",
        "Institution"
    ],

    arrivalDateTime: [
        "Arrival date and time",
        "Arrival Date & Time",
        "Arrival Date Time",
        "Arrival Date",
        "Arrival"
    ],

    arrivalDestination: [
        "Arrival Destination",
        "Arrival Location",
        "Destination"
    ],

    hotel: [
        "Hotel accommodation",
        "Hotel Accommodation",
        "Accommodation",
        "Hotel Name",
        "Hotel"
    ],

    checkIn: [
        "Check-in date",
        "Check In Date",
        "Check-in",
        "Check In"
    ],

    checkOut: [
        "Check-out date",
        "Check Out Date",
        "Check-out",
        "Check Out"
    ],

    departureDateTime: [
        "Departure date and time",
        "Departure Date & Time",
        "Departure Date Time",
        "Departure Date",
        "Departure"
    ],

    dropLocation: [
        "Drop Location (For Departure)",
        "Drop Location",
        "Departure Drop Location",
        "Drop Location For Departure"
    ],

    liaisonOfficer: [
        "Liaison Officer",
        "Liaison Officer Name",
        "Officer Name"
    ],

    liaisonContact: [
        "Liaison Officer Contact",
        "Liaison Officer Contact Number",
        "Liaison Contact",
        "Officer Contact"
    ]

};


/* ---------------------------------------------------------
   3. GLOBAL VARIABLES
--------------------------------------------------------- */

let participantLayer = null;
let fieldMap = {};
let selectedParticipant = null;
let searchMode = "name";
let searchRequestNumber = 0;


/* ---------------------------------------------------------
   4. INITIALIZATION
--------------------------------------------------------- */

function initializePortal() {

    const nameButton = document.getElementById("nameModeButton");
    const phoneButton = document.getElementById("phoneModeButton");
    const searchInput = document.getElementById("searchInput");
    const searchButton = document.getElementById("searchButton");
    const backButton = document.getElementById("backButton");

    if (!nameButton || !phoneButton || !searchInput ||
        !searchButton || !backButton) {

        console.error("Portal HTML elements could not be found.");
        return;
    }

    nameButton.addEventListener("click", () => {
        changeSearchMode("name");
    });

    phoneButton.addEventListener("click", () => {
        changeSearchMode("phone");
    });

    searchInput.addEventListener("input", () => {

        selectedParticipant = null;

        if (searchMode === "name") {
            showNameSuggestions(searchInput.value.trim());
        } else {
            hideSuggestions();
            searchInput.value = searchInput.value
                .replace(/\D/g, "")
                .slice(0, PHONE_LENGTH);
        }
    });

    searchButton.addEventListener("click", performSearch);

    searchInput.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            event.preventDefault();
            performSearch();
        }

    });

    backButton.addEventListener("click", showSearchSection);

    connectToDatabase();
}


/* ---------------------------------------------------------
   5. CONNECT TO ARCGIS WEB MAP AND FEATURE LAYER
--------------------------------------------------------- */

function connectToDatabase() {

    setStatus("Connecting to NECTAR database. Please wait...");

    if (typeof require !== "function") {
        setStatus(
            "ArcGIS API could not be loaded. Please check the page configuration."
        );
        return;
    }

    require(
        [
            "esri/WebMap"
        ],

        async function(WebMap) {

            try {

                const webMap = new WebMap({
                    portalItem: {
                        id: WEBMAP_ITEM_ID
                    }
                });

                await webMap.load();

                const layers = webMap.allLayers.toArray();

                const featureLayers = layers.filter(layer =>
                    layer.type === "feature"
                );

                if (featureLayers.length === 0) {
                    throw new Error(
                        "No Feature Layer was found in the supplied Web Map."
                    );
                }

                // Select the first queryable Feature Layer
                let connectedLayer = null;

                for (const layer of featureLayers) {

                    try {

                        await layer.load();

                        if (
                            layer.capabilities &&
                            layer.capabilities.query &&
                            layer.capabilities.query.supportsStatistics !== undefined
                        ) {
                            connectedLayer = layer;
                            break;
                        }

                        // Also allow a layer with a query method
                        if (typeof layer.queryFeatures === "function") {
                            connectedLayer = layer;
                            break;
                        }

                    } catch (layerError) {
                        console.warn(
                            "Could not load layer:",
                            layer.title,
                            layerError
                        );
                    }

                }

                if (!connectedLayer) {
                    throw new Error(
                        "The Feature Layer could not be loaded or queried."
                    );
                }

                participantLayer = connectedLayer;

                detectFields();

                setStatus(
                    "Database connected successfully. You may now search."
                );

                console.log(
                    "NECTAR database connected:",
                    participantLayer.title
                );

                console.log("Detected field mapping:", fieldMap);

            } catch (error) {

                console.error("Database connection error:", error);

                setStatus(
                    "Unable to connect to the participant database. " +
                    "Please check the Web Map, layer permissions and connection."
                );

            }

        }

    );

}


/* ---------------------------------------------------------
   6. AUTOMATIC FIELD DETECTION
--------------------------------------------------------- */

function normalizeFieldName(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

}


function detectFields() {

    const availableFields = participantLayer.fields || [];

    function findField(candidates) {

        for (const candidate of candidates) {

            const target = normalizeFieldName(candidate);

            const match = availableFields.find(field => {

                return (
                    normalizeFieldName(field.name) === target ||
                    normalizeFieldName(field.alias) === target
                );

            });

            if (match) {
                return match.name;
            }

        }

        return null;
    }


    Object.keys(FIELD_CANDIDATES).forEach(key => {

        fieldMap[key] = findField(FIELD_CANDIDATES[key]);

    });


    const requiredFields = ["name", "phone"];

    const missingFields = requiredFields.filter(key => !fieldMap[key]);

    if (missingFields.length > 0) {

        throw new Error(
            "Required fields could not be identified: " +
            missingFields.join(", ") +
            ". Please check the actual Feature Layer field names."
        );

    }

}


/* ---------------------------------------------------------
   7. CHANGE SEARCH MODE
--------------------------------------------------------- */

function changeSearchMode(mode) {

    searchMode = mode;

    selectedParticipant = null;

    const nameButton = document.getElementById("nameModeButton");
    const phoneButton = document.getElementById("phoneModeButton");

    const searchInput = document.getElementById("searchInput");
    const searchLabel = document.getElementById("searchLabel");
    const helperText = document.getElementById("helperText");

    searchInput.value = "";

    hideSuggestions();

    if (mode === "name") {

        nameButton.classList.add("active");
        phoneButton.classList.remove("active");

        nameButton.setAttribute("aria-pressed", "true");
        phoneButton.setAttribute("aria-pressed", "false");

        searchLabel.textContent = "Enter Participant Name";

        searchInput.placeholder =
            "Enter your first name or full name";

        searchInput.setAttribute("inputmode", "text");

        helperText.textContent =
            "You can search using your first name or full name.";

    } else {

        phoneButton.classList.add("active");
        nameButton.classList.remove("active");

        phoneButton.setAttribute("aria-pressed", "true");
        nameButton.setAttribute("aria-pressed", "false");

        searchLabel.textContent = "Enter 10-Digit Phone Number";

        searchInput.placeholder =
            "Enter your 10-digit registered phone number";

        searchInput.setAttribute("inputmode", "numeric");

        helperText.textContent =
            "Please enter exactly 10 digits.";

    }

    setStatus("");

}


/* ---------------------------------------------------------
   8. NAME SUGGESTIONS
--------------------------------------------------------- */

let suggestionTimer = null;

async function showNameSuggestions(searchText) {

    hideSuggestions();

    if (!participantLayer || !fieldMap.name) {
        return;
    }

    if (searchText.length < 1) {
        return;
    }

    clearTimeout(suggestionTimer);

    suggestionTimer = setTimeout(async () => {

        const requestId = ++searchRequestNumber;

        try {

            const nameField = fieldMap.name;

            const safeText = searchText.replace(/'/g, "''");

            const query = participantLayer.createQuery();

            query.where =
                `UPPER(${nameField}) LIKE '${safeText.toUpperCase()}%'`;

            query.outFields = [
                nameField,
                participantLayer.objectIdField
            ];

            query.returnGeometry = false;

            query.orderByFields = [nameField + " ASC"];

            query.num = MAX_SUGGESTIONS;

            const result = await participantLayer.queryFeatures(query);

            if (requestId !== searchRequestNumber) {
                return;
            }

            displaySuggestions(result.features);

        } catch (error) {

            console.error("Name suggestion error:", error);

            setStatus(
                "Unable to retrieve name suggestions. Please try again."
            );

        }

    }, 250);

}


/* ---------------------------------------------------------
   9. DISPLAY NAME SUGGESTIONS
--------------------------------------------------------- */

function displaySuggestions(features) {

    const panel = document.getElementById("suggestionPanel");
    const list = document.getElementById("suggestions");
    const title = document.getElementById("suggestionTitle");
    const count = document.getElementById("suggestionCount");

    list.innerHTML = "";

    if (!features || features.length === 0) {

        hideSuggestions();
        return;

    }

    title.textContent = "Matching Participants";

    count.textContent = features.length + " found";

    features.forEach(feature => {

        const name = feature.attributes[fieldMap.name];

        const suggestion = document.createElement("button");

        suggestion.type = "button";
        suggestion.className = "suggestion-item";
        suggestion.textContent = name || "Unnamed Participant";

        suggestion.addEventListener("click", () => {

            selectedParticipant = feature;

            document.getElementById("searchInput").value = name || "";

            hideSuggestions();

            setStatus(
                "Participant selected. Click Search to view details."
            );

        });

        list.appendChild(suggestion);

    });

    panel.hidden = false;

}


function hideSuggestions() {

    const panel = document.getElementById("suggestionPanel");

    if (panel) {
        panel.hidden = true;
    }

}


/* ---------------------------------------------------------
   10. SEARCH BUTTON FUNCTION
--------------------------------------------------------- */

async function performSearch() {

    if (!participantLayer) {

        setStatus("Database is not connected. Please wait or try again.");

        return;
    }

    const searchInput = document.getElementById("searchInput");

    const searchValue = searchInput.value.trim();

    hideSuggestions();

    selectedParticipant = null;

    if (!searchValue) {

        setStatus("Please enter your name or phone number.");

        return;
    }

    if (searchMode === "phone") {

        await searchByPhone(searchValue);

    } else {

        await searchByName(searchValue);

    }

}


/* ---------------------------------------------------------
   11. SEARCH BY NAME
--------------------------------------------------------- */

async function searchByName(searchValue) {

    const nameField = fieldMap.name;

    const safeText = searchValue.replace(/'/g, "''");

    setStatus("Searching participant records...");

    try {

        const query = participantLayer.createQuery();

        query.where =
            `UPPER(${nameField}) LIKE '${safeText.toUpperCase()}%'`;

        query.outFields = ["*"];

        query.returnGeometry = false;

        query.num = 50;

        query.orderByFields = [nameField + " ASC"];

        const result = await participantLayer.queryFeatures(query);

        if (!result.features.length) {

            setStatus(
                "No participant found. Please check the name and try again."
            );

            return;
        }

        if (result.features.length > 1) {

            displaySuggestions(result.features.slice(0, MAX_SUGGESTIONS));

            setStatus(
                "Multiple participants found. Please select the correct name from the suggestions."
            );

            return;
        }

        displayParticipantDetails(result.features[0]);

    } catch (error) {

        console.error("Name search error:", error);

        setStatus(
            "An error occurred while searching. Please try again."
        );

    }

}


/* ---------------------------------------------------------
   12. SEARCH BY PHONE NUMBER
--------------------------------------------------------- */

async function searchByPhone(phoneNumber) {

    if (!/^\d{10}$/.test(phoneNumber)) {

        setStatus("Please enter a valid 10-digit phone number.");

        return;
    }

    const phoneField = fieldMap.phone;

    setStatus("Searching participant records...");

    try {

        const phoneFieldInfo = participantLayer.fields.find(
            field => field.name === phoneField
        );

        const isNumericField =
            phoneFieldInfo &&
            (
                phoneFieldInfo.type === "double" ||
                phoneFieldInfo.type === "integer" ||
                phoneFieldInfo.type === "single" ||
                phoneFieldInfo.type === "small-integer"
            );

        const query = participantLayer.createQuery();

        query.where = isNumericField
            ? `${phoneField} = ${Number(phoneNumber)}`
            : `${phoneField} = '${phoneNumber}'`;

        query.outFields = ["*"];

        query.returnGeometry = false;

        query.num = 2;

        const result = await participantLayer.queryFeatures(query);

        if (!result.features.length) {

            setStatus(
                "No participant found with this phone number. " +
                "Please check the number and try again."
            );

            return;
        }

        if (result.features.length > 1) {

            setStatus(
                "More than one record matches this phone number. " +
                "Please contact the Event Coordination Team."
            );

            return;
        }

        displayParticipantDetails(result.features[0]);

    } catch (error) {

        console.error("Phone search error:", error);

        setStatus(
            "Unable to search using this phone number. Please try again."
        );

    }

}


/* ---------------------------------------------------------
   13. DISPLAY PARTICIPANT DETAILS
--------------------------------------------------------- */

function displayParticipantDetails(feature) {

    const attributes = feature.attributes;

    const fields = [

        {
            label: "Name",
            key: "name"
        },

        {
            label: "Affiliation",
            key: "affiliation"
        },

        {
            label: "Arrival date and time",
            key: "arrivalDateTime"
        },

        {
            label: "Arrival Destination",
            key: "arrivalDestination"
        },

        {
            label: "Hotel accommodation",
            key: "hotel"
        },

        {
            label: "Check-in date",
            key: "checkIn"
        },

        {
            label: "Check-out date",
            key: "checkOut"
        },

        {
            label: "Departure date and time",
            key: "departureDateTime"
        },

        {
            label: "Drop Location (For Departure)",
            key: "dropLocation"
        },

        {
            label: "Liaison Officer",
            key: "liaisonOfficer"
        },

        {
            label: "Liaison Officer Contact",
            key: "liaisonContact"
        }

    ];


    const recordCard = document.getElementById("recordCard");

    recordCard.innerHTML = "";


    const recordTop = document.createElement("div");

    recordTop.className = "record-top";

    const heading = document.createElement("h3");

    heading.textContent = "Participant Information";

    recordTop.appendChild(heading);

    recordCard.appendChild(recordTop);


    const fieldGrid = document.createElement("div");

    fieldGrid.className = "field-grid";


    fields.forEach(item => {

        const fieldItem = document.createElement("div");

        fieldItem.className = "field-item";

        const fieldName = document.createElement("div");

        fieldName.className = "field-name";

        fieldName.textContent = item.label;


        const fieldValue = document.createElement("div");

        fieldValue.className = "field-value";


        const actualField = fieldMap[item.key];

        let value = actualField
            ? attributes[actualField]
            : null;


        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {

            value = "Data not available";

        } else {

            value = formatFieldValue(value, actualField);

        }


        fieldValue.textContent = value;

        fieldItem.appendChild(fieldName);
        fieldItem.appendChild(fieldValue);

        fieldGrid.appendChild(fieldItem);

    });


    recordCard.appendChild(fieldGrid);


    document.getElementById("searchSection").hidden = true;

    document.getElementById("detailsSection").hidden = false;

    setStatus("");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   14. FORMAT DATE AND OTHER VALUES
--------------------------------------------------------- */

function formatFieldValue(value, fieldName) {

    if (value === null || value === undefined) {
        return "Data not available";
    }

    const fieldInfo = participantLayer.fields.find(
        field => field.name === fieldName
    );

    // ArcGIS date fields are stored as milliseconds
    if (
        fieldInfo &&
        fieldInfo.type === "date" &&
        !isNaN(Number(value))
    ) {

        const date = new Date(Number(value));

        if (isNaN(date.getTime())) {
            return "Data not available";
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });

    }

    return String(value);

}


/* ---------------------------------------------------------
   15. BACK TO SEARCH
--------------------------------------------------------- */

function showSearchSection() {

    document.getElementById("detailsSection").hidden = true;

    document.getElementById("searchSection").hidden = false;

    document.getElementById("searchInput").value = "";

    selectedParticipant = null;

    hideSuggestions();

    setStatus("");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   16. STATUS MESSAGE
--------------------------------------------------------- */

function setStatus(message) {

    const status = document.getElementById("status");

    if (status) {
        status.textContent = message;
    }

}


/* ---------------------------------------------------------
   17. START PORTAL
--------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener("DOMContentLoaded", initializePortal);

} else {

    initializePortal();

}
