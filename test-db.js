//This script is used to test the connection to the MongoDB database using Mongoose. 
// It reads the MongoDB URI from the environment / .env file and attempts to connect to the database. 
// When no URI is configured it falls back to the demo cluster, the same way server.js does.
// If the connection is successful, it logs a success message; 
// if it fails, it logs an error message and exits the process.

const dns = require('dns');
// Force Node.js to use Google's public DNS to resolve addresses, fixing the ECONNREFUSED error on Windows.
dns.setServers(['8.8.8.8', '8.8.4.4']); 

require('dotenv').config();
const mongoose = require('mongoose');

// Use the URI from the environment, otherwise the demo cluster (keeps this script runnable without .env)
const DEFAULT_URI = "mongodb+srv://Cdg111:Chendegao123@cluster0.vxksxkp.mongodb.net/?retryWrites=true&w=majority";
const uri = process.env.MONGODB_URI || DEFAULT_URI;

if (!uri) {
    console.log("❌ Error: MONGODB_URI not found in .env file");
    process.exit(1);
}

console.log("⏳ Attempting to connect to the database...");

// Added a connection timeout. It will throw an error if it cannot connect within 5 seconds, preventing it from hanging indefinitely.
mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
    .then(() => {
        console.log("✅ Congratulations! Database connected successfully! The password and Link are correct!");
        process.exit(0); 
    })
    .catch((err) => {
        console.error("❌ Database connection failed!");
        console.error("Error message:", err.message);
        process.exit(1);
    });
