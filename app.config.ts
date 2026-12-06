// The app in one file: names, stages, fields and the switched-on parts. Change it to fit a business.
import type { AppConfig } from "@/lib/app-config";

export const appConfig: AppConfig = {
  "name": "Lead Ads to Sheets",
  "locale": "en",
  "home": "/",
  "clientNoun": {
    "one": "Client",
    "many": "Clients"
  },
  "dealNoun": {
    "one": "Deal",
    "many": "Deals"
  },
  "currency": "USD",
  "stages": [],
  "fields": [],
  "features": {
    "mail": false,
    "tasks": false,
    "notifications": false,
    "integrations": false
  },
  "team": "solo",
  "brand": null
};
