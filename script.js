
/* =========================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   Main JavaScript: script.js
   ArcGIS Enterprise 11.1
========================================================= */


/* ---------------------------------------------------------
   1. CONFIGURATION
--------------------------------------------------------- */

const CONFIG = {
    layerUrl:
        "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer/0",

    suggestionsLimit: 10
};


/* ---------------------------------------------------------
   2. ACTUAL DATABASE FIELD NAMES
--------------------------------------------------------- */

const FIELDS = {
    objectId: "objectid",
    name: "name",
    affiliation: "affiliation",
    phone: "contact_number",
    arrival: "arrival_date_and_time",
    destination: "arrival_destination",
    hotel: "hotel_accomodation",
    checkIn: "check_in_date",
    checkOut: "check_out_date",
    departure: "departure_date_and_time",
    dropLocation: "drop_location___for_deparature_",
    liaison: "liason_officer",
    liaisonContact: "liason_officer_contact"
};


/* ---------------------------------------------------------
   3. HTML ELEMENTS
--------------------------------------------------------- */

const $ = id => document.getElementById(id);

let participantLayer = null;
let request = null;

let searchMode = "name";
let selectedParticipantId = null;

let suggestionTimer = null;
let requestSequence = 0;


const ui = {
    nameButton: $("nameModeButton"),
    phoneButton: $("phoneModeButton"),

    input: $("searchInput"),
    searchButton: $("searchButton"),

    label: $("searchLabel"),
    helper: $("helperText"),
    status: $("status"),

    suggestionPanel: $("suggestionPanel"),
    suggestionTitle: $("suggestionTitle"),
    suggestionCount: $("suggestionCount"),
    suggestions: $("suggestions"),

    searchSection: $("searchSection"),
    detailsSection: $("detailsSection"),
    recordCard: $("recordCard"),

    backButton: $("backButton")
};


/* ---------------------------------------------------------
   4. INITIALIZE PORTAL
--------------------------------------------------------- */

function initializePortal() {

    if (!ui.input || !ui.searchButton) {
        console.error("Required search HTML elements are missing.");
        return;
    }

    if (ui.nameButton) {
        ui.nameButton.addEventListener("click", () => {
            changeSearchMode("name");
        });
    }

    if (ui.phoneButton) {
        ui.phoneButton.addEventListener("click", () => {
            changeSearchMode("phone");
        });
    }

    ui.input.addEventListener("input", handleInput);

    ui.input.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            event.preventDefault();
            performSearch();
        }

    });

    ui.searchButton.addEventListener(
        "click",
        performSearch
    );

    if (ui.backButton) {
        ui.backButton.addEventListener("click", showSearchSection);
    }

    changeSearchMode("name");

    connectToDatabase();

}


/* ---------------------------------------------------------
   5. CONNECT TO ARCGIS REST SERVICE
--------------------------------------------------------- */

function connectToDatabase() {

    setStatus("Connecting to NECTAR database. Please wait...");

    require(
        ["esri/request"],

        async function(esriRequest) {

            request = esriRequest;

            try {

                const metadata = await arcgisRequest(
                    CONFIG.layerUrl,
                    {}
                );

                if (!metadata.fields) {
                    throw new Error(
                        "The ArcGIS table metadata could not be retrieved."
                    );
                }

                const availableFields = metadata.fields.map(
                    field => field.name.toLowerCase()
                );

                const requiredFields = Object.values(FIELDS);

                const missingFields = requiredFields.filter(
                    field => !availableFields.includes(
                        field.toLowerCase()
                    )
                );

                if (missingFields.length) {
                    throw new Error(
                        "Missing database fields: " +
                        missingFields.join(", ")
                    );
                }

                if (
                    metadata.capabilities &&
                    !metadata.capabilities.split(",")
                        .map(value => value.trim().toLowerCase())
                        .includes("query")
                ) {
                    throw new Error(
                        "Query capability is not enabled."
                    );
                }

                participantLayer = metadata;

                console.log("NECTAR database connected.");
                console.log("Layer:", metadata.name);
                console.log("Object ID:", metadata.objectIdField);
                console.log("Fields:", metadata.fields);

                setStatus(
                    "Database connected successfully. You may now search."
                );

            } catch (error) {

                participantLayer = null;

                console.error(
                    "NECTAR database connection error:",
                    error
                );

                setStatus(
                    "Database connection failed: " +
                    error.message
                );

            }

        },

        function(error) {

            console.error(
                "ArcGIS module loading error:",
                error
            );

            setStatus("Unable to load ArcGIS API.");

        }
    );

}


/* ---------------------------------------------------------
   6. ARCGIS REST REQUEST
--------------------------------------------------------- */

async function arcgisRequest(url, query) {

    const response = await request(url, {

        query: {
            ...query,
            f: "json"
        },

        responseType: "json"

    });

    const data = response.data;

    if (data.error) {

        throw new Error(
            data.error.message || "ArcGIS request failed."
        );

    }

    return data;

}


/* ---------------------------------------------------------
   7. CHANGE SEARCH MODE
--------------------------------------------------------- */

function changeSearchMode(mode) {

    searchMode = mode;

    selectedParticipantId = null;

    if (!ui.input) return;

    ui.input.value = "";

    clearSuggestions();

    setStatus("");

    if (ui.detailsSection) {
        ui.detailsSection.hidden = true;
    }

    if (mode === "name") {

        if (ui.nameButton) {
            ui.nameButton.classList.add("active");
            ui.nameButton.setAttribute("aria-pressed", "true");
        }

        if (ui.phoneButton) {
            ui.phoneButton.classList.remove("active");
            ui.phoneButton.setAttribute("aria-pressed", "false");
        }

        if (ui.label) {
            ui.label.textContent = "Enter Participant Name";
        }

        ui.input.placeholder =
            "Enter your first name or full name";

        ui.input.setAttribute("inputmode", "text");

        if (ui.helper) {
            ui.helper.textContent =
                "You can search using your first name or full name.";
        }

    } else {

        if (ui.phoneButton) {
            ui.phoneButton.classList.add("active");
            ui.phoneButton.setAttribute("aria-pressed", "true");
        }

        if (ui.nameButton) {
            ui.nameButton.classList.remove("active");
            ui.nameButton.setAttribute("aria-pressed", "false");
        }

        if (ui.label) {
            ui.label.textContent =
                "Enter 10-Digit Phone Number";
        }

        ui.input.placeholder =
            "Enter your 10-digit registered phone number";

        ui.input.setAttribute("inputmode", "numeric");

        if (ui.helper) {
            ui.helper.textContent =
                "Please enter exactly 10 digits.";
        }

    }

}


/* ---------------------------------------------------------
   8. HANDLE SEARCH INPUT
--------------------------------------------------------- */

function handleInput() {

    clearTimeout(suggestionTimer);

    selectedParticipantId = null;

    const raw = ui.input.value.trim();

    const sequence = ++requestSequence;

    if (ui.detailsSection) {
        ui.detailsSection.hidden = true;
    }

    if (searchMode === "phone") {

        ui.input.value = raw.replace(/\D/g, "").slice(0, 10);

        const digits = ui.input.value;

        if (digits.length < 10) {

            clearSuggestions();

            setStatus(
                digits.length
                    ? "Please enter all 10 digits of your registered phone number."
                    : ""
            );

            return;

        }

        suggestionTimer = setTimeout(() => {
            loadSuggestions(digits, sequence);
        }, 300);

    } else {

        if (!raw) {

            clearSuggestions();
            setStatus("");

            return;

        }

        suggestionTimer = setTimeout(() => {
            loadSuggestions(raw, sequence);
        }, 300);

    }

}


/* ---------------------------------------------------------
   9. LOAD NAME / PHONE SUGGESTIONS
--------------------------------------------------------- */

async function loadSuggestions(value, sequence) {

    if (!participantLayer) {
        setStatus("Database is not connected. Please wait.");
        return;
    }

    try {

        setStatus("Finding matching participants...");

        let where;

        if (searchMode === "name") {

            const safeValue =
                value.replace(/'/g, "''");

            where =
                `UPPER(${FIELDS.name}) LIKE '${safeValue.toUpperCase()}%'`;

        } else {

            // Exact 10-digit phone search.
            // contact_number is a STRING field.

            where =
                `${FIELDS.phone} = '${value}'`;

        }


        const objectIdField =
            participantLayer.objectIdField || FIELDS.objectId;


        const result = await arcgisRequest(
            CONFIG.layerUrl + "/query",
            {
                where: where,

                outFields:
                    `${objectIdField},${FIELDS.name}`,

                returnGeometry: false,

                orderByFields:
                    `${FIELDS.name} ASC`,

                resultRecordCount:
                    CONFIG.suggestionsLimit
            }
        );


        if (sequence !== requestSequence) {
            return;
        }


        const features = result.features || [];

        renderSuggestions(features, objectIdField);


        if (!features.length) {

            setStatus(
                "No matching participant found. Please check your details."
            );

        } else {

            setStatus(
                "Select the correct participant and click Search to view details."
            );

        }

    } catch (error) {

        console.error("Suggestion request error:", error);

        setStatus(
            "Unable to retrieve participant suggestions."
        );

    }

}


/* ---------------------------------------------------------
   10. DISPLAY SUGGESTIONS
--------------------------------------------------------- */

function renderSuggestions(features, objectIdField) {

    if (!ui.suggestions || !ui.suggestionPanel) return;

    ui.suggestions.replaceChildren();

    if (!features.length) {

        clearSuggestions();
        return;

    }

    if (ui.suggestionTitle) {
        ui.suggestionTitle.textContent =
            "Matching Participants";
    }

    if (ui.suggestionCount) {
        ui.suggestionCount.textContent =
            features.length + " found";
    }


    features.forEach(feature => {

        const attributes = feature.attributes;

        const name = attributes[FIELDS.name];

        const objectId = attributes[objectIdField];


        const button = document.createElement("button");

        button.type = "button";

        button.className = "suggestion-item";

        button.textContent =
            name || "Unnamed Participant";


        button.addEventListener("click", () => {

            selectedParticipantId = objectId;

            ui.input.value = name || "";

            ui.suggestionPanel.hidden = true;

            setStatus(
                "Participant selected. Click Search to view details."
            );

        });


        ui.suggestions.appendChild(button);

    });


    ui.suggestionPanel.hidden = false;

}


/* ---------------------------------------------------------
   11. CLEAR SUGGESTIONS
--------------------------------------------------------- */

function clearSuggestions() {

    if (ui.suggestions) {
        ui.suggestions.replaceChildren();
    }

    if (ui.suggestionPanel) {
        ui.suggestionPanel.hidden = true;
    }

}


/* ---------------------------------------------------------
   12. SEARCH BUTTON
--------------------------------------------------------- */

async function performSearch() {

    if (!participantLayer) {

        setStatus(
            "Database is not connected. Please wait or try again."
        );

        return;

    }

    const value = ui.input.value.trim();

    if (!value) {

        setStatus("Please enter your name or phone number.");

        return;

    }

    if (searchMode === "phone") {

        if (!/^\d{10}$/.test(value)) {

            setStatus("Please enter exactly 10 digits.");

            return;

        }

        await searchByPhone(value);

        return;

    }


    if (selectedParticipantId !== null) {

        await fetchParticipant(selectedParticipantId);

        return;

    }


    await searchByName(value);

}


/* ---------------------------------------------------------
   13. SEARCH BY NAME
--------------------------------------------------------- */

async function searchByName(value) {

    try {

        setStatus("Searching participant records...");

        const safeValue =
            value.replace(/'/g, "''");

        const objectIdField =
            participantLayer.objectIdField || FIELDS.objectId;


        const result = await arcgisRequest(
            CONFIG.layerUrl + "/query",
            {
                where:
                    `UPPER(${FIELDS.name}) LIKE '${safeValue.toUpperCase()}%'`,

                outFields:
                    `${objectIdField},${FIELDS.name}`,

                returnGeometry: false,

                orderByFields:
                    `${FIELDS.name} ASC`,

                resultRecordCount: 50
            }
        );


        const features = result.features || [];


        if (!features.length) {

            setStatus(
                "No participant found. Please check the name and try again."
            );

            return;

        }


        if (features.length > 1) {

            renderSuggestions(
                features.slice(0, CONFIG.suggestionsLimit),
                objectIdField
            );

            setStatus(
                "Multiple participants found. Select the correct name and click Search."
            );

            return;

        }


        await fetchParticipant(
            features[0].attributes[objectIdField]
        );


    } catch (error) {

        console.error("Name search error:", error);

        setStatus("Unable to search participant records.");

    }

}


/* ---------------------------------------------------------
   14. SEARCH BY PHONE
--------------------------------------------------------- */

async function searchByPhone(phoneNumber) {

    try {

        setStatus("Searching participant records...");

        const result = await arcgisRequest(
            CONFIG.layerUrl + "/query",
            {
                where:
                    `${FIELDS.phone} = '${phoneNumber}'`,

                outFields: "*",

                returnGeometry: false,

                resultRecordCount: 2
            }
        );


        const features = result.features || [];


        if (!features.length) {

            setStatus(
                "No participant found with this phone number. Please check the number and try again."
            );

            return;

        }


        if (features.length > 1) {

            setStatus(
                "Multiple records found for this number. Please contact the organising team."
            );

            return;

        }


        displayParticipantDetails(
            features[0].attributes
        );


    } catch (error) {

        console.error("Phone search error:", error);

        setStatus("Unable to search using this phone number.");

    }

}


/* ---------------------------------------------------------
   15. FETCH COMPLETE PARTICIPANT RECORD
--------------------------------------------------------- */

async function fetchParticipant(objectId) {

    try {

        setStatus("Retrieving participant information...");

        const objectIdField =
            participantLayer.objectIdField || FIELDS.objectId;


        const result = await arcgisRequest(
            CONFIG.layerUrl + "/query",
            {
                where:
                    `${objectIdField} = ${Number(objectId)}`,

                outFields: "*",

                returnGeometry: false,

                resultRecordCount: 1
            }
        );


        const feature = result.features?.[0];

        if (!feature) {

            setStatus("Participant record could not be retrieved.");

            return;

        }


        displayParticipantDetails(
            feature.attributes
        );


    } catch (error) {

        console.error("Participant retrieval error:", error);

        setStatus("Unable to retrieve participant information.");

    }

}


/* ---------------------------------------------------------
   16. DISPLAY EXACTLY 11 PARTICIPANT FIELDS
--------------------------------------------------------- */

function displayParticipantDetails(attributes) {

    if (!ui.recordCard) return;

    ui.recordCard.replaceChildren();


    const fields = [

        { label: "Name", key: FIELDS.name },

        { label: "Affiliation", key: FIELDS.affiliation },

        { label: "Arrival date and time", key: FIELDS.arrival },

        { label: "Arrival Destination", key: FIELDS.destination },

        { label: "Hotel accommodation", key: FIELDS.hotel },

        { label: "Check-in date", key: FIELDS.checkIn },

        { label: "Check-out date", key: FIELDS.checkOut },

        { label: "Departure date and time", key: FIELDS.departure },

        { label: "Drop Location (For Departure)", key: FIELDS.dropLocation },

        { label: "Liaison Officer", key: FIELDS.liaison },

        { label: "Liaison Officer Contact", key: FIELDS.liaisonContact }

    ];


    const top = document.createElement("div");

    top.className = "record-top";


    const heading = document.createElement("h3");

    heading.textContent = "Participant Information";

    top.appendChild(heading);

    ui.recordCard.appendChild(top);


    const grid = document.createElement("div");

    grid.className = "field-grid";


    fields.forEach(field => {

        const item = document.createElement("div");

        item.className = "field-item";


        const label = document.createElement("div");

        label.className = "field-name";

        label.textContent = field.label;


        const valueElement = document.createElement("div");

        valueElement.className = "field-value";


        const rawValue = attributes[field.key];

        const value =
            rawValue === null ||
            rawValue === undefined ||
            String(rawValue).trim() === ""
                ? "Data not available"
                : String(rawValue);


        valueElement.textContent = value;


        item.appendChild(label);

        item.appendChild(valueElement);

        grid.appendChild(item);

    });


    ui.recordCard.appendChild(grid);


    if (ui.searchSection) {
        ui.searchSection.hidden = true;
    }

    if (ui.detailsSection) {
        ui.detailsSection.hidden = false;
    }

    clearSuggestions();

    setStatus("");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   17. BACK TO SEARCH
--------------------------------------------------------- */

function showSearchSection() {

    if (ui.detailsSection) {
        ui.detailsSection.hidden = true;
    }

    if (ui.searchSection) {
        ui.searchSection.hidden = false;
    }

    if (ui.input) {
        ui.input.value = "";
        ui.input.focus();
    }

    selectedParticipantId = null;

    clearSuggestions();

    setStatus("");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   18. STATUS MESSAGE
--------------------------------------------------------- */

function setStatus(message) {

    if (!ui.status) return;

    ui.status.textContent = message;

}


/* ---------------------------------------------------------
   19. START PORTAL
--------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializePortal
    );

} else {

    initializePortal();

}
