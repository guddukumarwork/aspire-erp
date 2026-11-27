import type { ObjectId } from "mongodb";
import type { CompanyLocation } from "@/constants/company-location";
import type { UserPermissions } from "@/constants/module-permissions";

export type User = {
  _id: string | ObjectId;
  name: string;
  employeeId: string;
  email: string;
  department: string;
  designation: string;
  token: string | null;
  role: "Super Admin" | "User";
  location: string;
  assignedLocations?: CompanyLocation[];
  permissions?: UserPermissions;
  profilePicture: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
  lastLoginTime: Date | null;
};

export type UserProfile = Pick<
  User,
  "name" | "employeeId" | "email" | "department" | "designation" | "location" | "role" | "profilePicture"
> & { assignedLocations: CompanyLocation[]; permissions: UserPermissions };

export type ManagedUser = Omit<
  Pick<
    User,
    "_id" | "name" | "employeeId" | "email" | "department" | "designation" | "location" | "role" | "createdAt" | "lastLoginTime"
  >,
  "_id"
> & { _id: string; assignedLocations: CompanyLocation[]; permissions: UserPermissions };

export type ManagedUserDetails = Pick<
  User,
  "name" | "employeeId" | "email" | "department" | "designation" | "location" | "assignedLocations"
> & { assignedLocations: CompanyLocation[] };
