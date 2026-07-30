/**
 * One-time migration script to drop the stale {userId, platform} unique index
 * from the accounts collection.
 *
 * The current schema defines {userId, platform, platformUserId} as the unique
 * compound key, but the old {userId, platform} index was never dropped by
 * Mongoose (it only adds indexes, never removes them). This causes E11000
 * duplicate-key errors when trying to add a second account of the same platform.
 *
 * Run: npx tsx scripts/fix-account-index.ts
 */
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb+srv://jayrajsinhjadavharichtech_db_user:ccBlOjRJ6guRA8P3@cluster1.i32wuv3.mongodb.net/Social-media?retryWrites=true&w=majority&appName=Cluster1";

async function run() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(MONGODB_URI);
  console.log("Connected.");

  const db = mongoose.connection.db!;
  const collection = db.collection("accounts");

  // List current indexes
  const indexes = await collection.indexes();
  console.log("\n=== Current indexes ===");
  indexes.forEach((idx) => {
    console.log(`  ${idx.name}: ${JSON.stringify(idx.key)} ${idx.unique ? "(UNIQUE)" : ""}`);
  });

  // Find the stale {userId: 1, platform: 1} index (without platformUserId)
  const staleIndex = indexes.find(
    (idx) =>
      idx.unique &&
      Object.keys(idx.key).length === 2 &&
      idx.key.userId === 1 &&
      idx.key.platform === 1 &&
      !idx.key.platformUserId
  );

  if (staleIndex) {
    console.log(`\nDropping stale index: ${staleIndex.name} (${JSON.stringify(staleIndex.key)})`);
    await collection.dropIndex(staleIndex.name!);
    console.log("Dropped successfully.");
  } else {
    console.log("\nNo stale {userId, platform} index found. Already clean.");
  }

  // Ensure the correct 3-field index exists
  await collection.createIndex(
    { userId: 1, platform: 1, platformUserId: 1 },
    { unique: true, name: "userId_1_platform_1_platformUserId_1" }
  );
  console.log("Ensured {userId, platform, platformUserId} unique index exists.");

  // Final state
  const finalIndexes = await collection.indexes();
  console.log("\n=== Final indexes ===");
  finalIndexes.forEach((idx) => {
    console.log(`  ${idx.name}: ${JSON.stringify(idx.key)} ${idx.unique ? "(UNIQUE)" : ""}`);
  });

  await mongoose.disconnect();
  console.log("\nDone. Disconnecting.");
  process.exit(0);
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
