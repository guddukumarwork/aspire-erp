"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type PeopleSection = "employees" | "attendance" | "leave" | "events" | "birthdays";
type RecordStatus = "Active" | "Inactive";
type AttendanceStatus = "Present" | "Late" | "Absent" | "On leave";
type LeaveStatus = "Pending" | "Approved" | "Rejected";

type Employee = {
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

type Attendance = {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  note: string;
};

type LeaveRequest = {
  id: string;
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  requestedOn: string;
};

type CompanyEvent = {
  id: string;
  title: string;
  eventDate: string;
  startTime: string;
  location: string;
  description: string;
  eventType: string;
};

type PeopleData = {
  employees: Employee[];
  attendance: Attendance[];
  leaveRequests: LeaveRequest[];
  events: CompanyEvent[];
  demo?: boolean;
};

type PeopleDraft = Record<string, string>;

const storageKey = "aspire-erp-people-data";
const storageUnavailable = "__aspire_erp_people_storage_unavailable__";
const storageChangedEvent = "aspire-erp-people-updated";
const sectionChangedEvent = "aspire-erp-people-section-updated";

const sections: { id: PeopleSection; label: string; icon: string }[] = [
  { id: "employees", label: "Employees", icon: "♙" },
  { id: "attendance", label: "Attendance", icon: "◷" },
  { id: "leave", label: "Leave", icon: "▤" },
  { id: "events", label: "Events", icon: "▦" },
  { id: "birthdays", label: "Birthdays", icon: "✳" },
];

const navigation = [
  { icon: "▦", label: "Master", href: "/masters" },
  { icon: "▤", label: "Inword", href: "/dashboard#overview" },
  { icon: "▧", label: "Outword", href: "/dashboard#overview" },
  { icon: "▥", label: "MIS", href: "/dashboard#overview" },
];

const blankEmployee: PeopleDraft = {
  name: "",
  code: "",
  email: "",
  phone: "",
  department: "",
  designation: "",
  birthday: "",
  joinDate: todayLocal(),
  status: "Active",
  employeeId: "",
  leaveType: "Casual leave",
  startDate: todayLocal(),
  endDate: todayLocal(),
  reason: "",
  title: "",
  eventDate: todayLocal(),
  startTime: "10:00",
  location: "",
  description: "",
  eventType: "Team gathering",
};

function todayLocal() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function currentMonthLocal() {
  return todayLocal().slice(0, 7);
}

function monthDates(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return [];
  const count = new Date(year, monthNumber, 0).getDate();
  return Array.from({ length: count }, (_, index) => {
    const day = index + 1;
    const date = `${year}-${String(monthNumber).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { date, day, weekday: new Date(year, monthNumber - 1, day).getDay() };
  });
}

function offsetDate(days: number) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function birthdayAfter(days: number, birthYear: number) {
  const date = new Date(`${offsetDate(days)}T12:00:00`);
  return `${birthYear}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function createDemoData(): PeopleData {
  const employees: Employee[] = [
    { id: "demo-employee-01", name: "Maya Patel", code: "ASP-1001", email: "maya.patel@example.com", phone: "+91 98765 10001", department: "Engineering", designation: "Software Engineer", birthday: birthdayAfter(1, 1995), joinDate: "2022-03-14", status: "Active" },
    { id: "demo-employee-02", name: "Arjun Mehta", code: "ASP-1002", email: "arjun.mehta@example.com", phone: "+91 98765 10002", department: "Finance", designation: "Finance Manager", birthday: birthdayAfter(4, 1990), joinDate: "2021-08-02", status: "Active" },
    { id: "demo-employee-03", name: "Priya Nair", code: "ASP-1003", email: "priya.nair@example.com", phone: "+91 98765 10003", department: "People", designation: "HR Executive", birthday: birthdayAfter(8, 1997), joinDate: "2023-01-09", status: "Active" },
    { id: "demo-employee-04", name: "Rohan Shah", code: "ASP-1004", email: "rohan.shah@example.com", phone: "+91 98765 10004", department: "Sales", designation: "Account Executive", birthday: birthdayAfter(14, 1993), joinDate: "2022-11-21", status: "Active" },
    { id: "demo-employee-05", name: "Ananya Rao", code: "ASP-1005", email: "ananya.rao@example.com", phone: "+91 98765 10005", department: "Marketing", designation: "Marketing Specialist", birthday: birthdayAfter(21, 1996), joinDate: "2024-02-12", status: "Active" },
    { id: "demo-employee-06", name: "Karan Desai", code: "ASP-1006", email: "karan.desai@example.com", phone: "+91 98765 10006", department: "Operations", designation: "Operations Lead", birthday: birthdayAfter(35, 1991), joinDate: "2020-06-15", status: "Active" },
    { id: "demo-employee-07", name: "Isha Kapoor", code: "ASP-1007", email: "isha.kapoor@example.com", phone: "+91 98765 10007", department: "Design", designation: "Product Designer", birthday: birthdayAfter(50, 1998), joinDate: "2023-09-04", status: "Active" },
    { id: "demo-employee-08", name: "Dev Malhotra", code: "ASP-1008", email: "dev.malhotra@example.com", phone: "+91 98765 10008", department: "Engineering", designation: "QA Analyst", birthday: birthdayAfter(65, 1994), joinDate: "2021-12-06", status: "Inactive" },
  ];

  return {
    demo: true,
    employees,
    attendance: [
      { employeeId: employees[0].id, date: todayLocal(), status: "Present", checkIn: "08:52", note: "" },
      { employeeId: employees[1].id, date: todayLocal(), status: "Present", checkIn: "09:04", note: "" },
      { employeeId: employees[2].id, date: todayLocal(), status: "Late", checkIn: "09:32", note: "" },
      { employeeId: employees[3].id, date: todayLocal(), status: "Present", checkIn: "08:47", note: "" },
      { employeeId: employees[4].id, date: todayLocal(), status: "On leave", checkIn: "", note: "" },
      { employeeId: employees[5].id, date: todayLocal(), status: "Present", checkIn: "08:58", note: "" },
      { employeeId: employees[6].id, date: todayLocal(), status: "Absent", checkIn: "", note: "" },
    ],
    leaveRequests: [
      { id: "demo-leave-01", employeeId: employees[2].id, leaveType: "Casual leave", startDate: offsetDate(3), endDate: offsetDate(4), reason: "Family commitment", status: "Pending", requestedOn: todayLocal() },
      { id: "demo-leave-02", employeeId: employees[5].id, leaveType: "Annual leave", startDate: offsetDate(12), endDate: offsetDate(16), reason: "Planned family holiday", status: "Approved", requestedOn: offsetDate(-5) },
      { id: "demo-leave-03", employeeId: employees[1].id, leaveType: "Sick leave", startDate: offsetDate(-8), endDate: offsetDate(-7), reason: "Medical appointment", status: "Approved", requestedOn: offsetDate(-9) },
    ],
    events: [
      { id: "demo-event-01", title: "Aspire team town hall", eventDate: offsetDate(5), startTime: "10:30", location: "Main conference room", description: "Company updates, team announcements, and an open Q&A.", eventType: "Town hall" },
      { id: "demo-event-02", title: "Festival lunch", eventDate: offsetDate(14), startTime: "13:00", location: "Aspire office", description: "An afternoon to celebrate together over lunch.", eventType: "Celebration" },
      { id: "demo-event-03", title: "Product planning workshop", eventDate: offsetDate(25), startTime: "09:30", location: "Meeting room B", description: "Quarterly roadmap planning with product and engineering.", eventType: "Training" },
    ],
  };
}

function getSnapshot() {
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch {
    return storageUnavailable;
  }
}

function getServerSnapshot() {
  return null;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function getSectionSnapshot(): PeopleSection {
  const section = window.location.hash.slice(1);
  return sections.some((item) => item.id === section) ? section as PeopleSection : "employees";
}

function getServerSectionSnapshot(): PeopleSection {
  return "employees";
}

function subscribeToSection(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(sectionChangedEvent, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(sectionChangedEvent, onChange);
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isEmployee(value: unknown): value is Employee {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.name === "string"
    && typeof value.code === "string"
    && typeof value.email === "string"
    && typeof value.phone === "string"
    && typeof value.department === "string"
    && typeof value.designation === "string"
    && typeof value.birthday === "string"
    && typeof value.joinDate === "string"
    && (value.status === "Active" || value.status === "Inactive");
}

function isAttendance(value: unknown): value is Attendance {
  if (!isRecord(value)) return false;
  return typeof value.employeeId === "string"
    && typeof value.date === "string"
    && (value.status === "Present" || value.status === "Late" || value.status === "Absent" || value.status === "On leave")
    && typeof value.checkIn === "string"
    && typeof value.note === "string";
}

function isLeaveRequest(value: unknown): value is LeaveRequest {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.employeeId === "string"
    && typeof value.leaveType === "string"
    && typeof value.startDate === "string"
    && typeof value.endDate === "string"
    && typeof value.reason === "string"
    && (value.status === "Pending" || value.status === "Approved" || value.status === "Rejected")
    && typeof value.requestedOn === "string";
}

function isCompanyEvent(value: unknown): value is CompanyEvent {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.title === "string"
    && typeof value.eventDate === "string"
    && typeof value.startTime === "string"
    && typeof value.location === "string"
    && typeof value.description === "string"
    && typeof value.eventType === "string";
}

function loadData(snapshot: string | null): { data: PeopleData; error: string } {
  const empty: PeopleData = { employees: [], attendance: [], leaveRequests: [], events: [] };
  if (snapshot === null) return { data: empty, error: "" };
  if (snapshot === "") return { data: createDemoData(), error: "" };
  if (snapshot === storageUnavailable) return { data: empty, error: "Browser storage is unavailable. Enable storage to use HR & People." };
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isRecord(parsed)
      || !Array.isArray(parsed.employees) || !parsed.employees.every(isEmployee)
      || !Array.isArray(parsed.attendance) || !parsed.attendance.every(isAttendance)
      || !Array.isArray(parsed.leaveRequests) || !parsed.leaveRequests.every(isLeaveRequest)
      || !Array.isArray(parsed.events) || !parsed.events.every(isCompanyEvent)) {
      throw new Error("Invalid people records");
    }
    return { data: parsed as PeopleData, error: "" };
  } catch {
    return { data: empty, error: "Saved HR data has an invalid format. Clear this browser's saved HR data to continue." };
  }
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function getUpcomingBirthday(birthday: string, today: Date) {
  const [, monthValue, dayValue] = birthday.split("-").map(Number);
  if (!monthValue || !dayValue) return null;
  const month = monthValue - 1;
  let next = new Date(today.getFullYear(), month, dayValue);
  next.setHours(0, 0, 0, 0);
  if (next < today) next = new Date(today.getFullYear() + 1, month, dayValue);
  const days = Math.round((next.getTime() - today.getTime()) / 86400000);
  const birthYear = Number(birthday.slice(0, 4));
  const age = birthYear ? next.getFullYear() - birthYear : null;
  return { date: next, days, age };
}

function countLeaveDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return Number.isFinite(days) && days > 0 ? days : 0;
}

function sectionCount(section: PeopleSection, data: PeopleData) {
  if (section === "employees") return data.employees.filter((employee) => employee.status === "Active").length;
  if (section === "attendance") return data.attendance.filter((record) => record.date === todayLocal() && (record.status === "Present" || record.status === "Late")).length;
  if (section === "leave") return data.leaveRequests.filter((request) => request.status === "Pending").length;
  if (section === "events") return data.events.filter((event) => event.eventDate >= todayLocal()).length;
  return data.employees.filter((employee) => employee.status === "Active" && Boolean(employee.birthday)).length;
}

export default function PeoplePage() {
  const router = useRouter();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const section = useSyncExternalStore(subscribeToSection, getSectionSnapshot, getServerSectionSnapshot);
  const loaded = useMemo(() => loadData(snapshot), [snapshot]);
  const data = loaded.data;
  const [search, setSearch] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(todayLocal());
  const [attendanceMonth, setAttendanceMonth] = useState(currentMonthLocal());
  const [attendanceView, setAttendanceView] = useState<"daily" | "monthly">("daily");
  const [employeeStatus, setEmployeeStatus] = useState<"all" | RecordStatus>("all");
  const [employeeDepartment, setEmployeeDepartment] = useState("all");
  const [employeeDesignation, setEmployeeDesignation] = useState("all");
  const [leaveStatus, setLeaveStatus] = useState<"all" | LeaveStatus>("all");
  const [dialog, setDialog] = useState<"employee" | "leave" | "event" | null>(null);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PeopleDraft>(blankEmployee);
  const [actionError, setActionError] = useState("");
  const employees = data.employees;
  const activeEmployees = useMemo(
    () => employees.filter((employee) => employee.status === "Active").sort((left, right) => left.name.localeCompare(right.name)),
    [employees],
  );
  const employeeDepartments = useMemo(
    () => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort((left, right) => left.localeCompare(right)),
    [employees],
  );
  const employeeDesignations = useMemo(
    () => [...new Set(employees.map((employee) => employee.designation).filter(Boolean))].sort((left, right) => left.localeCompare(right)),
    [employees],
  );

  const visibleEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees
      .filter((employee) => employeeStatus === "all" || employee.status === employeeStatus)
      .filter((employee) => employeeDepartment === "all" || employee.department === employeeDepartment)
      .filter((employee) => employeeDesignation === "all" || employee.designation === employeeDesignation)
      .filter((employee) => !query || [employee.name, employee.code, employee.email, employee.phone, employee.department, employee.designation].some((value) => value.toLowerCase().includes(query)))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [employeeDepartment, employeeDesignation, employeeStatus, employees, search]);

  const attendanceByEmployee = useMemo(
    () => new Map(data.attendance.filter((record) => record.date === attendanceDate).map((record) => [record.employeeId, record])),
    [attendanceDate, data.attendance],
  );
  const attendanceMonthDates = useMemo(() => monthDates(attendanceMonth), [attendanceMonth]);
  const attendanceByEmployeeAndDate = useMemo(
    () => new Map(data.attendance.filter((record) => record.date.startsWith(`${attendanceMonth}-`)).map((record) => [`${record.employeeId}:${record.date}`, record])),
    [attendanceMonth, data.attendance],
  );
  const monthlyAttendanceTotals = useMemo(() => [...attendanceByEmployeeAndDate.values()].reduce(
    (totals, record) => {
      if (record.status === "Present") totals.present += 1;
      else if (record.status === "Late") totals.late += 1;
      else if (record.status === "Absent") totals.absent += 1;
      else totals.onLeave += 1;
      return totals;
    },
    { present: 0, late: 0, absent: 0, onLeave: 0 },
  ), [attendanceByEmployeeAndDate]);
  const attendanceTotals = useMemo(() => [...attendanceByEmployee.values()].reduce(
    (totals, record) => {
      if (record.status === "Present") totals.present += 1;
      else if (record.status === "Late") totals.late += 1;
      else if (record.status === "Absent") totals.absent += 1;
      else totals.onLeave += 1;
      return totals;
    },
    { present: 0, late: 0, absent: 0, onLeave: 0 },
  ), [attendanceByEmployee]);

  const visibleLeave = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.leaveRequests
      .filter((request) => leaveStatus === "all" || request.status === leaveStatus)
      .filter((request) => {
        const employee = employees.find((item) => item.id === request.employeeId);
        return !query || [employee?.name ?? "", employee?.code ?? "", request.leaveType, request.reason].some((value) => value.toLowerCase().includes(query));
      })
      .sort((left, right) => right.requestedOn.localeCompare(left.requestedOn));
  }, [data.leaveRequests, employees, leaveStatus, search]);

  const visibleEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.events
      .filter((event) => !query || [event.title, event.location, event.description, event.eventType].some((value) => value.toLowerCase().includes(query)))
      .sort((left, right) => left.eventDate.localeCompare(right.eventDate) || left.startTime.localeCompare(right.startTime));
  }, [data.events, search]);

  const birthdays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return activeEmployees
      .map((employee) => ({ employee, upcoming: getUpcomingBirthday(employee.birthday, today) }))
      .filter((entry): entry is { employee: Employee; upcoming: NonNullable<ReturnType<typeof getUpcomingBirthday>> } => entry.upcoming !== null)
      .sort((left, right) => left.upcoming.days - right.upcoming.days || left.employee.name.localeCompare(right.employee.name));
  }, [activeEmployees]);

  function save(nextData: PeopleData) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ ...nextData, demo: false }));
      setActionError("");
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("Your changes could not be saved in this browser. Check available storage and try again.");
    }
  }

  function openEmployee(employee?: Employee) {
    setActionError("");
    if (!employee) {
      setEditingEmployeeId(null);
      setDraft({ ...blankEmployee, joinDate: todayLocal() });
    } else {
      setEditingEmployeeId(employee.id);
      setDraft({
        ...blankEmployee,
        name: employee.name,
        code: employee.code,
        email: employee.email,
        phone: employee.phone,
        department: employee.department,
        designation: employee.designation,
        birthday: employee.birthday,
        joinDate: employee.joinDate,
        status: employee.status,
      });
    }
    setDialog("employee");
  }

  function openLeave() {
    setActionError("");
    setDraft({ ...blankEmployee, employeeId: activeEmployees[0]?.id ?? "", startDate: todayLocal(), endDate: todayLocal() });
    setDialog("leave");
  }

  function openEvent() {
    setActionError("");
    setDraft({ ...blankEmployee, eventDate: todayLocal() });
    setDialog("event");
  }

  function saveDialog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (dialog === "employee") {
      const code = String(formData.get("code")).trim();
      if (employees.some((employee) => employee.id !== editingEmployeeId && employee.code.toLowerCase() === code.toLowerCase())) {
        setActionError("This employee ID is already in use. Enter a unique employee ID.");
        return;
      }
      const employee: Employee = {
        id: editingEmployeeId ?? crypto.randomUUID(),
        name: String(formData.get("name")).trim(),
        code,
        email: String(formData.get("email")).trim(),
        phone: String(formData.get("phone")).trim(),
        department: String(formData.get("department")).trim(),
        designation: String(formData.get("designation")).trim(),
        birthday: String(formData.get("birthday")),
        joinDate: String(formData.get("joinDate")),
        status: String(formData.get("status")) === "Inactive" ? "Inactive" : "Active",
      };
      save({
        ...data,
        employees: editingEmployeeId
          ? employees.map((record) => record.id === editingEmployeeId ? employee : record)
          : [...employees, employee],
      });
      setDialog(null);
    } else if (dialog === "leave") {
      const employeeId = String(formData.get("employeeId"));
      const startDate = String(formData.get("startDate"));
      const endDate = String(formData.get("endDate"));
      if (!activeEmployees.some((employee) => employee.id === employeeId)) {
        setActionError("Select an active employee for this leave request.");
        return;
      }
      if (countLeaveDays(startDate, endDate) < 1) {
        setActionError("The leave end date must be on or after the start date.");
        return;
      }
      const request: LeaveRequest = {
        id: crypto.randomUUID(),
        employeeId,
        leaveType: String(formData.get("leaveType")),
        startDate,
        endDate,
        reason: String(formData.get("reason")).trim(),
        status: "Pending",
        requestedOn: todayLocal(),
      };
      save({ ...data, leaveRequests: [request, ...data.leaveRequests] });
      setDialog(null);
    } else if (dialog === "event") {
      const newEvent: CompanyEvent = {
        id: crypto.randomUUID(),
        title: String(formData.get("title")).trim(),
        eventDate: String(formData.get("eventDate")),
        startTime: String(formData.get("startTime")),
        location: String(formData.get("location")).trim(),
        description: String(formData.get("description")).trim(),
        eventType: String(formData.get("eventType")),
      };
      save({ ...data, events: [newEvent, ...data.events] });
      setDialog(null);
    }
  }

  function setAttendance(employeeId: string, status: AttendanceStatus) {
    const previous = data.attendance.find((record) => record.employeeId === employeeId && record.date === attendanceDate);
    const updated: Attendance = {
      employeeId,
      date: attendanceDate,
      status,
      checkIn: status === "Present" || status === "Late" ? previous?.checkIn ?? "" : "",
      note: previous?.note ?? "",
    };
    save({
      ...data,
      attendance: previous
        ? data.attendance.map((record) => record.employeeId === employeeId && record.date === attendanceDate ? updated : record)
        : [...data.attendance, updated],
    });
  }

  function setCheckInTime(employeeId: string, checkIn: string) {
    const previous = attendanceByEmployee.get(employeeId);
    if (!previous || (previous.status !== "Present" && previous.status !== "Late")) return;
    save({
      ...data,
      attendance: data.attendance.map((record) => record.employeeId === employeeId && record.date === attendanceDate
        ? { ...record, checkIn }
        : record),
    });
  }

  function updateLeaveStatus(requestId: string, status: LeaveStatus) {
    save({
      ...data,
      leaveRequests: data.leaveRequests.map((request) => request.id === requestId ? { ...request, status } : request),
    });
  }

  function deleteEvent(eventId: string) {
    if (window.confirm("Delete this company event? This cannot be undone.")) {
      save({ ...data, events: data.events.filter((event) => event.id !== eventId) });
    }
  }

  const selectedSection = sections.find((item) => item.id === section) ?? sections[0];
  const showSearch = section === "employees" || section === "leave" || section === "events";
  const primaryAction = section === "employees" ? "employee" : section === "leave" ? "leave" : section === "events" ? "event" : null;

  function navigateSection(nextSection: PeopleSection) {
    setSearch("");
    setActionError("");
    if (section !== nextSection) router.push(`/people#${nextSection}`, { scroll: false });
    window.setTimeout(() => window.dispatchEvent(new Event(sectionChangedEvent)), 100);
  }

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => item.label === "Master" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Master submenu">
                <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
                <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
                <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
                <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
                <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
                <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
                <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
                <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
                <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              </div>
            </details>
          ) : item.label === "Inword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Inword submenu">
                <Link className="nav-subitem" href="/incoming-from-ir" data-label="Incoming from IR">
                  <span aria-hidden="true">↘</span>
                  Incoming from IR
                </Link>
                <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Incoming Material</Link>
              </div>
            </details>
          ) : item.label === "Outword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Outword submenu">
                <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
                <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
                <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
              </div>
            </details>
          ) : (
            <Link className="nav-item" href={item.href} key={item.label} data-label={item.label}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</Link>
          ))}
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><b>HR &amp; People</b><span>/</span><b>{selectedSection.label}</b></div>
          <div className="topbar-actions">
            <div className="search-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg><input aria-label="Search" placeholder="Search anything..." /><kbd>⌘ K</kbd></div>
            <button className="icon-button notification-button" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg><i /></button>
            <span className="topbar-avatar">AK</span>
          </div>
        </header>

        <div className="dashboard-content people-content">
          <div className="people-heading">
            <div><span className="eyebrow">PEOPLE OPERATIONS</span><h1>HR &amp; People</h1><p>Employees, attendance, leave, events, and team celebrations.</p></div>
            {primaryAction && <button className="account-action income-action" onClick={() => primaryAction === "employee" ? openEmployee() : primaryAction === "leave" ? openLeave() : openEvent()}><span>＋</span> {primaryAction === "employee" ? "Add employee" : primaryAction === "leave" ? "Request leave" : "Create event"}</button>}
          </div>
          {(loaded.error || actionError) && <div className="storage-notice" role="alert">{actionError || loaded.error}</div>}
          {data.demo && <div className="demo-data-notice"><span aria-hidden="true">✳</span><span><b>Sample data is showing.</b> These fictional HR records are for preview; edit or add records to start saving your company&apos;s own data on this device.</span></div>}

          <section className="people-summary-grid" aria-label="People operations summary">
            <article className="people-summary-card"><span className="people-summary-icon people-teal">♙</span><span><small>Active employees</small><strong>{employees.filter((employee) => employee.status === "Active").length}</strong></span></article>
            <article className="people-summary-card"><span className="people-summary-icon people-blue">✓</span><span><small>Checked in today</small><strong>{data.attendance.filter((record) => record.date === todayLocal() && (record.status === "Present" || record.status === "Late")).length}</strong></span></article>
            <article className="people-summary-card"><span className="people-summary-icon people-orange">◷</span><span><small>Leave requests pending</small><strong>{data.leaveRequests.filter((request) => request.status === "Pending").length}</strong></span></article>
            <article className="people-summary-card"><span className="people-summary-icon people-violet">▦</span><span><small>Upcoming events</small><strong>{data.events.filter((event) => event.eventDate >= todayLocal()).length}</strong></span></article>
          </section>

          <section className="panel people-panel">
            <div className="people-tabs" aria-label="HR and people sections">
              {sections.map((item) => (
                <button className={section === item.id ? "selected" : ""} key={item.id} onClick={() => navigateSection(item.id)}>
                  <span>{item.icon}</span><span>{item.label}</span><small>{sectionCount(item.id, data)}</small>
                </button>
              ))}
            </div>

            <div className="people-section-heading">
              <div><h2>{selectedSection.label}</h2><p>{section === "employees" ? "Employee profiles and company directory." : section === "attendance" ? "Record attendance for any workday." : section === "leave" ? "Review requests and track leave decisions." : section === "events" ? "Plan and share company events." : "Celebrate your team with upcoming birthdays."}</p></div>
              {primaryAction && <button className="account-action income-action" onClick={() => primaryAction === "employee" ? openEmployee() : primaryAction === "leave" ? openLeave() : openEvent()}><span>＋</span> {primaryAction === "employee" ? "Add employee" : primaryAction === "leave" ? "Request leave" : "Create event"}</button>}
            </div>

            {(showSearch || section === "attendance") && (
              <div className="people-toolbar">
                {showSearch && <label className="transaction-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={section === "employees" ? "Search by name or employee ID..." : `Search ${selectedSection.label.toLowerCase()}...`} aria-label={`Search ${selectedSection.label.toLowerCase()}`} /></label>}
                {section === "employees" && <>
                  <label className="people-filter"><span>Department</span><select value={employeeDepartment} onChange={(event) => setEmployeeDepartment(event.target.value)} aria-label="Filter employees by department"><option value="all">All departments</option>{employeeDepartments.map((department) => <option key={department} value={department}>{department}</option>)}</select></label>
                  <label className="people-filter"><span>Job title</span><select value={employeeDesignation} onChange={(event) => setEmployeeDesignation(event.target.value)} aria-label="Filter employees by job title"><option value="all">All job titles</option>{employeeDesignations.map((designation) => <option key={designation} value={designation}>{designation}</option>)}</select></label>
                  <label className="people-filter"><span>Status</span><select value={employeeStatus} onChange={(event) => setEmployeeStatus(event.target.value as "all" | RecordStatus)} aria-label="Filter employees by status"><option value="all">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
                </>}
                {section === "leave" && <label className="people-filter"><span>Status</span><select value={leaveStatus} onChange={(event) => setLeaveStatus(event.target.value as "all" | LeaveStatus)} aria-label="Filter leave by status"><option value="all">All statuses</option><option value="Pending">Pending</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option></select></label>}
                {section === "attendance" && <>
                  <div className="attendance-view-switch" aria-label="Attendance view">
                    <button type="button" className={attendanceView === "daily" ? "selected" : ""} onClick={() => setAttendanceView("daily")}>Daily</button>
                    <button type="button" className={attendanceView === "monthly" ? "selected" : ""} onClick={() => setAttendanceView("monthly")}>Monthly</button>
                  </div>
                  {attendanceView === "daily"
                    ? <label className="people-date-filter"><span>Attendance date</span><input type="date" value={attendanceDate} onChange={(event) => setAttendanceDate(event.target.value)} aria-label="Attendance date" /></label>
                    : <label className="people-date-filter"><span>Attendance month</span><input type="month" value={attendanceMonth} onChange={(event) => setAttendanceMonth(event.target.value)} aria-label="Attendance month" /></label>}
                </>}
              </div>
            )}

            {section === "employees" && (
              <>
                <div className="orders-table-wrap people-table-wrap"><table className="orders-table people-table employee-table">
                  <thead><tr><th>EMPLOYEE</th><th>EMPLOYEE ID</th><th>DEPARTMENT</th><th>JOB TITLE</th><th>EMAIL / PHONE</th><th>JOINED</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                  <tbody>{visibleEmployees.map((employee) => <tr key={employee.id}>
                    <td><span className="people-avatar">{employee.name.slice(0, 1).toUpperCase()}</span><span className="master-record-name">{employee.name}</span></td>
                    <td><span className="master-record-code employee-id">{employee.code || "—"}</span></td>
                    <td>{employee.department || <span className="master-muted">—</span>}</td><td>{employee.designation || <span className="master-muted">—</span>}</td>
                    <td><span className="master-contact">{employee.email || "—"}</span><small className="master-record-code">{employee.phone || "No phone"}</small></td>
                    <td className="order-date">{formatDate(employee.joinDate)}</td><td><span className={`status-pill ${employee.status.toLowerCase()}`}><i />{employee.status}</span></td>
                    <td className="entry-actions"><button onClick={() => openEmployee(employee)}>Edit</button></td>
                  </tr>)}</tbody>
                </table></div>
                {visibleEmployees.length === 0 && <PeopleEmpty title={employees.length ? "No matching employees" : "Your people directory is ready"} description={employees.length ? "Try another name, employee ID, department, job title, or status." : "Add employees to start managing your company's people in one place."} action={employees.length ? undefined : { label: "Add first employee", onClick: () => openEmployee() }} />}
              </>
            )}

            {section === "attendance" && (
              <>
                <div className="attendance-totals">
                  <span><i className="attendance-dot present" />Present <b>{attendanceView === "daily" ? attendanceTotals.present : monthlyAttendanceTotals.present}</b></span>
                  <span><i className="attendance-dot late" />Late <b>{attendanceView === "daily" ? attendanceTotals.late : monthlyAttendanceTotals.late}</b></span>
                  <span><i className="attendance-dot absent" />Absent <b>{attendanceView === "daily" ? attendanceTotals.absent : monthlyAttendanceTotals.absent}</b></span>
                  <span><i className="attendance-dot on-leave" />On leave <b>{attendanceView === "daily" ? attendanceTotals.onLeave : monthlyAttendanceTotals.onLeave}</b></span>
                  <span className="unmarked-count">{attendanceView === "daily" ? `${Math.max(0, activeEmployees.length - attendanceByEmployee.size)} not marked` : `${attendanceMonthDates.length} days · ${activeEmployees.length} employees`}</span>
                </div>
                {attendanceView === "daily" ? (
                  <div className="orders-table-wrap people-table-wrap"><table className="orders-table people-table attendance-table">
                    <thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>CHECK IN</th><th>ATTENDANCE</th></tr></thead>
                    <tbody>{activeEmployees.map((employee) => {
                      const record = attendanceByEmployee.get(employee.id);
                      return <tr key={employee.id}><td><span className="people-avatar">{employee.name.slice(0, 1).toUpperCase()}</span><span className="master-record-name">{employee.name}</span><small className="master-record-code">{employee.code}</small></td><td>{employee.department || <span className="master-muted">—</span>}</td><td>{record?.status === "Present" || record?.status === "Late" ? <input className="attendance-time" type="time" aria-label={`Check-in time for ${employee.name}`} value={record.checkIn} onChange={(event) => setCheckInTime(employee.id, event.target.value)} /> : <span className="master-muted">—</span>}</td><td><select className={`attendance-select ${record?.status ? record.status.toLowerCase().replace(" ", "-") : ""}`} aria-label={`Attendance for ${employee.name}`} value={record?.status ?? ""} onChange={(event) => { if (event.target.value) setAttendance(employee.id, event.target.value as AttendanceStatus); }}><option value="">Not marked</option><option>Present</option><option>Late</option><option>Absent</option><option>On leave</option></select></td></tr>;
                    })}</tbody>
                  </table></div>
                ) : (
                  <>
                    <div className="monthly-attendance-legend" aria-label="Monthly attendance legend">
                      <span><i className="monthly-cell-mark present">P</i>Present</span>
                      <span><i className="monthly-cell-mark late">L</i>Late</span>
                      <span><i className="monthly-cell-mark absent">A</i>Absent</span>
                      <span><i className="monthly-cell-mark on-leave">LV</i>On leave</span>
                      <span><i className="monthly-cell-mark unmarked">·</i>Not marked / day off</span>
                    </div>
                    <div className="orders-table-wrap people-table-wrap monthly-attendance-wrap">
                      <table className="orders-table people-table monthly-attendance-table">
                        <thead><tr>
                          <th className="monthly-employee-column">EMPLOYEE</th>
                          {attendanceMonthDates.map(({ date, day, weekday }) => <th className={`monthly-day-column${weekday === 0 || weekday === 6 ? " weekend" : ""}${weekday === 0 ? " sunday" : ""}`} key={date}><span>{day}</span><small>{["S", "M", "T", "W", "T", "F", "S"][weekday]}</small></th>)}
                          <th className="monthly-total-column">PRESENT</th>
                        </tr></thead>
                        <tbody>{activeEmployees.map((employee) => {
                          const totals = { present: 0, late: 0, absent: 0, onLeave: 0 };
                          const records = attendanceMonthDates.map(({ date }) => {
                            const record = attendanceByEmployeeAndDate.get(`${employee.id}:${date}`);
                            if (record?.status === "Present") totals.present += 1;
                            else if (record?.status === "Late") totals.late += 1;
                            else if (record?.status === "Absent") totals.absent += 1;
                            else if (record?.status === "On leave") totals.onLeave += 1;
                            return record;
                          });
                          return <tr key={employee.id}>
                            <td className="monthly-employee-column"><span className="master-record-name">{employee.name}</span><small className="master-record-code">{employee.code} · {employee.department}</small></td>
                            {records.map((record, index) => {
                              const day = attendanceMonthDates[index];
                              const statusClass = record ? record.status.toLowerCase().replace(" ", "-") : "unmarked";
                              const statusLabel = record?.status ?? (day.weekday === 0 || day.weekday === 6 ? "Day off / not marked" : "Not marked");
                              const marker = record ? record.status === "Present" ? "P" : record.status === "Late" ? "L" : record.status === "Absent" ? "A" : "LV" : "·";
                              return <td className={`monthly-day-cell${day.weekday === 0 || day.weekday === 6 ? " weekend" : ""}${day.weekday === 0 ? " sunday" : ""}`} key={day.date} title={`${employee.name} · ${formatDate(day.date)} · ${statusLabel}`}><span className={`monthly-cell-mark ${statusClass}`} aria-label={statusLabel}>{marker}</span></td>;
                            })}
                            <td className="monthly-total-column">{totals.present + totals.late}<small>{totals.late ? ` · ${totals.late} late` : ""}</small></td>
                          </tr>;
                        })}</tbody>
                      </table>
                    </div>
                  </>
                )}
                {activeEmployees.length === 0 && <PeopleEmpty title="Add employees to take attendance" description="Once you have active employees, record their daily attendance here." action={{ label: "Add first employee", onClick: () => openEmployee() }} />}
              </>
            )}

            {section === "leave" && (
              <>
                <div className="orders-table-wrap people-table-wrap"><table className="orders-table people-table leave-table">
                  <thead><tr><th>EMPLOYEE</th><th>LEAVE TYPE</th><th>DATES</th><th>DAYS</th><th>REASON</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                  <tbody>{visibleLeave.map((request) => {
                    const employee = employees.find((item) => item.id === request.employeeId);
                    return <tr key={request.id}><td><span className="master-record-name">{employee?.name ?? "Former employee"}</span><small className="master-record-code">{employee?.code ?? ""}</small></td><td>{request.leaveType}</td><td>{formatDate(request.startDate)}<small className="master-record-code">to {formatDate(request.endDate)}</small></td><td>{countLeaveDays(request.startDate, request.endDate)}</td><td className="leave-reason">{request.reason || <span className="master-muted">—</span>}</td><td><span className={`status-pill ${request.status.toLowerCase()}`}><i />{request.status}</span></td><td className="entry-actions">{request.status === "Pending" && <><button onClick={() => updateLeaveStatus(request.id, "Approved")}>Approve</button><button onClick={() => updateLeaveStatus(request.id, "Rejected")}>Reject</button></>}</td></tr>;
                  })}</tbody>
                </table></div>
                {visibleLeave.length === 0 && <PeopleEmpty title={data.leaveRequests.length ? "No matching leave requests" : "No leave requests yet"} description={data.leaveRequests.length ? "Try a different search or leave status." : "Create a leave request on behalf of an employee and track its approval."} action={activeEmployees.length ? { label: "Create leave request", onClick: openLeave } : { label: "Add an employee first", onClick: () => openEmployee() }} />}
              </>
            )}

            {section === "events" && (
              <>
                <div className="events-list">{visibleEvents.map((event) => <article className="event-card" key={event.id}>
                  <div className="event-date-block"><strong>{new Date(`${event.eventDate}T12:00:00`).getDate()}</strong><span>{new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date(`${event.eventDate}T12:00:00`))}</span></div>
                  <div className="event-info"><span className="category-scope both-scope">{event.eventType}</span><h3>{event.title}</h3><p>{event.description || "Company event"}</p><div><span>◷ &nbsp;{formatDate(event.eventDate)} · {event.startTime}</span><span>⌖ &nbsp;{event.location || "Location to be announced"}</span></div></div>
                  <button className="event-delete" onClick={() => deleteEvent(event.id)} aria-label={`Delete ${event.title}`}>Delete</button>
                </article>)}</div>
                {visibleEvents.length === 0 && <PeopleEmpty title={data.events.length ? "No matching events" : "Make room for something memorable"} description={data.events.length ? "Try a different search term." : "Create a company event so everyone knows when and where to join."} action={{ label: "Create first event", onClick: openEvent }} />}
              </>
            )}

            {section === "birthdays" && (
              <>
                <div className="birthday-intro"><span className="birthday-intro-icon">✳</span><div><h3>Every birthday, all in one place</h3><p>Upcoming birthdays for all active employees, sorted by who celebrates next.</p></div><strong>{birthdays.length} {birthdays.length === 1 ? "birthday" : "birthdays"}</strong></div>
                <div className="birthday-list">{birthdays.map(({ employee, upcoming }) => <article className={`birthday-card${upcoming.days === 0 ? " birthday-today" : ""}`} key={employee.id}>
                  <span className="people-avatar birthday-avatar">{employee.name.slice(0, 1).toUpperCase()}</span>
                  <div className="birthday-person"><b>{employee.name}</b><span>{employee.department || "Aspire Infocom"}{employee.designation ? ` · ${employee.designation}` : ""}</span></div>
                  <div className="birthday-date"><b>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long" }).format(upcoming.date)}</b><span>{upcoming.days === 0 ? "Today — send your wishes!" : upcoming.days === 1 ? "Tomorrow" : `In ${upcoming.days} days`}</span></div>
                  <span className="birthday-age">{upcoming.age === null ? "🎂" : `Turning ${upcoming.age}`}</span>
                </article>)}</div>
                {birthdays.length === 0 && <PeopleEmpty title="No birthdays to show yet" description="Add employee birth dates in their profiles and we’ll keep upcoming birthdays here." action={{ label: "Add an employee", onClick: () => openEmployee() }} />}
              </>
            )}

            <div className="transactions-footer"><span>{section === "employees" ? `${visibleEmployees.length} of ${employees.length} employees` : section === "attendance" ? `${activeEmployees.length} active employees · ${attendanceView === "daily" ? formatDate(attendanceDate) : new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(`${attendanceMonth}-01T12:00:00`))}` : section === "leave" ? `${visibleLeave.length} leave requests` : section === "events" ? `${visibleEvents.length} company events` : `${birthdays.length} upcoming employee birthdays`}</span><span>{data.demo ? "Sample records · edit to save your data" : "HR records are saved in this browser"}</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

      {dialog && <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="entry-modal people-modal" role="dialog" aria-modal="true" aria-labelledby="people-modal-title">
          <div className="entry-modal-heading"><div><span className="eyebrow">{dialog === "employee" ? "EMPLOYEE DIRECTORY" : dialog === "leave" ? "TIME OFF" : "COMPANY CALENDAR"}</span><h2 id="people-modal-title">{dialog === "employee" ? editingEmployeeId ? "Edit employee" : "Add employee" : dialog === "leave" ? "Create leave request" : "Create company event"}</h2></div><button className="modal-close" onClick={() => setDialog(null)} aria-label="Close dialog">×</button></div>
          {actionError && <div className="storage-notice master-form-error" role="alert">{actionError}</div>}
          <form className="entry-form people-form" onSubmit={saveDialog}>
            {dialog === "employee" && <>
              <div className="form-field-row"><label className="form-field"><span>Full name <b>*</b></span><input name="name" defaultValue={draft.name} placeholder="Employee's full name" maxLength={100} required /></label><label className="form-field"><span>Employee ID <b>*</b></span><input name="code" defaultValue={draft.code} placeholder="e.g. EMP-0001" maxLength={30} required /></label></div>
              <div className="form-field-row"><label className="form-field"><span>Email</span><input name="email" type="email" defaultValue={draft.email} placeholder="name@aspireinfocom.com" maxLength={150} /></label><label className="form-field"><span>Phone</span><input name="phone" type="tel" defaultValue={draft.phone} placeholder="+91 00000 00000" maxLength={30} /></label></div>
              <div className="form-field-row"><label className="form-field"><span>Department <b>*</b></span><input name="department" defaultValue={draft.department} placeholder="e.g. Engineering" maxLength={80} required /></label><label className="form-field"><span>Job title <b>*</b></span><input name="designation" defaultValue={draft.designation} placeholder="e.g. Software Engineer" maxLength={80} required /></label></div>
              <div className="form-field-row"><label className="form-field"><span>Date of birth</span><input name="birthday" type="date" defaultValue={draft.birthday} /></label><label className="form-field"><span>Joining date <b>*</b></span><input name="joinDate" type="date" defaultValue={draft.joinDate} required /></label></div>
              <label className="form-field"><span>Employment status</span><select name="status" defaultValue={draft.status}><option>Active</option><option>Inactive</option></select></label>
            </>}
            {dialog === "leave" && <>
              <label className="form-field"><span>Employee <b>*</b></span><select name="employeeId" defaultValue={draft.employeeId} required>{activeEmployees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.code}</option>)}</select></label>
              <label className="form-field"><span>Leave type <b>*</b></span><select name="leaveType" defaultValue={draft.leaveType}><option>Casual leave</option><option>Sick leave</option><option>Annual leave</option><option>Unpaid leave</option><option>Other</option></select></label>
              <div className="form-field-row"><label className="form-field"><span>Start date <b>*</b></span><input name="startDate" type="date" defaultValue={draft.startDate} required /></label><label className="form-field"><span>End date <b>*</b></span><input name="endDate" type="date" defaultValue={draft.endDate} required /></label></div>
              <label className="form-field"><span>Reason</span><textarea name="reason" placeholder="Optional details for the approver" maxLength={300} rows={3} /></label>
            </>}
            {dialog === "event" && <>
              <label className="form-field"><span>Event name <b>*</b></span><input name="title" placeholder="e.g. Aspire annual celebration" maxLength={120} required /></label>
              <div className="form-field-row"><label className="form-field"><span>Event type</span><select name="eventType"><option>Team gathering</option><option>Holiday</option><option>Town hall</option><option>Training</option><option>Celebration</option><option>Other</option></select></label><label className="form-field"><span>Date <b>*</b></span><input name="eventDate" type="date" defaultValue={todayLocal()} required /></label></div>
              <div className="form-field-row"><label className="form-field"><span>Start time</span><input name="startTime" type="time" defaultValue="10:00" /></label><label className="form-field"><span>Location / meeting link</span><input name="location" placeholder="Office, venue, or video link" maxLength={150} /></label></div>
              <label className="form-field"><span>Event details</span><textarea name="description" placeholder="Add an agenda or other details for your team" maxLength={500} rows={3} /></label>
            </>}
            <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialog(null)}>Cancel</button><button type="submit" className="save-entry">{dialog === "employee" ? editingEmployeeId ? "Save changes" : "Add employee" : dialog === "leave" ? "Submit request" : "Save event"}</button></div>
          </form>
        </section>
      </div>}
    </main>
  );
}

function PeopleEmpty({ title, description, action }: { title: string; description: string; action?: { label: string; onClick: () => void } }) {
  return <div className="transactions-empty"><span className="empty-ledger-icon">♙</span><strong>{title}</strong><p>{description}</p>{action && <button className="empty-add-income" onClick={action.onClick}>{action.label}</button>}</div>;
}
