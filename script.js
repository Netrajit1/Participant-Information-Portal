
/* =========================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   ArcGIS Feature Layer Connection and Search
   ArcGIS JavaScript API 4.30
========================================================= */


/* ---------------- CONFIGURATION ---------------- */

const CONFIG = {
    serviceUrl:
        "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer/0",

    suggestionsLimit: 30,

    minimumNameLength: 2,

    connectionTimeout: 20000
};


/* ---------------- USER INTERFACE ---------------- */

const ui = {
    nameMode: document.getElementById("nameMode"),
    phoneMode: document.getElementById("phoneMode"),

    searchInput: document.getElementById("searchInput"),
    searchLabel: document.getElementById("searchLabel"),
    helperText: document.getElementById("helperText"),

    status: document.getElementById("status"),

    suggestionPanel: document.getElementById("suggestionPanel"),
    suggestionTitle: document.getElementById("suggestionTitle"),
    suggestionCount: document.getElementById("suggestionCount"),
    suggestions: document.getElementById("suggestions"),

    detailsSection: document.getElementById("detailsSection"),
    backButton: document.getElementById("backButton"),
    recordCard: document.getElementById("recordCard")
};


/* ---------------- GLOBAL VARIABLES ---------------- */

let featureLayer = null;
let objectIdField = null;

let currentMode = "phone";
let searchTimer = null;
let isSearching = false;


/* ---------------- FIELD CANDIDATES ---------------- */

/*
   The script checks field names and aliases automatically.

   If your actual ArcGIS field names differ from these
   candidates, update the candidate lists after checking
   the Feature Layer fields.
*/

const FIELD_CANDIDATES = {

    name: [
        "Name",
        "Participant_Name",
        "ParticipantName",
        "Delegate_Name",
        "Student_Name",
        "Full_Name",
        "Name_of_Participant"
    ],

    affiliation: [
        "Affiliation",
        "Organisation",
        "Organization",
        "Institution",
        "College",
        "University"
    ],

    contact: [
        "Contact_Number",
        "ContactNumber",
        "Mobile",
        "Mobile_No",
        "Mobile_Number",
        "Phone",
        "Phone_Number",
        "Contact",
        "PhoneNo"
    ],

    arrival: [
        "Arrival_Date_Time",
        "ArrivalDateTime",
        "Arrival_Date",
        "Arrival"
    ],

    arrivalDestination: [
        "Arrival_Destination",
        "ArrivalDestination",
        "Arrival_Location",
        "Destination"
    ],

    hotel: [
        "Hotel_Accommodation",
        "Hotel",
        "Accommodation",
        "Hotel_Name",
        "Accommodation_Name"
    ],

    checkIn: [
        "Check_In_Date",
        "CheckInDate",
        "Check_In",
        "Checkin"
    ],

    checkOut: [
        "Check_Out_Date",
        "CheckOutDate",
        "Check_Out",
        "Checkout"
    ],

    departure: [
        "Departure_Date_Time",
        "DepartureDateTime",
        "Departure_Date",
        "Departure"
    ],

    dropLocation: [
        "Drop_Location_For_Departure",
        "Drop_Location",
        "DropLocation",
        "Departure_Drop_Location"
    ],

    liaisonOfficer: [
        "Liaison_Officer",
        "LiaisonOfficer",
        "Officer_Name",
        "Liaison_Name"
    ],

    liaisonContact: [
        "Liaison_Officer_Contact",
        "Liaison_Contact",
        "LiaisonOfficerContact",
        "Officer_Contact"
    ]

};


/* ---------------- DISPLAY FIELD LABELS ---------------- */

const DISPLAY_FIELDS = [

    {
        key: "name",
        label: "Name"
    },

    {
        key: "affiliation",
        label: "Affiliation"
    },

    {
        key: "contact",
        label: "Contact number"
    },

    {
        key: "arrival",
        label: "Arrival date and time"
    },

    {
        key: "arrivalDestination",
        label: "Arrival Destination"
    },

    {
        key: "hotel",
        label: "Hotel accommodation"
    },

    {
        key: "checkIn",
        label: "Check-in date"
    },

    {
        key: "checkOut",
        label: "Check-out date"
    },

    {
        key: "departure",
        label: "Departure date and time"
    },

    {
        key: "dropLocation",
        label: "Drop Location (For Departure)"
    },

    {
        key: "liaisonOfficer",
        label: "Liaison Officer"
    },

    {
        key: "liaisonContact",
        label: "Liaison Officer Contact"
    }

];


/* ---------------- FIELD MAPPING ---------------- */

let FIELD_MAP = {};


function normalizeFieldName(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

}


function detectField(candidates, fields) {

    const normalizedCandidates = candidates.map(
        normalizeFieldName
    );

    for (const candidate of normalizedCandidates) {

        const match = fields.find(field => {

            return (
                normalizeFieldName(field.name) === candidate ||
                normalizeFieldName(field.alias) === candidate
            );

        });

        if (match) {
            return match.name;
        }

    }

    return null;

}


function detectAllFields(fields) {

    FIELD_MAP = {};

    for (const key in FIELD_CANDIDATES) {

        FIELD_MAP[key] = detectField(
            FIELD_CANDIDATES[key],
            fields
        );

    }

    console.log("NECTAR detected field mapping:", FIELD_MAP);

}


/* ---------------- STATUS MESSAGE ---------------- */

function showStatus(message, type = "") {

    ui.status.textContent = message;

    ui.status.className = "status";

    if (type) {
        ui.status.classList.add(type);
    }

}


/* ---------------- TIMEOUT HANDLER ---------------- */

function withTimeout(promise, milliseconds) {

    return Promise.race([

        promise,

        new Promise((resolve, reject) => {

            setTimeout(() => {

                reject(
                    new Error(
                        "Connection timed out. Please check the Feature Layer availability and permissions."
                    )
                );

            }, milliseconds);

        })

    ]);

}


/* ---------------- CONNECT TO ARCGIS ---------------- */

function connectToFeatureLayer() {

    showStatus("Connecting to NECTAR database. Please wait...");

    require(
        ["esri/layers/FeatureLayer"],

        async function (FeatureLayer) {

            try {

                featureLayer = new FeatureLayer({

                    url: CONFIG.serviceUrl,

                    outFields: ["*"]

                });


                // Load the actual Feature Layer
                await withTimeout(
                    featureLayer.load(),
                    CONFIG.connectionTimeout
                );


                // Detect Object ID field
                objectIdField = featureLayer.objectIdField;

                if (!objectIdField) {

                    throw new Error(
                        "Object ID field was not found in the Feature Layer."
                    );

                }


                // Detect participant fields
                detectAllFields(featureLayer.fields);


                // Check mandatory search fields
                if (!FIELD_MAP.name) {

                    throw new Error(
                        "Participant Name field was not detected. Please check the actual field names in ArcGIS."
                    );

                }

                if (!FIELD_MAP.contact) {

                    throw new Error(
                        "Contact Number field was not detected. Please check the actual field names in ArcGIS."
                    );

                }


                console.log("Feature Layer connected successfully.");

                console.log("Layer:", featureLayer.title);

                console.log("Object ID field:", objectIdField);


                showStatus(
                    "Connected successfully. You can now search for participant details.",
                    "success"
                );

            }

            catch (error) {

                console.error("ArcGIS connection error:", error);

                featureLayer = null;

                showStatus(
                    "Database connection failed: " + error.message,
                    "error"
                );

            }

        },

        function (error) {

            console.error("ArcGIS API loading error:", error);

            showStatus(
                "Unable to load ArcGIS API. Please check your internet connection.",
                "error"
            );

        }

    );

}


/* ---------------- SQL FIELD HELPER ---------------- */

function escapeSQL(value) {

    return String(value).replace(/'/g, "''");

}


/* ---------------- NORMALIZE PHONE NUMBER ---------------- */

function normalizePhone(value) {

    return String(value || "").replace(/\D/g, "");

}


/* ---------------- CLEAR SEARCH RESULTS ---------------- */

function clearResults() {

    ui.suggestionPanel.hidden = true;

    ui.detailsSection.hidden = true;

    ui.suggestions.replaceChildren();

    ui.recordCard.replaceChildren();

    ui.suggestionCount.textContent = "";

}


/* ---------------- SEARCH BY NAME ---------------- */

async function searchByName(searchValue) {

    if (!featureLayer) {

        showStatus(
            "Database is not connected. Please check the connection message above.",
            "error"
        );

        return;

    }


    if (!FIELD_MAP.name) {

        showStatus(
            "Participant Name field is not available.",
            "error"
        );

        return;

    }


    const searchText = escapeSQL(searchValue.trim());

    const nameField = FIELD_MAP.name;

    const query = featureLayer.createQuery();

    query.where =
        "UPPER(" + nameField + ") LIKE UPPER('" +
        searchText + "%')";

    query.outFields = [
        objectIdField,
        nameField
    ];

    query.returnGeometry = false;

    query.orderByFields = [
        nameField + " ASC"
    ];

    query.num = CONFIG.suggestionsLimit;


    try {

        isSearching = true;

        showStatus("Searching participant records...");

        const result = await withTimeout(
            featureLayer.queryFeatures(query),
            CONFIG.connectionTimeout
        );


        const features = result.features || [];


        if (features.length === 0) {

            showStatus(
                "No participant found. Please check the spelling.",
                "error"
            );

            clearResults();

            return;

        }


        displaySuggestions(features);

        showStatus(
            features.length + " matching participant(s) found.",
            "success"
        );

    }

    catch (error) {

        console.error("Name search error:", error);

        showStatus(
            "Unable to search participant records: " + error.message,
            "error"
        );

    }

    finally {

        isSearching = false;

    }

}


/* ---------------- SEARCH BY PHONE ---------------- */

async function searchByPhone(searchValue) {

    if (!featureLayer) {

        showStatus(
            "Database is not connected. Please check the connection message above.",
            "error"
        );

        return;

    }


    const phoneField = FIELD_MAP.contact;

    if (!phoneField) {

        showStatus(
            "Contact Number field was not detected.",
            "error"
        );

        return;

    }


    const phone = normalizePhone(searchValue);


    if (phone.length !== 10) {

        showStatus(
            "Please enter a valid 10-digit mobile number.",
            "error"
        );

        return;

    }


    const fieldDefinition = featureLayer.fields.find(
        field => field.name === phoneField
    );

    const isNumeric =
        fieldDefinition &&
        ["integer", "small-integer", "double", "single"].includes(
            fieldDefinition.type
        );


    const query = featureLayer.createQuery();


    /*
       This search expects the stored phone number to be
       a clean 10-digit value, without +91, spaces or hyphens.
    */

    if (isNumeric) {

        query.where = phoneField + " = " + Number(phone);

    }

    else {

        query.where =
            phoneField + " = '" + escapeSQL(phone) + "'";

    }


    query.outFields = [
        objectIdField,
        FIELD_MAP.name,
        phoneField
    ].filter(Boolean);

    query.returnGeometry = false;

    query.num = 100;


    try {

        isSearching = true;

        showStatus("Searching using contact number...");


        const result = await withTimeout(
            featureLayer.queryFeatures(query),
            CONFIG.connectionTimeout
        );


        const features = (result.features || []).filter(feature => {

            return normalizePhone(
                feature.attributes[phoneField]
            ) === phone;

        });


        if (features.length === 0) {

            showStatus(
                "No participant found with this contact number. Please try searching by name.",
                "error"
            );

            clearResults();

            return;

        }


        if (features.length === 1) {

            await showParticipantDetails(
                features[0].attributes[objectIdField]
            );

        }

        else {

            displaySuggestions(features);

            showStatus(
                "Multiple records found. Please select your name.",
                "success"
            );

        }

    }

    catch (error) {

        console.error("Phone search error:", error);

        showStatus(
            "Unable to search using this contact number: " + error.message,
            "error"
        );

    }

    finally {

        isSearching = false;

    }

}


/* ---------------- DISPLAY NAME SUGGESTIONS ---------------- */

function displaySuggestions(features) {

    ui.suggestions.replaceChildren();

    ui.suggestionPanel.hidden = false;

    ui.detailsSection.hidden = true;

    ui.suggestionTitle.textContent = "Matching Participants";

    ui.suggestionCount.textContent =
        features.length + " found";


    features.forEach(feature => {

        const attributes = feature.attributes;

        const objectId = attributes[objectIdField];

        const participantName =
            attributes[FIELD_MAP.name] || "Name not available";


        const button = document.createElement("button");

        button.type = "button";

        button.className = "suggestion-item";

        button.textContent = participantName;


        button.addEventListener("click", function () {

            showParticipantDetails(objectId);

        });


        ui.suggestions.appendChild(button);

    });

}


/* ---------------- GET SELECTED PARTICIPANT ---------------- */

async function showParticipantDetails(objectId) {

    if (!featureLayer) {

        showStatus(
            "Database connection is not available.",
            "error"
        );

        return;

    }


    try {

        showStatus("Retrieving participant details. Please wait...");

        ui.suggestionPanel.hidden = true;


        const query = featureLayer.createQuery();

        query.objectIds = [objectId];

        query.outFields = ["*"];

        query.returnGeometry = false;


        const result = await withTimeout(
            featureLayer.queryFeatures(query),
            CONFIG.connectionTimeout
        );


        if (!result.features || result.features.length === 0) {

            throw new Error(
                "Participant record could not be retrieved."
            );

        }


        const attributes = result.features[0].attributes;

        displayParticipantRecord(attributes);


        ui.detailsSection.hidden = false;

        ui.suggestionPanel.hidden = true;


        showStatus(
            "Participant details retrieved successfully.",
            "success"
        );


        ui.detailsSection.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

    }

    catch (error) {

        console.error("Record retrieval error:", error);

        showStatus(
            "Unable to retrieve participant details: " + error.message,
            "error"
        );

    }

}


/* ---------------- FORMAT FIELD VALUES ---------------- */

function formatValue(value, fieldName) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {

        return "Data not available";

    }


    // Format ArcGIS date fields
    const fieldDefinition = featureLayer.fields.find(
        field => field.name === fieldName
    );


    if (
        fieldDefinition &&
        fieldDefinition.type === "date"
    ) {

        const date = new Date(value);

        if (isNaN(date.getTime())) {

            return "Data not available";

        }

        return date.toLocaleString("en-IN", {

            day: "2-digit",

            month: "short",

            year: "numeric",

            hour: "2-digit",

            minute: "2-digit"

        });

    }


    return String(value);

}


/* ---------------- DISPLAY PARTICIPANT RECORD ---------------- */

function displayParticipantRecord(attributes) {

    ui.recordCard.replaceChildren();


    const recordTop = document.createElement("div");

    recordTop.className = "record-top";


    const heading = document.createElement("h3");

    heading.textContent =
        attributes[FIELD_MAP.name] || "Participant Details";


    recordTop.appendChild(heading);

    ui.recordCard.appendChild(recordTop);


    const fieldGrid = document.createElement("div");

    fieldGrid.className = "field-grid";


    DISPLAY_FIELDS.forEach(item => {

        const fieldName = FIELD_MAP[item.key];

        const rawValue = fieldName
            ? attributes[fieldName]
            : null;

        const value = fieldName
            ? formatValue(rawValue, fieldName)
            : "Data not available";


        const fieldItem = document.createElement("div");

        fieldItem.className = "field-item";


        const label = document.createElement("div");

        label.className = "field-name";

        label.textContent = item.label;


        const valueElement = document.createElement("div");

        valueElement.className = "field-value";

        valueElement.textContent = value;


        fieldItem.appendChild(label);

        fieldItem.appendChild(valueElement);

        fieldGrid.appendChild(fieldItem);

    });


    ui.recordCard.appendChild(fieldGrid);

}


/* ---------------- CHANGE SEARCH MODE ---------------- */

function setMode(mode) {

    const isPhone = mode === "phone";

    currentMode = mode;


    ui.nameMode.classList.toggle("active", !isPhone);

    ui.phoneMode.classList.toggle("active", isPhone);


    ui.nameMode.setAttribute(
        "aria-pressed",
        String(!isPhone)
    );

    ui.phoneMode.setAttribute(
        "aria-pressed",
        String(isPhone)
    );


    // Switch keyboard
    ui.searchInput.setAttribute(
        "inputmode",
        isPhone ? "numeric" : "text"
    );


    // Clear old search
    ui.searchInput.value = "";

    clearResults();


    // Change instructions
    ui.searchLabel.textContent = isPhone
        ? "Search by Contact Number"
        : "Search by Participant Name";


    ui.searchInput.placeholder = isPhone
        ? "Enter your 10-digit mobile number"
        : "Enter participant name";


    ui.helperText.textContent = isPhone
        ? "Please enter your registered 10-digit mobile number."
        : "Enter the participant's name to find their details.";


    showStatus("");


    // Refresh keyboard
    if (document.activeElement === ui.searchInput) {

        ui.searchInput.blur();

        ui.searchInput.focus();

    }

}


/* ---------------- START SEARCH ---------------- */

async function startSearch() {

    const value = ui.searchInput.value.trim();


    if (!value) {

        showStatus(
            currentMode === "phone"
                ? "Please enter your contact number."
                : "Please enter a participant name.",
            "error"
        );

        return;

    }


    if (currentMode === "phone") {

        await searchByPhone(value);

    }

    else {

        if (value.length < CONFIG.minimumNameLength) {

            showStatus(
                "Please enter at least 2 characters.",
                "error"
            );

            return;

        }

        await searchByName(value);

    }

}


/* ---------------- SEARCH INPUT EVENTS ---------------- */

ui.searchInput.addEventListener("input", function () {

    clearTimeout(searchTimer);

    clearResults();


    const value = this.value.trim();


    if (!value) {

        showStatus("");

        return;

    }


    if (currentMode === "phone") {

        // Search only after all 10 digits are entered
        if (normalizePhone(value).length === 10) {

            searchTimer = setTimeout(
                startSearch,
                300
            );

        }

        else {

            showStatus(
                "Enter all 10 digits of your mobile number."
            );

        }

    }

    else {

        if (value.length >= CONFIG.minimumNameLength) {

            searchTimer = setTimeout(
                startSearch,
                400
            );

        }

    }

});


/* ---------------- KEYBOARD EVENTS ---------------- */

ui.searchInput.addEventListener("keydown", function (event) {

    if (event.key === "Enter") {

        event.preventDefault();

        clearTimeout(searchTimer);

        startSearch();

    }

});


/* ---------------- BUTTON EVENTS ---------------- */

ui.nameMode.addEventListener("click", function () {

    setMode("name");

});


ui.phoneMode.addEventListener("click", function () {

    setMode("phone");

});


ui.backButton.addEventListener("click", function () {

    ui.detailsSection.hidden = true;

    ui.searchInput.value = "";

    showStatus("");

    ui.searchInput.focus();

});


/* ---------------- INITIALIZE PORTAL ---------------- */

document.addEventListener("DOMContentLoaded", function () {

    setMode("phone");

    connectToFeatureLayer();

});
