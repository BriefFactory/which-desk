import { createAgencyPage } from "./agency-page.mjs";

const siteBase = new URL("../", import.meta.url).href;
export const App = { page: createAgencyPage("HPD", siteBase) };
