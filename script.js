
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

const FIELDS = {
    objectId: "objectid",
    name: "name",
    affiliation: "affiliation",
    phone: "contact_number",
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

let participantLayer = null;
let selectedParticipantId = null;
let searchMode = "name";
let suggestionTimer = null;
let searchRequestNumber = 0;


/* ---------------------------------------------------------
   2. INITIALIZE PORTAL
--------------------------------------------------------- */

function initializePortal() {

    const nameButton =
        document.getElementById("nameModeButton");

    const phoneButton =
        document.getElementById("phoneModeButton");

    const searchInput =
        document.getElementById("searchInput");

    const searchButton =
        document.getElementById("searchButton");

    const backButton =
        document.getElementById("backButton");


    // Attach events only when the corresponding HTML
    // elements are available.

    if (nameButton) {
        nameButton.addEventListener("click", () => {
            changeSearchMode("name");
        });
    }

    if (phoneButton) {
        phoneButton.addEventListener("click", () => {
            changeSearchMode("phone");
        });
    }

    if (searchInput) {

        searchInput.addEventListener("input", () => {

            selectedParticipantId = null;

            if (searchMode === "name") {

                showNameSuggestions(
                    searchInput.value.trim()
                );

            } else {

                hideSuggestions();

                searchInput.value = searchInput.value
                    .replace(/\D/g, "")
                    .slice(0, 10);

            }

        });

        searchInput.addEventListener("keydown", event => {

            if (event.key === "Enter") {
                event.preventDefault();
                performSearch();
            }

        });

    } else {
        console.error("HTML element #searchInput was not found.");
    }


    if (searchButton) {
        searchButton.addEventListener(
            "click",
            performSearch
        );
    } else {
        console.error("HTML element #searchButton was not found.");
    }


    if (backButton) {
        backButton.addEventListener(
            "click",
            showSearchSection
        );
    }


    // IMPORTANT:
    // Connect to the database even if an optional
    // HTML button is missing.

    connectToDatabase();

}


/* ---------------------------------------------------------
   3. CONNECT TO ARCGIS FEATURE LAYER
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


                // Verify that all required database fields
                // exist before allowing searches.

                const availableFields =
                    participantLayer.fields.map(
                        field => field.name.toLowerCase()
                    );


                const requiredFields = Object.values(FIELDS);


                const missingFields = requiredFields.filter(
                    field => !availableFields.includes(
                        field.toLowerCase()
                    )
                );


                if (missingFields.length > 0) {

                    throw new Error(
                        "Missing database fields: " +
                        missingFields.join(", ")
                    );

                }


                console.log(
                    "NECTAR Feature Layer connected successfully."
                );

                console.log(
                    "Layer title:",
                    participantLayer.title
                );

                console.log(
                    "Layer URL:",
                    participantLayer.url
                );

                console.log(
                    "Confirmed database fields:",
                    availableFields
                );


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
                    (error.message || "Unknown error")
                );

            }

        },

        function(error) {

            participantLayer = null;

            console.error(
                "ArcGIS module loading error:",
                error
            );

            setStatus("Unable to load ArcGIS API.");

        }
    );

}


/* ---------------------------------------------------------
   4. CHANGE SEARCH MODE
--------------------------------------------------------- */

function changeSearchMode(mode) {

    searchMode = mode;

    selectedParticipantId = null;

    const nameButton =
        document.getElementById("nameModeButton");

    const phoneButton =
        document.getElementById("phoneModeButton");

    const searchInput =
        document.getElementById("searchInput");

    const searchLabel =
        document.getElementById("searchLabel");

    const helperText =
        document.getElementById("helperText");


    if (!searchInput) return;


    searchInput.value = "";

    hideSuggestions();

    setStatus("");


    if (mode === "name") {

        if (nameButton) {
            nameButton.classList.add("active");
            nameButton.setAttribute("aria-pressed", "true");
        }

        if (phoneButton) {
            phoneButton.classList.remove("active");
            phoneButton.setAttribute("aria-pressed", "false");
        }

        if (searchLabel) {
            searchLabel.textContent =
                "Enter Participant Name";
        }

        searchInput.placeholder =
            "Enter your first name or full name";

        searchInput.setAttribute("inputmode", "text");

        if (helperText) {
            helperText.textContent =
                "You can search using your first name or full name.";
        }

    } else {

        if (phoneButton) {
            phoneButton.classList.add("active");
            phoneButton.setAttribute("aria-pressed", "true");
        }

        if (nameButton) {
            nameButton.classList.remove("active");
            nameButton.setAttribute("aria-pressed", "false");
        }

        if (searchLabel) {
            searchLabel.textContent =
                "Enter 10-Digit Phone Number";
        }

        searchInput.placeholder =
            "Enter your 10-digit registered phone number";

        searchInput.setAttribute("inputmode", "numeric");

        if (helperText) {
            helperText.textContent =
                "Please enter exactly 10 digits.";
        }

    }

}


/* ---------------------------------------------------------
   5. NAME SUGGESTIONS WHILE TYPING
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

            const safeText =
                searchText.replace(/'/g, "''");


            const query =
                participantLayer.createQuery();


            query.where =
                `UPPER(${FIELDS.name}) LIKE '${safeText.toUpperCase()}%'`;


            // Only retrieve the name and Object ID
            // for the suggestion list.

            query.outFields = [
                FIELDS.name,
                FIELDS.objectId
            ];

            query.returnGeometry = false;

            query.orderByFields = [
                FIELDS.name + " ASC"
            ];

            query.num = MAX_SUGGESTIONS;


            const result =
                await participantLayer.queryFeatures(query);


            if (requestId !== searchRequestNumber) {
                return;
            }


            displaySuggestions(result.features);


        } catch (error) {

            console.error(
                "Name suggestion error:",
                error
            );

            setStatus(
                "Unable to retrieve name suggestions."
            );

        }

    }, 250);

}


/* ---------------------------------------------------------
   6. DISPLAY NAME SUGGESTIONS
--------------------------------------------------------- */

function displaySuggestions(features) {

    const panel =
        document.getElementById("suggestionPanel");

    const list =
        document.getElementById("suggestions");

    const title =
        document.getElementById("suggestionTitle");

    const count =
        document.getElementById("suggestionCount");


    if (!panel || !list) {
        console.error("Suggestion HTML elements are missing.");
        return;
    }


    list.innerHTML = "";


    if (!features || features.length === 0) {

        hideSuggestions();

        return;

    }


    if (title) {
        title.textContent = "Matching Participants";
    }

    if (count) {
        count.textContent =
            features.length + " found";
    }


    features.forEach(feature => {

        const attributes = feature.attributes;

        const name =
            attributes[FIELDS.name];

        const objectId =
            attributes[FIELDS.objectId];


        const suggestion =
            document.createElement("button");

        suggestion.type = "button";

        suggestion.className = "suggestion-item";

        suggestion.textContent =
            name || "Unnamed Participant";


        suggestion.addEventListener("click", () => {

            selectedParticipantId = objectId;

            const searchInput =
                document.getElementById("searchInput");

            if (searchInput) {
                searchInput.value = name || "";
            }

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

    const panel =
        document.getElementById("suggestionPanel");

    if (panel) {
        panel.hidden = true;
    }

}


/* ---------------------------------------------------------
   7. SEARCH BUTTON
--------------------------------------------------------- */

async function performSearch() {

    if (!participantLayer) {

        setStatus(
            "Database is not connected. Please wait or try again."
        );

        return;

    }


    const searchInput =
        document.getElementById("searchInput");


    if (!searchInput) return;


    const searchValue =
        searchInput.value.trim();


    hideSuggestions();


    if (!searchValue) {

        setStatus(
            "Please enter your name or phone number."
        );

        return;

    }


    // If a name suggestion was selected,
    // retrieve the complete participant record
    // using its Object ID.

    if (
        searchMode === "name" &&
        selectedParticipantId !== null
    ) {

        await getParticipantByObjectId(
            selectedParticipantId
        );

        return;

    }


    if (searchMode === "phone") {

        await searchByPhone(searchValue);

    } else {

        await searchByName(searchValue);

    }

}


/* ---------------------------------------------------------
   8. RETRIEVE SELECTED PARTICIPANT
--------------------------------------------------------- */

async function getParticipantByObjectId(objectId) {

    try {

        setStatus("Retrieving participant information...");


        const query =
            participantLayer.createQuery();


        query.objectIds = [objectId];

        query.outFields = ["*"];

        query.returnGeometry = false;


        const result =
            await participantLayer.queryFeatures(query);


        if (!result.features.length) {

            setStatus(
                "Participant record could not be retrieved."
            );

            return;

        }


        displayParticipantDetails(
            result.features[0]
        );


    } catch (error) {

        console.error(
            "Selected participant retrieval error:",
            error
        );

        setStatus(
            "Unable to retrieve participant information."
        );

    }

}


/* ---------------------------------------------------------
   9. SEARCH BY NAME
--------------------------------------------------------- */

async function searchByName(searchValue) {

    try {

        setStatus("Searching participant records...");


        const safeText =
            searchValue.replace(/'/g, "''");


        const query =
            participantLayer.createQuery();


        query.where =
            `UPPER(${FIELDS.name}) LIKE '${safeText.toUpperCase()}%'`;


        query.outFields = [
            FIELDS.name,
            FIELDS.objectId
        ];

        query.returnGeometry = false;

        query.orderByFields = [
            FIELDS.name + " ASC"
        ];

        query.num = 50;


        const result =
            await participantLayer.queryFeatures(query);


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


        const objectId =
            result.features[0].attributes[FIELDS.objectId];


        await getParticipantByObjectId(objectId);


    } catch (error) {

        console.error(
            "Name search error:",
            error
        );

        setStatus(
            "Error while searching participant records."
        );

    }

}


/* ---------------------------------------------------------
   10. SEARCH BY PHONE NUMBER
--------------------------------------------------------- */

async function searchByPhone(phoneNumber) {

    if (!/^\d{10}$/.test(phoneNumber)) {

        setStatus(
            "Please enter exactly 10 digits."
        );

        return;

    }


    try {

        setStatus("Searching participant records...");


        const query =
            participantLayer.createQuery();


        // contact_number is confirmed as a STRING field.

        query.where =
            `${FIELDS.phone} = '${phoneNumber}'`;


        query.outFields = ["*"];

        query.returnGeometry = false;

        query.num = 2;


        const result =
            await participantLayer.queryFeatures(query);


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


        displayParticipantDetails(
            result.features[0]
        );


    } catch (error) {

        console.error(
            "Phone search error:",
            error
        );

        setStatus(
            "Unable to search using this phone number."
        );

    }

}


/* ---------------------------------------------------------
   11. PARTICIPANT DETAILS
--------------------------------------------------------- */

function displayParticipantDetails(feature) {

    const attributes =
        feature.attributes;


    // Exactly 11 fields are displayed.
    // Contact number used for searching is NOT displayed.

    const fields = [

        {
            label: "Name",
            key: FIELDS.name
        },

        {
            label: "Affiliation",
            key: FIELDS.affiliation
        },

        {
            label: "Arrival date and time",
            key: FIELDS.arrivalDateTime
        },

        {
            label: "Arrival Destination",
            key: FIELDS.arrivalDestination
        },

        {
            label: "Hotel accommodation",
            key: FIELDS.hotel
        },

        {
            label: "Check-in date",
            key: FIELDS.checkIn
        },

        {
            label: "Check-out date",
            key: FIELDS.checkOut
        },

        {
            label: "Departure date and time",
            key: FIELDS.departureDateTime
        },

        {
            label: "Drop Location (For Departure)",
            key: FIELDS.dropLocation
        },

        {
            label: "Liaison Officer",
            key: FIELDS.liaisonOfficer
        },

        {
            label: "Liaison Officer Contact",
            key: FIELDS.liaisonContact
        }

    ];


    const recordCard =
        document.getElementById("recordCard");


    if (!recordCard) {

        console.error("HTML element #recordCard was not found.");

        return;

    }


    recordCard.innerHTML = "";


    const recordTop =
        document.createElement("div");

    recordTop.className = "record-top";


    const heading =
        document.createElement("h3");

    heading.textContent =
        "Participant Information";


    recordTop.appendChild(heading);

    recordCard.appendChild(recordTop);


    const fieldGrid =
        document.createElement("div");

    fieldGrid.className = "field-grid";


    fields.forEach(item => {

        const fieldItem =
            document.createElement("div");

        fieldItem.className = "field-item";


        const fieldName =
            document.createElement("div");

        fieldName.className = "field-name";

        fieldName.textContent =
            item.label;


        const fieldValue =
            document.createElement("div");

        fieldValue.className = "field-value";


        let value =
            attributes[item.key];


        if (
            value === null ||
            value === undefined ||
            String(value).trim() === ""
        ) {

            value = "Data not available";

        } else {

            value = formatFieldValue(
                value,
                item.key
            );

        }


        fieldValue.textContent =
            value;


        fieldItem.appendChild(fieldName);

        fieldItem.appendChild(fieldValue);

        fieldGrid.appendChild(fieldItem);

    });


    recordCard.appendChild(fieldGrid);


    const searchSection =
        document.getElementById("searchSection");

    const detailsSection =
        document.getElementById("detailsSection");


    if (searchSection) {
        searchSection.hidden = true;
    }

    if (detailsSection) {
        detailsSection.hidden = false;
    }


    setStatus("");


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   12. FORMAT FIELD VALUES
--------------------------------------------------------- */

function formatFieldValue(value, fieldName) {

    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {

        return "Data not available";

    }


    // Your arrival, departure and accommodation date
    // fields are stored as STRING fields.
    // Therefore, preserve their original database values.

    // Liaison Officer Contact is a DOUBLE field.
    // String conversion avoids unwanted thousands separators.

    return String(value);

}


/* ---------------------------------------------------------
   13. BACK TO SEARCH
--------------------------------------------------------- */

function showSearchSection() {

    const detailsSection =
        document.getElementById("detailsSection");

    const searchSection =
        document.getElementById("searchSection");

    const searchInput =
        document.getElementById("searchInput");


    if (detailsSection) {
        detailsSection.hidden = true;
    }

    if (searchSection) {
        searchSection.hidden = false;
    }

    if (searchInput) {
        searchInput.value = "";
    }


    selectedParticipantId = null;

    hideSuggestions();

    setStatus("");


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* ---------------------------------------------------------
   14. STATUS MESSAGE
--------------------------------------------------------- */

function setStatus(message) {

    const status =
        document.getElementById("status");

    if (status) {
        status.textContent = message;
    }

}


/* ---------------------------------------------------------
   15. START PORTAL
--------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializePortal
    );

} else {

    initializePortal();

}
