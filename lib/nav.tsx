import { Inbox, Send, Settings } from "lucide-react";

import type { NavItem } from "@/apiway-kit/design-system";
import { t } from "@/lib/i18n";

/** The app's sections — one rail item each. Add a section here when you add a page. */
export const NAV: NavItem[] = [
  { key: "home", label: t("Leads"), href: "/", icon: <Inbox size={20} strokeWidth={1.75} /> },
  { key: "deliveries", label: t("Deliveries"), href: "/deliveries", icon: <Send size={20} strokeWidth={1.75} /> },
  { key: "settings", label: t("Settings"), href: "/settings", icon: <Settings size={20} strokeWidth={1.75} /> },
];
