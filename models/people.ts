export type RecordStatus = "Active" | "Inactive";
export type AttendanceStatus = "Present" | "Late" | "Absent" | "On leave";
export type LeaveStatus = "Pending" | "Approved" | "Rejected";

export type Employee = {
  id: string;
  name: string;
  code: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  birthday: string;
  joinDate: string;
  status: RecordStatus;
};

export type Attendance = {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  note: string;
};

export type LeaveRequest = {
  id: string;
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  requestedOn: string;
};

export type CompanyEvent = {
  id: string;
  title: string;
  eventDate: string;
  startTime: string;
  location: string;
  description: string;
  eventType: string;
};

export type PeopleData = {
  employees: Employee[];
  attendance: Attendance[];
  leaveRequests: LeaveRequest[];
  events: CompanyEvent[];
  demo?: boolean;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasStringFields(value: Record<string, unknown>, fields: string[]) {
  return fields.every((field) => typeof value[field] === "string");
}

export function isEmployee(value: unknown): value is Employee {
  return isRecord(value)
    && hasStringFields(value, [
      "id",
      "name",
      "code",
      "email",
      "phone",
      "department",
      "designation",
      "birthday",
      "joinDate",
    ])
    && (value.status === "Active" || value.status === "Inactive");
}

export function isAttendance(value: unknown): value is Attendance {
  return isRecord(value)
    && hasStringFields(value, ["employeeId", "date", "checkIn", "note"])
    && (value.status === "Present"
      || value.status === "Late"
      || value.status === "Absent"
      || value.status === "On leave");
}

export function isLeaveRequest(value: unknown): value is LeaveRequest {
  return isRecord(value)
    && hasStringFields(value, [
      "id",
      "employeeId",
      "leaveType",
      "startDate",
      "endDate",
      "reason",
      "requestedOn",
    ])
    && (value.status === "Pending" || value.status === "Approved" || value.status === "Rejected");
}

export function isCompanyEvent(value: unknown): value is CompanyEvent {
  return isRecord(value)
    && hasStringFields(value, [
      "id",
      "title",
      "eventDate",
      "startTime",
      "location",
      "description",
      "eventType",
    ]);
}
