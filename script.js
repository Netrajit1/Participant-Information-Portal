
/* =========================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   Main JavaScript: script.js
   ArcGIS Enterprise 11.1
========================================================= */


/* ---------------------------------------------------------
   1. FEATURE LAYER CONFIGURATION
--------------------------------------------------------- */

const FEATURE_LAYER_URL =
    "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer/0";

const MAX_SUGGESTIONS = 10;

let participantLayer = null;
let fieldMap = {};
let selectedParticipant = null;
let searchMode = "name";
let suggestionTimer = null;
let searchRequestNumber = 0;


/* ---------------------------------------------------------
   2. FIELD NAME CANDIDATES

   The script checks field names and aliases.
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
   3. INITIALIZE PORTAL
--------------------------------------------------------- */

function initializePortal() {

    const nameButton = document.getElementById("nameModeButton");
    const phoneButton = document.getElementById("phoneModeButton");
    const searchInput = document.getElementById("searchInput");
    const searchButton = document.getElementById("searchButton");
    const backButton = document.getElementById("backButton");

    if (
        !nameButton ||
        !phoneButton ||
        !searchInput ||
        !searchButton ||
        !backButton
    ) {
        console.error("Required HTML elements are missing.");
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
                .slice(0, 10);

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
   4. CONNECT DIRECTLY TO FEATURE LAYER
--------------------------------------------------------- */

function connectToDatabase() {

    setStatus("Connecting to NECTAR database. Please wait...");

    if (typeof require !== "function") {

        setStatus("ArcGIS API could not be loaded.");

        console.error("ArcGIS require() is unavailable.");

        return;
    }

    require(
        [
            "esri/config",
            "esri/layers/FeatureLayer"
        ],

        async function(esriConfig, FeatureLayer) {

            try {

                esriConfig.portalUrl =
                    "https://pims.nectar.org.in/portal";

                participantLayer = new FeatureLayer({

                    url: FEATURE_LAYER_URL,

                    outFields: ["*"]

                });

                await participantLayer.load();

                console.log("Feature Layer connected.");
                console.log("Layer title:", participantLayer.title);
                console.log("Layer URL:", participantLayer.url);
                console.log("Available fields:", participantLayer.fields);

                detectFields();

                setStatus(
                    "Database connected successfully. You may now search."
                );

            } catch (error) {

                participantLayer = null;

                console.error(
                    "NECTAR Feature Layer connection error:",
                    error
                );

                setStatus(
                    "Database connection failed. " + error.message
                );

            }

        },

        function(error) {

            participantLayer = null;

            console.error("ArcGIS module loading error:", error);

            setStatus("Unable to load ArcGIS API.");

        }
    );

}


/* ---------------------------------------------------------
   5. AUTOMATIC FIELD DETECTION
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


    console.log("Detected field mapping:", fieldMap);

    const missing = ["name", "phone"].filter(
        key => !fieldMap[key]
    );

    if (missing.length > 0) {

        throw new Error(
            "Could not identify required fields: " +
            missing.join(", ") +
            ". Check the actual layer field names."
        );

    }

}


/* ---------------------------------------------------------
   6. CHANGE SEARCH MODE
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

    setStatus("");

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

}


/* ---------------------------------------------------------
   7. NAME SUGGESTIONS WHILE TYPING
--------------------------------------------------------- */

async function showNameSuggestions(searchText) {

    hideSuggestions();

    if (!participantLayer || !searchText) {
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

            console.error("Suggestion error:", error);

            setStatus("Unable to retrieve name suggestions.");

        }

    }, 250);

}


/* ---------------------------------------------------------
   8. DISPLAY NAME SUGGESTIONS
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

        suggestion.textContent =
            name || "Unnamed Participant";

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
   9. SEARCH BUTTON
--------------------------------------------------------- */

async function performSearch() {

    if (!participantLayer) {

        setStatus(
            "Database is not connected. Please wait or try again."
        );

        return;
    }

    const searchValue = document
        .getElementById("searchInput")
        .value
        .trim();

    hideSuggestions();

    if (!searchValue) {

        setStatus("Please enter your name or phone number.");

        return;
    }

    // If a name suggestion has been selected,
    // display that exact participant record.

    if (searchMode === "name" && selectedParticipant) {

        displayParticipantDetails(selectedParticipant);

        return;
    }

    if (searchMode === "phone") {

        await searchByPhone(searchValue);

    } else {

        await searchByName(searchValue);

    }

}


/* ---------------------------------------------------------
   10. SEARCH BY NAME
--------------------------------------------------------- */

async function searchByName(searchValue) {

    try {

        setStatus("Searching participant records...");

        const nameField = fieldMap.name;

        const safeText = searchValue.replace(/'/g, "''");

        const query = participantLayer.createQuery();

        query.where =
            `UPPER(${nameField}) LIKE '${safeText.toUpperCase()}%'`;

        query.outFields = ["*"];

        query.returnGeometry = false;

        query.orderByFields = [nameField + " ASC"];

        query.num = 50;

        const result = await participantLayer.queryFeatures(query);

        if (result.features.length === 0) {

            setStatus(
                "No participant found. Please check the name and try again."
            );

            return;
        }

        if (result.features.length > 1) {

            displaySuggestions(
                result.features.slice(0, MAX_SUGGESTIONS)
            );

            setStatus(
                "Multiple participants found. Select the correct name and click Search."
            );

            return;
        }

        displayParticipantDetails(result.features[0]);

    } catch (error) {

        console.error("Name search error:", error);

        setStatus("Error while searching participant records.");

    }

}


/* ---------------------------------------------------------
   11. SEARCH BY PHONE NUMBER
--------------------------------------------------------- */

async function searchByPhone(phoneNumber) {

    if (!/^\d{10}$/.test(phoneNumber)) {

        setStatus("Please enter exactly 10 digits.");

        return;
    }

    try {

        setStatus("Searching participant records...");

        const phoneField = fieldMap.phone;

        const phoneInfo = participantLayer.fields.find(
            field => field.name === phoneField
        );

        const numericTypes = [
            "double",
            "integer",
            "single",
            "small-integer"
        ];

        const isNumeric = phoneInfo &&
            numericTypes.includes(phoneInfo.type);

        const query = participantLayer.createQuery();

        query.where = isNumeric
            ? `${phoneField} = ${Number(phoneNumber)}`
            : `${phoneField} = '${phoneNumber}'`;

        query.outFields = ["*"];

        query.returnGeometry = false;

        query.num = 2;

        const result = await participantLayer.queryFeatures(query);

        if (result.features.length === 0) {

            setStatus(
                "No participant found with this phone number. " +
                "Please check the number and try again."
            );

            return;
        }

        if (result.features.length > 1) {

            setStatus(
                "Multiple records found for this number. " +
                "Please contact the organising team."
            );

            return;
        }

        displayParticipantDetails(result.features[0]);

    } catch (error) {

        console.error("Phone search error:", error);

        setStatus("Unable to search using this phone number.");

    }

}


/* ---------------------------------------------------------
   12. PARTICIPANT DETAILS
--------------------------------------------------------- */

function displayParticipantDetails(feature) {

    const attributes = feature.attributes;

    const fields = [

        { label: "Name", key: "name" },

        { label: "Affiliation", key: "affiliation" },

        { label: "Arrival date and time", key: "arrivalDateTime" },

        { label: "Arrival Destination", key: "arrivalDestination" },

        { label: "Hotel accommodation", key: "hotel" },

        { label: "Check-in date", key: "checkIn" },

        { label: "Check-out date", key: "checkOut" },

        { label: "Departure date and time", key: "departureDateTime" },

        { label: "Drop Location (For Departure)", key: "dropLocation" },

        { label: "Liaison Officer", key: "liaisonOfficer" },

        { label: "Liaison Officer Contact", key: "liaisonContact" }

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
   13. FORMAT DATE VALUES
--------------------------------------------------------- */

function formatFieldValue(value, fieldName) {

    if (value === null || value === undefined) {

        return "Data not available";

    }

    const fieldInfo = participantLayer.fields.find(
        field => field.name === fieldName
    );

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
   14. BACK TO SEARCH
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
   15. STATUS MESSAGE
--------------------------------------------------------- */

function setStatus(message) {

    const status = document.getElementById("status");

    if (status) {

        status.textContent = message;

    }

}


/* ---------------------------------------------------------
   16. START PORTAL
--------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializePortal
    );

} else {

    initializePortal();

}
