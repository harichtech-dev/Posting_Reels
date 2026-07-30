import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
console.log("MONGODB_URI exists:", !!process.env.MONGODB_URI);

let indexesSynced = false;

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

  if (!indexesSynced) {
    try {
      const { Account } = await import("@/models/Account");
      await Account.syncIndexes();
      indexesSynced = true;
      console.log("[DB] Account indexes synced successfully");
      const indexes = await Account.collection.indexes();
      console.log("[DB] Account indexes:", JSON.stringify(indexes.map(i => i.key)));
    } catch (err) {
      // Log but don't block app startup — the app can still function,
      // but the old index may cause duplicate-key errors on second accounts.
      console.error("[DB] Failed to sync Account indexes:", err);
      console.error("[DB] If you see E11000 duplicate key errors, run: npx tsx scripts/fix-account-index.ts");
    }
  }

  return mongoose;
}
