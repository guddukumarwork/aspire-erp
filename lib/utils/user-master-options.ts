import {
  USER_MASTER_OPTIONS,
  type UserMasterOptionKind,
} from "@/constants/user-master-options";
import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";

export function getUserMasterOptions(kind: UserMasterOptionKind) {
  return getErpValue(USER_MASTER_OPTIONS[kind].storageKey);
}

export function getLegacyUserMasterOptions(kind: UserMasterOptionKind) {
  return window.localStorage.getItem(USER_MASTER_OPTIONS[kind].storageKey);
}

export function setUserMasterOptions(kind: UserMasterOptionKind, value: string) {
  return setErpValue(USER_MASTER_OPTIONS[kind].storageKey, value);
}
