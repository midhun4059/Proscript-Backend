import mongoose from "mongoose";
import { env } from "./env.js";

async function connectDB() {

  try{ 
    
    if (!env.mongoUri) {
    throw new Error("MongoDB connection string is missing");
  }

  await mongoose.connect(env.mongoUri);
  console.log("Database connected here");
  
  return mongoose.connection;
}
catch (error) {
  console.error("Database connection error:", error);
  throw error;
}
}

export { connectDB };
