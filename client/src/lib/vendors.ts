import type { Vendor } from "../types";

/**
 * Starter vendors from the OPTKO spec, in list order.
 * Cisco is a vendor name used later by Defense Mode. The app shows no logos.
 * Settings can rename, add, or remove these.
 */
export const CISCO_VENDOR_ID = "vendor-cisco";

const SEED: readonly Vendor[] = [
  { id: CISCO_VENDOR_ID, name: "Cisco" },
  { id: "vendor-hpe-juniper", name: "HPE Juniper" },
  { id: "vendor-hpe-aruba", name: "HPE Aruba" },
  { id: "vendor-palo-alto", name: "Palo Alto Networks" },
  { id: "vendor-fortinet", name: "Fortinet" },
  { id: "vendor-microsoft", name: "Microsoft" },
  { id: "vendor-arista", name: "Arista" },
  { id: "vendor-extreme", name: "Extreme" },
  { id: "vendor-zoom", name: "Zoom" },
  { id: "vendor-ringcentral", name: "RingCentral" },
  { id: "vendor-dell", name: "Dell" },
  { id: "vendor-broadcom-vmware", name: "Broadcom VMware" },
  { id: "vendor-datadog", name: "Datadog" },
  { id: "vendor-dynatrace", name: "Dynatrace" },
  { id: "vendor-unknown", name: "Unknown" },
];

export function seedVendors(): Vendor[] {
  return SEED.map((vendor) => ({ ...vendor }));
}
