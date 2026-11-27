export const USER_MASTER_OPTIONS = {
  department: {
    label: "Department",
    singular: "department",
    storageKey: "aspire-erp-user-departments",
    eventName: "aspire-erp-user-departments-updated",
  },
  designation: {
    label: "Designation",
    singular: "designation",
    storageKey: "aspire-erp-user-designations",
    eventName: "aspire-erp-user-designations-updated",
  },
  "office-location": {
    label: "Office Location",
    singular: "office location",
    storageKey: "aspire-erp-user-office-locations",
    eventName: "aspire-erp-user-office-locations-updated",
  },
} as const;

export type UserMasterOptionKind = keyof typeof USER_MASTER_OPTIONS;
export const USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE = "__aspire_erp_user_master_options_unavailable__";
