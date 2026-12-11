// Find the three HTML elements we need to work with.
const freeOnly = document.getElementById("free-only");
const message = document.getElementById("message");
const placesList = document.getElementById("places-list");

// Build one card using the information for one attraction.
function createCard(place) {
    const card = document.createElement("article");
    card.className = "place-card";

    const name = document.createElement("h3");
    name.textContent = place.name;

    const details = document.createElement("p");
    details.textContent = place.category + " | " + place.area;

    const description = document.createElement("p");
    description.textContent = place.description;

    const entry = document.createElement("strong");
    entry.textContent = place.freeEntry ? "Free entry" : "Paid entry";

    const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = place.freeEntry ? "Change to paid" : "Change to free";

editButton.addEventListener("click", async () => {
    editButton.disabled = true;

    try {
        // Send the new entry type to the route for this attraction.
        const response = await fetch("/api/places/" + place._id, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ freeEntry: !place.freeEntry })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Update failed.");
        }

        // Reload the cards and charts using the saved database values.
        await loadPlaces();
    } catch (error) {
        message.textContent = "Could not update: " + error.message;
        editButton.disabled = false;
    }
});

const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.textContent = "Delete";

deleteButton.addEventListener("click", async () => {
    // Show the attraction's name so the visitor can check before deleting.
	console.log("Delete clicked:", place.name);
    const confirmed = window.confirm(`Delete "${place.name}"?`);
    if (!confirmed) return;

    deleteButton.disabled = true;

    try {
        const response = await fetch("/api/places/" + place._id, {
            method: "DELETE"
        });

        if (!response.ok) {
            throw new Error("Delete failed (HTTP " + response.status + ").");
        }

        // Reload the cards, count and charts from MongoDB.
        await loadPlaces();
    } catch (error) {
        message.textContent = error.message;
        deleteButton.disabled = false;
    }
});

card.append(name, details, description, entry, editButton, deleteButton);
return card;
}
// Count the free and paid attractions and update both bars.
function updateEntryChart(places) {
    const total = places.length;
    const freeCount = places.filter(place => place.freeEntry).length;
    const paidCount = total - freeCount;

    const freeBar = document.getElementById("free-bar");
    const paidBar = document.getElementById("paid-bar");

    // Both bars use the same scale: the number of places on screen.
    // A maximum of 1 keeps the bars valid if there are zero results.
    freeBar.max = Math.max(total, 1);
    paidBar.max = Math.max(total, 1);

    freeBar.value = freeCount;
    paidBar.value = paidCount;

    // Show the exact counts beside the bars.
    document.getElementById("free-count").textContent = freeCount;
    document.getElementById("paid-count").textContent = paidCount;

    document.getElementById("entry-chart").hidden = false;
}

function updateCategoryChart(places) {
    const categoryBars = document.getElementById("category-bars");
    const counts = new Map();

    // Count how many visible attractions belong to each category.
    for (const place of places) {
        const previousCount = counts.get(place.category) || 0;
        counts.set(place.category, previousCount + 1);
    }

    // Clear the previous bars each time the filter changes.
    categoryBars.replaceChildren();

    for (const [category, count] of counts) {
        const row = document.createElement("div");
        row.className = "chart-row";

        const label = document.createElement("span");
        label.textContent = category;

        const bar = document.createElement("progress");
        bar.max = places.length;
        bar.value = count;
        bar.setAttribute("aria-label", category);

        const number = document.createElement("span");
        number.textContent = count;

        row.append(label, bar, number);
        categoryBars.appendChild(row);
    }

    document.getElementById("category-chart").hidden = places.length === 0;
}
// Ask the server for places and display the results.
async function loadPlaces() {
    let url = "/api/places";

    if (freeOnly.checked) {
        url = "/api/places?free=true";
    }

    message.textContent = "Loading places...";
    freeOnly.disabled = true;

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Could not load places.");
        }

        // Turn the server's JSON response into a JavaScript array.
        const places = await response.json();
		updateEntryChart(places);
		updateCategoryChart(places)
        // Clear the old cards before displaying the new results.
        placesList.replaceChildren();

        for (const place of places) {
            placesList.appendChild(createCard(place));
        }

        message.textContent = "Places found: " + places.length;
    } catch (error) {
		document.getElementById("entry-chart").hidden = true;
		document.getElementById("category-chart").hidden = true;
        placesList.replaceChildren();
        message.textContent = "Could not load the places. Please try again.";
    } finally {
        freeOnly.disabled = false;
    }
}

// Update the cards whenever the visitor ticks or unticks the box.
freeOnly.addEventListener("change", loadPlaces);

// Show all five places when the webpage first opens.
loadPlaces();
const addForm = document.getElementById("add-place-form");
const addMessage = document.getElementById("add-message");

addForm.addEventListener("submit", async event => {
    event.preventDefault();

    const fields = new FormData(addForm);
    const place = {
        name: fields.get("name"),
        category: fields.get("category"),
        area: fields.get("area"),
        description: fields.get("description"),
        freeEntry: fields.has("freeEntry")
    };

    const saveButton = addForm.querySelector("button");
    saveButton.disabled = true;
    addMessage.textContent = "Saving…";

    try {
        const response = await fetch("/api/places", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(place)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Could not save the attraction.");
        }

        addForm.reset();
        addMessage.textContent = result.name + " was saved.";
        await loadPlaces(); // Refresh the cards and both charts.
    } catch (error) {
        addMessage.textContent = error.message;
    } finally {
        saveButton.disabled = false;
    }
});
