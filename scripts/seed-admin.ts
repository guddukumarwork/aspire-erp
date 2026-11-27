
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import crypto from "node:crypto";
import { promisify } from "node:util";
import { MongoClient } from "mongodb";

const pbkdf2 = promisify(crypto.pbkdf2);

async function seedAdmin() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is missing in .env.local");
  }

  const client = new MongoClient(uri);

  try {
    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
      throw new Error("Admin environment variables are missing.");
    }

    if (password.length < 12) {
      throw new Error("Admin password must be at least 12 characters.");
    }

    await client.connect();

    const db = client.db();
    const users = db.collection("users");

    const existingAdmin = await users.findOne({ email });

    if (existingAdmin) {
      console.log("Admin already exists:", email);
      return;
    }

    const passwordSalt = crypto.randomBytes(16).toString("hex");

    const passwordHash = (
      await pbkdf2(password, passwordSalt, 310000, 64, "sha512")
    ).toString("hex");

    await users.insertOne({
      name,
      employeeId: "EMP001",
      email,
      department: "Administration",
      token: null,
      role: "Super Admin",
      location: "Head Office",
      profilePicture: "",
      passwordSalt,
      passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginTime: null,
    });

    console.log("Super Admin created successfully!");
    console.log("Email:", email);

  } catch (error) {
    console.error("Seed error:", error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

seedAdmin();
