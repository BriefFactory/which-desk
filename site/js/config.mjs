/** Shared origins and partner URLs for Which Desk. */
export const NYC_DOMAIN = "data.cityofnewyork.us";
export const NYC_311_DATASET = "erm2-nwe9";

export const MAIN_ORIGIN_PROD = "https://brieffactory.github.io";
export const MAIN_BASE_PROD = "https://brieffactory.github.io/which-desk/";

export const PARTNER_ORIGINS = {
  hpd: "https://which-desk-hpd.pages.dev",
  dob: "https://which-desk-dob.pages.dev",
  records: "https://which-desk-records.pages.dev",
};

/** @returns {string} */
export function mainOrigin() {
  if (typeof location !== "undefined") {
    return location.origin;
  }
  return MAIN_ORIGIN_PROD;
}

/** @returns {string} */
export function siteBaseUrl() {
  if (typeof location !== "undefined") {
    return new URL("./", location.href).href;
  }
  return MAIN_BASE_PROD;
}

export function partnerNetworkUrl(partner) {
  const origin = PARTNER_ORIGINS[partner];
  const names = { hpd: "hpd_desk", dob: "dob_desk", records: "records_desk" };
  return `${origin}/${names[partner]}`;
}

export const LOCAL_PARTNER_NETWORK = {
  hpd: "http://[::1]:8081/hpd_desk",
  dob: "http://[::1]:8082/dob_desk",
  records: "http://[::1]:8083/records_desk",
};

/** Pick live partner URL based on whether we are on localhost. */
export function activePartnerNetwork(partner) {
  if (typeof location !== "undefined") {
    const host = location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return LOCAL_PARTNER_NETWORK[partner];
    }
  }
  return partnerNetworkUrl(partner);
}