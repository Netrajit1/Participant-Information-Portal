/* ==========================================
   PARTICIPANT SEARCH
   ArcGIS Enterprise Feature Service
========================================== */

const CONFIG = {
    FEATURE_SERVER_URL:
        "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer",

    LAYER_ID: 0,

    // If automatic field detection fails,
    // enter the exact ArcGIS field names here.
    FIELDS: {
        name: null,
        phone: null,
        registrationId: null,
        accommodation: null,
        roomNumber: null
    }
};

const form = document.getElementById("searchForm");
const input = document.getElementById("searchInput");
const button = document.getElementById("searchButton");
const statusBox = document.getElementById("status");
const resultsBox = document.getElementById("results");

let layerURL = "";
let fields = {};

// Display status
function setStatus(message, error = false) {
    statusBox.textContent = message;
    statusBox.className = error ? "status error" : "status";
}

// Escape HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ArcGIS REST API request
async function arcgisRequest(url, params = {}) {

    const query = new URLSearchParams({
        f: "json",
        ...params
    });

    const response = await fetch(`${url}?${query}`);

    if (!response.ok) {
        throw new Error("ArcGIS server connection failed.");
    }

    const data = await response.json();

    if (data.error) {
        throw new Error(data.error.message);
    }

    return data;
}

// Normalize field names
function normalize(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

// Find fields automatically
function detectField(layerFields, candidates, configured) {

    if (configured) {
        return layerFields.find(
            f => f.name.toLowerCase() === configured.toLowerCase()
        )?.name || configured;
    }

    const match = layerFields.find(f => {
        const name = normalize(f.name);
        const alias = normalize(f.alias);

        return candidates.some(c =>
            name === normalize(c) ||
            alias === normalize(c)
        );
    });

    if (match) return match.name;

    return layerFields.find(f => {
        const combined = normalize(f.name + f.alias);

        return candidates.some(c =>
            combined.includes(normalize(c))
        );
    })?.name || null;
}

// Initialize ArcGIS layer
async function initializeLayer() {

    setStatus("Connecting to ArcGIS database...");

    const service = await arcgisRequest(
        CONFIG.FEATURE_SERVER_URL
    );

    if (!service.layers || service.layers.length === 0) {
        throw new Error("No feature layers found.");
    }

    const layer = service.layers.find(
        l => l.id === CONFIG.LAYER_ID
    );

    if (!layer) {
        throw new Error("Configured layer ID was not found.");
    }

    layerURL =
        CONFIG.FEATURE_SERVER_URL + "/" + layer.id;

    const metadata = await arcgisRequest(layerURL);

    const layerFields = metadata.fields || [];

    fields = {
        name: detectField(
            layerFields,
            ["name", "studentname", "delegatename",
             "participantname", "fullname"],
            CONFIG.FIELDS.name
        ),

        phone: detectField(
            layerFields,
            ["phone", "phonenumber", "mobileno",
             "mobilenumber", "contactnumber"],
            CONFIG.FIELDS.phone
        ),

        registrationId: detectField(
            layerFields,
            ["registrationid", "registrationnumber",
             "regid", "delegateid", "studentid"],
            CONFIG.FIELDS.registrationId
        ),

        accommodation: detectField(
            layerFields,
            ["accommodation", "accommodationtype",
             "hostel", "stay"],
            CONFIG.FIELDS.accommodation
        ),

        roomNumber: detectField(
            layerFields,
            ["roomnumber", "roomno", "room",
             "allottedroom"],
            CONFIG.FIELDS.roomNumber
        )
    };

    if (!fields.name && !fields.phone) {
        const available = layerFields
            .map(f => f.name + " (" + f.alias + ")")
            .join(", ");

        throw new Error(
            "Name/phone fields not detected. Available fields: " +
            available
        );
    }

    console.log("Connected layer:", layer.name);
    console.log("Detected fields:", fields);

    setStatus(
        "Connected successfully! Search participants below."
    );
}

// Search participant
async function searchParticipant(searchValue) {

    if (!layerURL) {
        await initializeLayer();
    }

    const value = searchValue.replace(/'/g, "''");

    const conditions = [];

    if (fields.name) {
        conditions.push(
            `${fields.name} LIKE '%${value}%'`
        );
    }

    if (fields.phone) {
        conditions.push(
            `${fields.phone} = '${value}'`
        );
    }

    const where = conditions.join(" OR ");

    const outFields = Object.values(fields)
        .filter(Boolean)
        .join(",");

    const data = await arcgisRequest(
        layerURL + "/query",
        {
            where: where,
            outFields: outFields || "*",
            returnGeometry: "false",
            resultRecordCount: 50
        }
    );

    return data.features || [];
}

// Display results
function displayResults(features) {

    resultsBox.innerHTML = features.map(feature => {

        const a = feature.attributes;

        function getValue(key) {
            return fields[key]
                ? a[fields[key]] ?? "Not available"
                : "Not available";
        }

        return `
            <article class="result-card">

                <h2>${escapeHTML(getValue("name"))}</h2>

                <div class="details">

                    <div>
                        <span class="detail-label">
                            Phone Number
                        </span>
                        <span class="detail-value">
                            ${escapeHTML(getValue("phone"))}
                        </span>
                    </div>

                    <div>
                        <span class="detail-label">
                            Registration ID
                        </span>
                        <span class="detail-value">
                            ${escapeHTML(getValue("registrationId"))}
                        </span>
                    </div>

                    <div>
                        <span class="detail-label">
                            Accommodation
                        </span>
                        <span class="detail-value">
                            ${escapeHTML(getValue("accommodation"))}
                        </span>
                    </div>

                    <div>
                        <span class="detail-label">
                            Room Number
                        </span>
                        <span class="detail-value">
                            ${escapeHTML(getValue("roomNumber"))}
                        </span>
                    </div>

                </div>

            </article>
        `;

    }).join("");
}

// Search button event
form.addEventListener("submit", async function(event) {

    event.preventDefault();

    const searchValue = input.value.trim();

    if (!searchValue) {
        setStatus("Enter a name or phone number.", true);
        return;
    }

    button.disabled = true;
    button.textContent = "Searching...";

    resultsBox.innerHTML = "";

    try {

        setStatus("Searching participant records...");

        const features = await searchParticipant(searchValue);

        if (features.length === 0) {
            setStatus("No matching participant found.");
            return;
        }

        displayResults(features);

        setStatus(
            features.length + " participant record(s) found."
        );

    } catch (error) {

        console.error(error);
        setStatus(error.message, true);

    } finally {

        button.disabled = false;
        button.textContent = "Search";

    }

});

// Automatically connect when webpage opens
initializeLayer().catch(error => {
    console.error(error);
    setStatus(error.message, true);
});
