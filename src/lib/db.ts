import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
console.log("MONGODB_URI exists:", !!process.env.MONGODB_URI);
export async function connectDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI environment variable is not defined. " +
      "Please set it in .env.local file."
    );
  }

  mongoose.connection.on("connected", () => {
    console.log("[DB] Connected to MongoDB Atlas");
  });

  mongoose.connection.on("error", (err) => {
    console.error("[DB] MongoDB connection error:", err);
  });

  await mongoose.connect(MONGODB_URI, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  });

  return mongoose;
}
