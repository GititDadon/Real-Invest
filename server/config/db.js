import mongoose from "mongoose";
import { env } from "./env.js";

// Reject query filters on fields that are not in the schema
mongoose.set("strictQuery", true);

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected");
});

mongoose.connection.on("error", (error) => {
  console.error("MongoDB connection error:", error.message);
});

/**
 * Connects to MongoDB.
 * Without MONGO_URI (development only - env.js enforces it in production)
 * the server still starts, so the ReefAPI routes keep working.
 * Returns true when connected.
 */
export async function connectDB() {
  if (!env.MONGO_URI) {
    console.warn(
      "MONGO_URI is not set: running without a database (ReefAPI routes still work)"
    );
    return false;
  }

  // "mongodb+srv://host/realvest?..." names a database; "mongodb+srv://host" does not
  const uriNamesDatabase = /^mongodb(?:\+srv)?:\/\/[^/]+\/[^/?]+/.test(env.MONGO_URI);

  const connection = await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
    dbName: uriNamesDatabase ? undefined : env.MONGO_DB_NAME,
  });

  console.log(
    `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`
  );
  return true;
}

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
