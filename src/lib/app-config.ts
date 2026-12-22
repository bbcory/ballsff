/**
 * One place for the store-facing details used on the legal, support and login
 * pages. Change these values here and every page updates.
 */
export const APP_CONFIG = {
  appName: "BB Sports",
  legalName: "Cory Rines",
  supportEmail: "cory.rines@outlook.com",
  websiteUrl: "https://bbsports.app",
  jurisdiction: "State of Tennessee, United States",
  supportPath: "/support",
  privacyPath: "/privacy",
  termsPath: "/terms",
  lastUpdated: "November 20, 2026",
  /** Privacy policy changes separately from the terms. */
  privacyUpdated: "December 22, 2026",
} as const;

export const APP_NAME = APP_CONFIG.appName;
export const LEGAL_NAME = APP_CONFIG.legalName;
export const SUPPORT_EMAIL = APP_CONFIG.supportEmail;
export const JURISDICTION = APP_CONFIG.jurisdiction;
export const OFFICIAL_SUPPORT_URL = new URL(APP_CONFIG.supportPath, APP_CONFIG.websiteUrl).toString();

export const DELETE_ACCOUNT_MAILTO =
  `mailto:${APP_CONFIG.supportEmail}` +
  `?subject=${encodeURIComponent(`Delete my ${APP_CONFIG.appName} account`)}` +
  `&body=${encodeURIComponent(
    "Username on the account:\n\nI confirm I want this account and my personal data deleted.",
  )}`;
