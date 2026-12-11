const { MongoClient } = require("mongodb");

// Use the local MongoDB server you opened in Compass.
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const client = new MongoClient(uri);

// Open the database and return the collection containing our attractions.
async function getAttractions() {
    await client.connect();
    return client.db("dublin_day_out_finder").collection("attracations");
}

// Let other files use the connection.
module.exports = { client, getAttractions };