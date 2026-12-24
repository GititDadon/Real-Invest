import mongoose from "mongoose";

export default async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!uri) {
    console.error(
      "MONGODB_URI / MONGO_URI is missing. Set it in server/.env to connect to MongoDB."
    );
    return false;
  }

  const options = process.env.MONGO_DB_NAME
    ? { dbName: process.env.MONGO_DB_NAME }
    : undefined;

  try {
    await mongoose.connect(uri, options);
    console.log("MongoDB connected");
    return true;
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    return false;
  }
}