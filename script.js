/* =====================================================
   NECTAR PARTICIPANT INFORMATION PORTAL
   ArcGIS Enterprise 11.1
   Feature Layer: Table 0
===================================================== */


/* =====================================================
   1. FEATURE LAYER CONFIGURATION
===================================================== */

const CONFIG = {

    layerUrl:
        "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer/0",

    suggestionsLimit: 30,

    minimumNameLength: 2,

    minimumPhoneLength: 8,

    maximumPhoneLength: 13

};


/* =====================================================
   2. FEATURE LAYER FIELD NAMES
===================================================== */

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


/* =====================================================
   3. PARTICIPANT DISPLAY FIELDS
===================================================== */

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


/* =====================================================
   4. HOTEL DIRECTION LINKS
   Exact hotel-name matching only
===================================================== */

function normalizeHotelName(name) {

    return String(name || "")

        .replace(/\s+/g, " ")

        .trim()

        .toLowerCase();

}


const HOTEL_DIRECTION_LINKS = {

    /* ---------- TARAGHAR ---------- */

    "Taraghar Standard":
        "https://www.google.com/maps/dir/?api=1&destination=25.575289453630514%2C91.88802563891774",

    "Taraghar VIP":
        "https://www.google.com/maps/dir/?api=1&destination=25.575289453630514%2C91.88802563891774",


    /* ---------- PINEWOOD ---------- */

    "Pinewood Deluxe 1":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 2":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 3":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 4":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 5":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 6":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 7":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 8":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 9":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Deluxe 10":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Eco nest":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Super Deluxe 1":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Super Deluxe 2":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Super Deluxe 3":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Super Deluxe 4":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Semi-Deluxe 1":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Semi-Deluxe 2":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",

    "Pinewood Semi-Deluxe 3":
        "https://www.google.com/maps/dir/?api=1&destination=25.57794098706986%2C91.88367106775338",


    /* ---------- BLUEBERRY ---------- */

    "Blueberry Standard 1":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Standard 2":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Standard 3":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Standard 4":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Standard 5":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Deluxe":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",

    "Blueberry Suite":
        "https://www.google.com/maps/dir/?api=1&destination=25.576201720259483%2C91.88876191193098",


    /* ---------- SHILLONG CLUB ---------- */

    "Shillong club (Super Executive)":
        "https://www.google.com/maps/dir/?api=1&destination=25.574284954443627%2C91.8858390002861",

    "Shillong club (Deluxe)":
        "https://www.google.com/maps/dir/?api=1&destination=25.574284954443627%2C91.8858390002861",

    "Shillong club (Super Deluxe)":
        "https://www.google.com/maps/dir/?api=1&destination=25.574284954443627%2C91.8858390002861",


    /* ---------- VIVANTA ---------- */

    "Vivanta 1":
        "https://www.google.com/maps/dir/?api=1&destination=25.57497157624226%2C91.88322138124674",

    "Vivanta 2":
        "https://www.google.com/maps/dir/?api=1&destination=25.57497157624226%2C91.88322138124674",

    "Vivanta 3":
        "https://www.google.com/maps/dir/?api=1&destination=25.57497157624226%2C91.88322138124674",

    "Vivanta 4":
        "https://www.google.com/maps/dir/?api=1&destination=25.57497157624226%2C91.88322138124674",

    "Vivanta 5":
        "https://www.google.com/maps/dir/?api=1&destination=25.57497157624226%2C91.88322138124674",


    /* ---------- OTHER ACCOMMODATIONS ---------- */

    "The Heritage Club - Tripura Castle":
        "https://www.google.com/maps/dir/?api=1&destination=25.558375704271395%2C91.89116968309484",

    "Lake View Inn (Executive room)":
        "https://www.google.com/maps/dir/?api=1&destination=25.575115186675262%2C91.88522941008215",

    "NEC Guest House":
        "https://www.google.com/maps/dir/?api=1&destination=25.566977055764735%2C91.90378245425964",

    "Sunrise Inn":
        "https://www.google.com/maps/dir/?api=1&destination=25.57671874000321%2C91.88800291008232",

    "Botanical View Homestay":
        "https://www.google.com/maps/dir/?api=1&destination=25.576868619880944%2C91.88772801008223",

    "Urbanest (Aura Cottage)":
        "https://www.google.com/maps/dir/?api=1&destination=25.57800508363621%2C91.88767582542431",

    "Mizoram House":
        "https://www.google.com/maps/dir/?api=1&destination=25.56366831302977%2C91.89276645425966",

    "Arunachal Bhavan":
        "https://www.google.com/maps/dir/?api=1&destination=25.561838800632206%2C91.89213285425956",

    "Assam House":
        "https://www.google.com/maps/dir/?api=1&destination=25.566961238659264%2C91.89235043891763"

};


/* Normalised exact-match lookup */

const HOTEL_DIRECTIONS = new Map(

    Object.entries(HOTEL_DIRECTION_LINKS).map(([name, url]) => [

        normalizeHotelName(name),

        url

    ])

);


/* =====================================================
   5. APPLICATION VARIABLES
===================================================== */

let esriRequest;

let currentMode = "name";

let selectedParticipant = null;

let suggestionRequestNumber = 0;

const elements = {};


document.addEventListener("DOMContentLoaded", initializePortal);


/* =====================================================
   6. INITIALIZATION
===================================================== */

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


/* =====================================================
   7. SEARCH MODE
===================================================== */

function setMode(mode) {

    currentMode = mode;

    selectedParticipant = null;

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

        elements.helperText.textContent =
            "Enter at least 2 letters and select your name from the suggestions.";

        elements.suggestionTitle.textContent =
            "Participant Suggestions";

    } else {

        elements.searchLabel.textContent =
            "Contact Number";

        elements.searchInput.placeholder =
            "Enter your registered contact number";

        elements.searchInput.type = "tel";

        elements.searchInput.inputMode = "numeric";

        elements.helperText.textContent =
            "Enter 8 to 13 digits of your registered contact number.";

        elements.suggestionTitle.textContent =
            "Search Result";

    }


    showStatus(
        "Enter your details to continue.",
        "info"
    );

}


/* =====================================================
   8. INPUT HANDLING
===================================================== */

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


    /* Phone input: digits only, maximum 13 */

    const digits = value
        .replace(/\D/g, "")
        .slice(0, CONFIG.maximumPhoneLength);


    if (elements.searchInput.value !== digits) {

        elements.searchInput.value = digits;

    }


    if (digits.length < CONFIG.minimumPhoneLength) {

        showStatus(
            "Please enter at least 8 digits.",
            "info"
        );

    } else {

        showStatus(
            "Click Search to find your details.",
            "success"
        );

    }

}


/* =====================================================
   9. ARC GIS QUERY
===================================================== */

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


/* =====================================================
   10. NAME SUGGESTIONS
===================================================== */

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

            where:
                `UPPER(${FIELD.name}) LIKE '%${safeText}%'`,

            outFields:
                `${FIELD.objectId},${FIELD.name}`,

            orderByFields:
                `${FIELD.name} ASC`,

            resultRecordCount:
                CONFIG.suggestionsLimit

        });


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


/* =====================================================
   11. DISPLAY NAME SUGGESTIONS
===================================================== */

function renderSuggestions(features) {

    elements.suggestions.innerHTML = "";


    elements.suggestionCount.textContent =
        `${features.length} found`;


    features.forEach(feature => {

        const attributes = feature.attributes || {};


        const participantName =
            attributes[FIELD.name] || "Name not available";


        const objectId =
            attributes[FIELD.objectId];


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


            document
                .querySelectorAll(".suggestion-item")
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


/* =====================================================
   12. SEARCH BUTTON
===================================================== */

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


    const phoneNumber =
        elements.searchInput.value.trim();


    if (
        !/^\d{8,13}$/.test(phoneNumber)
    ) {

        showStatus(
            "Please enter a valid contact number containing 8 to 13 digits.",
            "warning"
        );

        return;

    }


    await fetchParticipantByPhone(phoneNumber);

}


/* =====================================================
   13. FETCH BY PHONE NUMBER
===================================================== */

async function fetchParticipantByPhone(phoneNumber) {

    showStatus(
        "Searching your information...",
        "info"
    );


    elements.searchButton.disabled = true;


    try {

        const safePhone =
            phoneNumber.replace(/'/g, "''");


        const data = await queryLayer({

            where:
                `${FIELD.phone} = '${safePhone}'`,

            outFields:
                FIELD.objectId,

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


/* =====================================================
   14. FETCH COMPLETE PARTICIPANT RECORD
===================================================== */

async function fetchParticipantByObjectId(objectId) {

    showStatus(
        "Retrieving participant information...",
        "info"
    );


    elements.searchButton.disabled = true;


    try {

        const data = await queryLayer({

            where:
                `${FIELD.objectId} = ${Number(objectId)}`,

            outFields:
                DISPLAY_FIELDS.map(item => item.field).join(","),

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


/* =====================================================
   15. DISPLAY PARTICIPANT DETAILS
   Includes exact hotel matching and Direction button
===================================================== */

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


        /* ---------- HOTEL DIRECTION BUTTON ---------- */

        if (item.field === FIELD.hotel) {

            const valueRow = document.createElement("div");

            valueRow.className = "detail-value-row";


            valueRow.appendChild(detailValue);


            const hotelName = String(value).trim();

            const hotelKey = normalizeHotelName(hotelName);


            /* Exact normalized match only */

            const hotelUrl =
                HOTEL_DIRECTIONS.get(hotelKey);


            if (

                hotelUrl &&

                hotelName !== "Data not available"

            ) {

                const directionButton =
                    document.createElement("a");


                directionButton.href = hotelUrl;

                directionButton.target = "_blank";

                directionButton.rel =
                    "noopener noreferrer";

                directionButton.className =
                    "hotel-location-button";

                directionButton.textContent =
                    "📍 Get Directions";


                valueRow.appendChild(directionButton);


            } else if (
                hotelName !== "Data not available"
            ) {

                console.warn(
                    "No exact hotel direction match found for:",
                    hotelName
                );

            }


            detailItem.appendChild(valueRow);


        } else {

            detailItem.appendChild(detailValue);

        }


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


/* =====================================================
   16. BACK TO SEARCH
===================================================== */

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


/* =====================================================
   17. STATUS MESSAGE
===================================================== */

function showStatus(message, type = "info") {

    elements.status.textContent = message;

    elements.status.className =
        `status-message ${type}`;

}
