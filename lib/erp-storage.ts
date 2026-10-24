export const ERP_STORAGE_EVENTS: Record<string, readonly string[]> = {
  "aspire-erp-account-entries": ["aspire-erp-accounts-updated"],
  "aspire-erp-active-organization": ["aspire-erp-organization-change"],
  "aspire-erp-delivery-details": ["aspire-erp-delivery-updated"],
  "aspire-erp-incoming-material": ["aspire-erp-incoming-material-updated"],
  "aspire-erp-incoming-part-statuses": ["aspire-erp-incoming-part-statuses-updated"],
  "aspire-erp-incoming-warehouse-locations": ["aspire-erp-incoming-warehouse-locations-updated"],
  "aspire-erp-master-records": ["aspire-erp-masters-updated"],
  "aspire-erp-outgoing-customer-hardware": ["aspire-erp-outgoing-customer-hardware-updated"],
  "aspire-erp-part-asset-owners": ["aspire-erp-part-asset-owners-updated"],
  "aspire-erp-part-hardware-categories": ["aspire-erp-part-hardware-categories-updated"],
  "aspire-erp-part-inventory-categories": ["aspire-erp-part-inventory-categories-updated"],
  "aspire-erp-part-item-names": ["aspire-erp-part-item-names-updated"],
  "aspire-erp-parts": ["aspire-erp-parts-updated"],
  "aspire-erp-people-data": ["aspire-erp-people-updated"],
  "aspire-erp-resources": ["aspire-erp-resources-updated"],
  "aspire-erp-warehouse-columns": ["aspire-erp-warehouse-columns-updated"],
};

export const ERP_STORAGE_KEYS = Object.keys(ERP_STORAGE_EVENTS);
