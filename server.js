const express = require("express");
const path = require("path");
const {getAttractions} = require("./mongo");
const { ObjectId } = require("mongodb");
const app = express();

// Use EJS to build pages from templates in the views folder.
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Render views/index.ejs when someone opens the homepage.
app.get("/", (req, res) => {
    res.render("index", { pageTitle: "Dublin Day Out Finder" });
});
//Let Express read JSON sent by the form
app.use(express.json());
const port = process.env.PORT || 3000;

// Serve the HTML, CSS, JavaScript and photos from the public folder.
app.use(express.static(path.join(__dirname, "public")));

// Return the attractions that match the visitor's filters.
app.get("/api/places", async (req, res) => {
    try {
        const collection = await getAttractions();
        const filter = {};

        // An empty filter matches all eight attractions.
        // When the checkbox is ticked, return only free attractions.
        if (req.query.free === "true") {
            filter.freeEntry = true;
        }

        // If a name was entered, search for it anywhere in the attraction name.
        const search = req.query.search;
        if (typeof search === "string" && search.trim() !== "") {
            // Treat punctuation in the search as ordinary text.
            const text = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.name = { $regex: text, $options: "i" };
        }

        // Read matching documents and sort them alphabetically by name.
        const places = await collection.find(filter).sort({ name: 1 }).toArray();
        res.json(places);
    } catch (error) {
        console.error("Could not load attractions:", error.message);
        res.status(500).json({ message: "Could not load the attractions." });
    }
});//end of app.get
// Create one attraction in MongoDB.
app.post("/api/places", async (req, res) => {
    const { name, category, area, description, freeEntry } = req.body || {};

    // Check the values on the server before saving them.
    const textFields = [name, category, area, description];
    if (textFields.some(value => typeof value !== "string" || !value.trim())) {
        return res.status(400).json({ message: "Please fill in every text field." });
    }

    if (typeof freeEntry !== "boolean") {
        return res.status(400).json({ message: "Please specify the entry type." });
    }

    const place = {
        name: name.trim(),
        category: category.trim(),
        area: area.trim(),
        description: description.trim(),
        freeEntry,
        image: ""
    };

    try {
        const collection = await getAttractions();
        const result = await collection.insertOne(place);

        // Return the new attraction with the ID MongoDB assigned to it.
        res.status(201).json({ ...place, _id: result.insertedId });
    } catch (error) {
        console.error("Could not save attraction:", error.message);
        res.status(500).json({ message: "Could not save the attraction." });
    }
});

// Update the entry type for one attraction, using its MongoDB ID.
app.patch("/api/places/:id", async (req, res) => {
    const id = req.params.id;
    const freeEntry = req.body?.freeEntry;

    // Check both values before sending the update to MongoDB.
    if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid attraction ID." });
    }

    if (typeof freeEntry !== "boolean") {
        return res.status(400).json({ message: "Entry type must be true or false." });
    }

    try {
        const collection = await getAttractions();

        // Find this attraction by ID and change only its freeEntry field.
        const result = await collection.updateOne(
            { _id: new ObjectId(id) },
            { $set: { freeEntry: freeEntry } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ message: "Attraction could not be found." });
        }

        res.json({ message: "Entry type updated." });
    } catch (error) {
        console.error("Could not update attraction:", error.message);
        res.status(500).json({ message: "Could not update the attraction." });
    }
});

// Delete one attraction using its MongoDB ID.
app.delete("/api/places/:id", async (req, res) => {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid attraction ID." });
    }

    try {
        const collection = await getAttractions();
        const result = await collection.deleteOne({ _id: new ObjectId(id) });

        if (result.deletedCount === 0) {
            return res.status(404).json({ message: "Attraction could not be found." });
        }

        res.json({ message: "Attraction deleted." });
    } catch (error) {
        console.error("Could not delete attraction:", error.message);
        res.status(500).json({ message: "Could not delete the attraction." });
    }
});
app.listen(port, () => {
    console.log(`Open http://localhost:${port}/`);
});