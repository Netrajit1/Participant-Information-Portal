
/* =====================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   ArcGIS Enterprise 11.1
   Data source: Hosted Feature Service - Table 0
===================================================== */

const CONFIG = {
    layerUrl:
        "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer/0",

    suggestionsLimit: 30,
    minimumNameLength: 2,
    minimumPhoneLength: 8,
    maximumPhoneLength: 13
};

const FIELD = {
    objectId: "objectid",
    name: "name",
    phone: "contact_number",

    affiliation: "affiliation",
    arrivalDateTime: "arrival_date_and_time",
    arrivalDestination: "arrival_destination",
    hotel: "hotel_accomodation",
    checkIn: "check_in_date",
    checkOut: "check_out_date",
    departureDateTime: "departure_date_and_time",
    dropLocation: "drop_location___for_deparature_",
    liaisonOfficer: "liason_officer",
    liaisonContact: "liason_officer_contact"
};

const DISPLAY_FIELDS = [
    { label: "Name", field: FIELD.name },
    { label: "Affiliation", field: FIELD.affiliation },
    { label: "Arrival date and time", field: FIELD.arrivalDateTime },
    { label: "Arrival Destination", field: FIELD.arrivalDestination },
    { label: "Hotel accommodation", field: FIELD.hotel },
    { label: "Check-in date", field: FIELD.checkIn },
    { label: "Check-out date", field: FIELD.checkOut },
    { label: "Departure date and time", field: FIELD.departureDateTime },
    { label: "Drop Location (For Departure)", field: FIELD.dropLocation },
    { label: "Liaison Officer", field: FIELD.liaisonOfficer },
    { label: "Liaison Officer Contact", field: FIELD.liaisonContact }
];

let esriRequest;
let currentMode = "name";
let selectedParticipant = null;
let suggestionRequestNumber = 0;

const elements = {};

document.addEventListener("DOMContentLoaded", initializePortal);


/* -----------------------------------------------------
   INITIALIZATION
----------------------------------------------------- */

function initializePortal() {

    const requiredIds = [
        "nameModeButton",
        "phoneModeButton",
        "searchInput",
        "searchLabel",
        "helperText",
        "status",
        "suggestionPanel",
        "suggestionTitle",
        "suggestionCount",
        "suggestions",
        "searchButton",
        "searchSection",
        "detailsSection",
        "backButton",
        "recordCard"
    ];

    requiredIds.forEach(id => {
        elements[id] = document.getElementById(id);
    });

    const missing = requiredIds.filter(id => !elements[id]);

    if (missing.length > 0) {
        console.error(
            "Portal initialization failed. Missing HTML IDs:",
            missing
        );
        return;
    }

    elements.nameModeButton.addEventListener(
        "click",
        () => setMode("name")
    );

    elements.phoneModeButton.addEventListener(
        "click",
        () => setMode("phone")
    );

    elements.searchInput.addEventListener(
        "input",
        handleInput
    );

    elements.searchButton.addEventListener(
        "click",
        searchParticipant
    );

    elements.backButton.addEventListener(
        "click",
        returnToSearch
    );

    setMode("name");

    // ArcGIS JavaScript API must be loaded in index.html

    if (typeof require !== "function") {
        showStatus(
            "ArcGIS API could not be loaded. Please refresh the page.",
            "error"
        );

        console.error("ArcGIS require() is unavailable.");
        return;
    }

    require(
        ["esri/request"],

        function (request) {
            esriRequest = request;

            showStatus(
                "Enter your name or contact number to find your details.",
                "info"
            );
        },

        function (error) {
            console.error("ArcGIS API loading error:", error);

            showStatus(
                "Unable to load the ArcGIS service. Please try again later.",
                "error"
            );
        }
    );
}


/* -----------------------------------------------------
   SEARCH MODE
----------------------------------------------------- */

function setMode(mode) {

    currentMode = mode;
    selectedParticipant = null;

    // Invalidate previous name suggestion requests
    suggestionRequestNumber++;

    elements.searchInput.value = "";
    elements.suggestions.innerHTML = "";
    elements.suggestionPanel.hidden = true;
    elements.searchButton.disabled = false;

    elements.nameModeButton.classList.toggle(
        "active",
        mode === "name"
    );

    elements.phoneModeButton.classList.toggle(
        "active",
        mode === "phone"
    );

    if (mode === "name") {

        elements.searchLabel.textContent = "Participant Name";

        elements.searchInput.placeholder =
            "Enter participant name";

        elements.searchInput.type = "text";
        elements.searchInput.inputMode = "text";
        elements.searchInput.removeAttribute("maxlength");

        elements.helperText.textContent =
            "Enter at least 2 letters and select your name from the suggestions.";

        elements.suggestionTitle.textContent =
            "Participant Suggestions";

    } else {

        elements.searchLabel.textContent = "Contact Number";

        elements.searchInput.placeholder =
            "Enter 8–13 digit contact number";

        elements.searchInput.type = "tel";
        elements.searchInput.inputMode = "numeric";

        elements.searchInput.maxLength =
            CONFIG.maximumPhoneLength;

        elements.helperText.textContent =
            "Enter 8 to 13 digits of your registered contact number, including country code if applicable.";

        elements.suggestionTitle.textContent =
            "Search Result";
    }

    showStatus(
        "Enter your details to continue.",
        "info"
    );
}


/* -----------------------------------------------------
   INPUT HANDLING
----------------------------------------------------- */

function handleInput() {

    selectedParticipant = null;

    const value = elements.searchInput.value.trim();

    elements.suggestions.innerHTML = "";
    elements.suggestionPanel.hidden = true;

    if (currentMode === "name") {

        if (value.length < CONFIG.minimumNameLength) {

            showStatus(
                "Please enter at least 2 letters.",
                "info"
            );

            return;
        }

        findNameSuggestions(value);

        return;
    }

    // Phone search: allow digits only, maximum 13

    const digits = value
        .replace(/\D/g, "")
        .slice(0, CONFIG.maximumPhoneLength);

    if (elements.searchInput.value !== digits) {
        elements.searchInput.value = digits;
    }

    if (digits.length < CONFIG.minimumPhoneLength) {

        showStatus(
            `Please enter at least ${CONFIG.minimumPhoneLength} digits.`,
            "info"
        );

    } else {

        showStatus(
            "Valid number length. Click Search to find your details.",
            "success"
        );
    }
}


/* -----------------------------------------------------
   ARC GIS QUERY
----------------------------------------------------- */

async function queryLayer(queryParameters) {

    if (!esriRequest) {
        throw new Error(
            "ArcGIS service is not ready. Please refresh the page."
        );
    }

    const response = await esriRequest(
        `${CONFIG.layerUrl}/query`,
        {
            query: {
                f: "json",
                returnGeometry: false,
                ...queryParameters
            },

            responseType: "json"
        }
    );

    const data = response.data;

    if (data.error) {
        throw new Error(
            data.error.message || "ArcGIS query failed."
        );
    }

    return data;
}


/* -----------------------------------------------------
   NAME SUGGESTIONS
----------------------------------------------------- */

async function findNameSuggestions(searchText) {

    const requestNumber = ++suggestionRequestNumber;

    showStatus(
        "Searching participant names...",
        "info"
    );

    try {

        const safeText = searchText
            .toUpperCase()
            .replace(/'/g, "''");

        const data = await queryLayer({

            where: `UPPER(${FIELD.name}) LIKE '%${safeText}%'`,

            outFields: `${FIELD.objectId},${FIELD.name}`,

            orderByFields: `${FIELD.name} ASC`,

            resultRecordCount: CONFIG.suggestionsLimit
        });

        // Ignore older requests if the user has typed more text

        if (requestNumber !== suggestionRequestNumber) {
            return;
        }

        const features = data.features || [];

        if (features.length === 0) {

            elements.suggestionPanel.hidden = true;

            showStatus(
                "No matching participant found. Please check the spelling.",
                "warning"
            );

            return;
        }

        renderSuggestions(features);

        showStatus(
            "Select your name from the list, then click Search.",
            "success"
        );

    } catch (error) {

        if (requestNumber !== suggestionRequestNumber) {
            return;
        }

        console.error("Name search error:", error);

        showStatus(
            "Unable to search names. Please try again.",
            "error"
        );
    }
}


/* -----------------------------------------------------
   DISPLAY NAME SUGGESTIONS
----------------------------------------------------- */

function renderSuggestions(features) {

    elements.suggestions.innerHTML = "";

    elements.suggestionCount.textContent =
        `${features.length} found`;

    features.forEach(feature => {

        const attributes = feature.attributes || {};

        const participantName =
            attributes[FIELD.name] || "Name not available";

        const objectId = attributes[FIELD.objectId];

        const button = document.createElement("button");

        button.type = "button";
        button.className = "suggestion-item";
        button.textContent = participantName;

        button.addEventListener("click", () => {

            selectedParticipant = {
                objectId: objectId,
                name: participantName
            };

            elements.searchInput.value = participantName;

            document.querySelectorAll(".suggestion-item")
                .forEach(item => {
                    item.classList.remove("selected");
                });

            button.classList.add("selected");

            showStatus(
                "Name selected. Click Search to view your details.",
                "success"
            );
        });

        elements.suggestions.appendChild(button);
    });

    elements.suggestionPanel.hidden = false;
}


/* -----------------------------------------------------
   SEARCH BUTTON
----------------------------------------------------- */

async function searchParticipant() {

    if (!esriRequest) {

        showStatus(
            "The database connection is not ready. Please refresh the page.",
            "error"
        );

        return;
    }

    if (currentMode === "name") {

        if (!selectedParticipant) {

            showStatus(
                "Please select your name from the suggestion list first.",
                "warning"
            );

            return;
        }

        await fetchParticipantByObjectId(
            selectedParticipant.objectId
        );

        return;
    }

    // PHONE NUMBER VALIDATION

    const phoneNumber = elements.searchInput.value
        .replace(/\D/g, "");

    if (
        phoneNumber.length < CONFIG.minimumPhoneLength ||
        phoneNumber.length > CONFIG.maximumPhoneLength
    ) {

        showStatus(
            `Please enter a valid contact number containing ${CONFIG.minimumPhoneLength} to ${CONFIG.maximumPhoneLength} digits.`,
            "warning"
        );

        return;
    }

    await fetchParticipantByPhone(phoneNumber);
}


/* -----------------------------------------------------
   FETCH BY PHONE NUMBER
----------------------------------------------------- */

async function fetchParticipantByPhone(phoneNumber) {

    showStatus(
        "Searching your information...",
        "info"
    );

    elements.searchButton.disabled = true;

    try {

        const safePhone = phoneNumber.replace(/'/g, "''");

        const data = await queryLayer({

            where: `${FIELD.phone} = '${safePhone}'`,

            outFields: FIELD.objectId,

            returnGeometry: false
        });

        const features = data.features || [];

        if (features.length === 0) {

            showStatus(
                "No participant record found for this contact number.",
                "warning"
            );

            return;
        }

        if (features.length > 1) {

            showStatus(
                "More than one record was found. Please contact the organising team.",
                "warning"
            );

            return;
        }

        const objectId =
            features[0].attributes[FIELD.objectId];

        await fetchParticipantByObjectId(objectId);

    } catch (error) {

        console.error("Phone search error:", error);

        showStatus(
            "Unable to retrieve your information. Please try again.",
            "error"
        );

    } finally {

        elements.searchButton.disabled = false;
    }
}


/* -----------------------------------------------------
   FETCH COMPLETE PARTICIPANT RECORD
----------------------------------------------------- */

async function fetchParticipantByObjectId(objectId) {

    showStatus(
        "Retrieving participant information...",
        "info"
    );

    elements.searchButton.disabled = true;

    try {

        const data = await queryLayer({

            where: `${FIELD.objectId} = ${Number(objectId)}`,

            outFields: DISPLAY_FIELDS
                .map(item => item.field)
                .join(","),

            returnGeometry: false
        });

        const features = data.features || [];

        if (features.length === 0) {

            showStatus(
                "Participant information could not be retrieved.",
                "warning"
            );

            return;
        }

        displayParticipantDetails(
            features[0].attributes
        );

    } catch (error) {

        console.error("Participant record error:", error);

        showStatus(
            "Unable to retrieve participant details. Please try again.",
            "error"
        );

    } finally {

        elements.searchButton.disabled = false;
    }
}


/* -----------------------------------------------------
   DISPLAY PARTICIPANT DETAILS
----------------------------------------------------- */

function displayParticipantDetails(attributes) {

    elements.recordCard.innerHTML = "";

    DISPLAY_FIELDS.forEach((item, index) => {

        let value = attributes[item.field];

        if (
            value === null ||
            value === undefined ||
            String(value).trim() === ""
        ) {

            value = "Data not available";

        } else {

            value = String(value).trim();
        }

        const detailItem = document.createElement("div");

        detailItem.className = "detail-item";

        const label = document.createElement("div");

        label.className = "detail-label";
        label.textContent = item.label;

        const detailValue = document.createElement("div");

        detailValue.className = "detail-value";
        detailValue.textContent = value;

        detailItem.appendChild(label);
        detailItem.appendChild(detailValue);

        if (index === 0) {
            detailItem.classList.add("primary-detail");
        }

        elements.recordCard.appendChild(detailItem);
    });

    elements.searchSection.hidden = true;
    elements.detailsSection.hidden = false;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


/* -----------------------------------------------------
   BACK TO SEARCH
----------------------------------------------------- */

function returnToSearch() {

    elements.detailsSection.hidden = true;
    elements.searchSection.hidden = false;

    elements.searchInput.value = "";
    elements.suggestions.innerHTML = "";
    elements.suggestionPanel.hidden = true;

    selectedParticipant = null;

    setMode(currentMode);

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


/* -----------------------------------------------------
   STATUS MESSAGE
----------------------------------------------------- */

function showStatus(message, type = "info") {

    elements.status.textContent = message;

    elements.status.className =
        `status-message ${type}`;
}
