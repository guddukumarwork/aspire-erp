import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { MongoServerError, ObjectId } from "mongodb";
import { getAccessibleCompanyLocations } from "@/constants/company-location";
import { getUserPermissions, type UserPermissions } from "@/constants/module-permissions";
import { getDatabase } from "@/lib/server/mongodb";
import type { ManagedUser, ManagedUserDetails, User } from "@/models/users";

const derivePasswordHash = promisify(pbkdf2);
const passwordIterations = 310_000;
const passwordHashLength = 64;

function getUsersCollection() {
  return getDatabase().then((database) => database.collection<User>("users"));
}

function getDatabaseUserId(id: string) {
  return /^[\da-f]{24}$/i.test(id) ? new ObjectId(id) : id;
}

async function getIndexedUsersCollection() {
  const collection = await getUsersCollection();
  await Promise.all([
    collection.createIndex({ email: 1 }, { unique: true, name: "user_email_unique" }),
    collection.createIndex({ employeeId: 1 }, { unique: true, name: "user_employee_id_unique" }),
  ]);
  return collection;
}

async function createPasswordCredentials(password: string) {
  const passwordSalt = randomBytes(16).toString("hex");
  const passwordHash = (await derivePasswordHash(
    password,
    passwordSalt,
    passwordIterations,
    passwordHashLength,
    "sha512",
  )).toString("hex");
  return { passwordSalt, passwordHash };
}

export async function findUserByEmail(email: string) {
  const collection = await getUsersCollection();
  return collection.findOne({ email: email.trim().toLowerCase() });
}

export async function listManagedUsers(): Promise<ManagedUser[]> {
  const collection = await getUsersCollection();
  const records = await collection.find(
    { role: "User" },
    {
      projection: {
        _id: 1,
        name: 1,
        employeeId: 1,
        email: 1,
        department: 1,
        designation: 1,
        location: 1,
        assignedLocations: 1,
        permissions: 1,
        role: 1,
        createdAt: 1,
        lastLoginTime: 1,
      },
    },
  ).sort({ name: 1, employeeId: 1 }).toArray();
  return records.map((user) => ({
    _id: user._id.toString(),
    name: user.name,
    employeeId: user.employeeId,
    email: user.email,
    department: user.department,
    designation: user.designation,
    location: user.location,
    assignedLocations: getAccessibleCompanyLocations(user.role, user.assignedLocations, user.location),
    permissions: getUserPermissions(user.permissions, user.role),
    role: user.role,
    createdAt: user.createdAt,
    lastLoginTime: user.lastLoginTime,
  }));
}

export async function createUser(
  account: Omit<User, "_id" | "passwordSalt" | "passwordHash" | "createdAt" | "updatedAt" | "lastLoginTime">,
  password: string,
) {
  const collection = await getIndexedUsersCollection();
  const passwordCredentials = await createPasswordCredentials(password);
  const now = new Date();
  const record: User = {
    ...account,
    _id: new ObjectId(),
    ...passwordCredentials,
    createdAt: now,
    updatedAt: now,
    lastLoginTime: null,
  };
  await collection.insertOne(record);
  return record;
}

export async function updateManagedUser(id: string, details: ManagedUserDetails, password?: string) {
  const collection = await getIndexedUsersCollection();
  const changes: Partial<User> = { ...details, updatedAt: new Date() };
  if (password !== undefined) Object.assign(changes, await createPasswordCredentials(password));
  const result = await collection.updateOne({ _id: getDatabaseUserId(id), role: "User" }, { $set: changes });
  return result.matchedCount === 1;
}

export async function updateManagedUserPermissions(id: string, permissions: UserPermissions) {
  const collection = await getUsersCollection();
  const result = await collection.updateOne(
    { _id: getDatabaseUserId(id), role: "User" },
    { $set: { permissions, updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

export async function deleteManagedUser(id: string) {
  const collection = await getUsersCollection();
  const result = await collection.deleteOne({ _id: getDatabaseUserId(id), role: "User" });
  return result.deletedCount === 1;
}

export async function authenticateUser(email: string, password: string) {
  const collection = await getUsersCollection();
  const account = await collection.findOne({ email: email.trim().toLowerCase() });
  if (!account
    || !/^[\da-f]{32}$/i.test(account.passwordSalt)
    || !/^[\da-f]{128}$/i.test(account.passwordHash)) {
    return null;
  }

  const expectedHash = Buffer.from(account.passwordHash, "hex");
  const actualHash = await derivePasswordHash(
    password,
    account.passwordSalt,
    passwordIterations,
    passwordHashLength,
    "sha512",
  );
  if (!timingSafeEqual(actualHash, expectedHash)) return null;

  const lastLoginTime = new Date();
  const result = await collection.updateOne(
    { _id: account._id },
    { $set: { lastLoginTime } },
  );
  if (result.matchedCount !== 1) return null;

  return account;
}

export function isDuplicateUserError(error: unknown) {
  return error instanceof MongoServerError && error.code === 11000;
}
