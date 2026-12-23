import mongoose from "mongoose";

export default async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!uri) {
    console.warn("MONGODB_URI / MONGO_URI is not set; skipping MongoDB connection.");
    return;
  }

  const options = process.env.MONGO_DB_NAME
    ? { dbName: process.env.MONGO_DB_NAME }
    : undefined;

  try {
    await mongoose.connect(uri, options);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
  }
}