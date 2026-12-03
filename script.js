/*
 * PARTICIPANT SEARCH — ArcGIS Feature Service
 *
 * 1. Paste your ArcGIS Feature Layer URL below. It must end in /FeatureServer/0
 *    (or the correct layer number).
 * 2. Set the field names to match the fields in your layer's attribute table.
 * 3. If the layer is secured, see the authentication note below.
 */

const CONFIG = {
  // Example: "https://your-server.example.com/server/rest/services/Event/FeatureServer/0"
  FEATURE_LAYER_URL: "https://pims.nectar.org.in/server/rest/services/Hosted/Delegate_student_accommodation_New_List/FeatureServer",

  // These must be the actual ArcGIS field names, not necessarily their aliases.
  FIELDS: {
    name: "Name",
    phone: "Phone_Number",
    registrationId: "Registration_ID",
    accommodation: "Accommodation",
    roomNumber: "Room_Number"
  },

  // Leave empty for a publicly accessible layer.
  // Do NOT publish a long-lived privileged token in a public GitHub repository.
  TOKEN: ""
};

const form = document.getElementById("searchForm");
const input = document.getElementById("searchInput");
const button = document.getElementById("searchButton");
const statusBox = document.getElementById("status");
const resultsBox = document.getElementById("results");

function setStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.className = isError ? "status error" : "status";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function quoteSql(value) {
  // Escape apostrophes for an ArcGIS SQL string literal.
  return String(value).replace(/'/g, "''");
}

function renderRecord(attributes) {
  const f = CONFIG.FIELDS;
  const name = attributes[f.name] ?? "Participant";
  const rows = [
    ["Phone number", attributes[f.phone]],
    ["Registration ID", attributes[f.registrationId]],
    ["Accommodation", attributes[f.accommodation]],
    ["Room number", attributes[f.roomNumber]]
  ];

  const details = rows.map(([label, value]) => `
    <div>
      <span class="detail-label">${escapeHtml(label)}</span>
      <span class="detail-value">${escapeHtml(value || "Not available")}</span>
    </div>
  `).join("");

  return `
    <article class="result-card">
      <h2>${escapeHtml(name)}</h2>
      <div class="details">${details}</div>
    </article>
  `;
}

async function searchParticipants(searchTerm) {
  if (!CONFIG.FEATURE_LAYER_URL ||
      CONFIG.FEATURE_LAYER_URL.includes("PASTE_YOUR")) {
    throw new Error("Add your ArcGIS Feature Layer URL in script.js first.");
  }

  const f = CONFIG.FIELDS;
  const term = quoteSql(searchTerm.trim());
  const where = `(${f.name} LIKE '%${term}%') OR (${f.phone} = '${term}')`;

  const params = new URLSearchParams({
    f: "json",
    where,
    outFields: [
      f.name, f.phone, f.registrationId, f.accommodation, f.roomNumber
    ].join(","),
    returnGeometry: "false",
    resultRecordCount: "50"
  });

  if (CONFIG.TOKEN) params.set("token", CONFIG.TOKEN);

  const url = `${CONFIG.FEATURE_LAYER_URL.replace(/\/$/, "")}/query?${params}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`ArcGIS request failed (${response.status}).`);

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error.message || "ArcGIS returned an error.");
  }
  return data.features || [];
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const term = input.value.trim();
  resultsBox.innerHTML = "";

  if (!term) {
    setStatus("Please enter a name or phone number.", true);
    return;
  }

  button.disabled = true;
  button.textContent = "Searching…";
  setStatus("Searching participant records…");

  try {
    const features = await searchParticipants(term);
    if (features.length === 0) {
      setStatus("No matching participant was found.");
      return;
    }

    resultsBox.innerHTML = features
      .map(feature => renderRecord(feature.attributes || {}))
      .join("");
    setStatus(`${features.length} matching record${features.length === 1 ? "" : "s"} found.`);
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Something went wrong while searching.", true);
  } finally {
    button.disabled = false;
    button.textContent = "Search";
  }
});
