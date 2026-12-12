"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  CHRISTMAS_RIBBON_COOKIE,
  christmasRibbonExpiryUtc,
} from "@/config/seasonal";
import { Snowfall } from "@/components/holiday/Snowfall";

type HolidayTheme = {
  enabled: boolean;
  ribbonVisible: boolean;
  dismissRibbon: () => void;
};

const HolidayContext = createContext<HolidayTheme>({
  enabled: false,
  ribbonVisible: false,
  dismissRibbon: () => {},
});

function writeRibbonCookie() {
  const expires = christmasRibbonExpiryUtc().toUTCString();
  document.cookie = `${CHRISTMAS_RIBBON_COOKIE}=1; Path=/; SameSite=Lax; Expires=${expires}`;
}

export function HolidayProvider({
  enabled,
  ribbonDismissed,
  children,
}: {
  enabled: boolean;
  ribbonDismissed: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = enabled && !pathname.startsWith("/admin");
  const [ribbonOpen, setRibbonOpen] = useState(!ribbonDismissed);

  const dismissRibbon = useCallback(() => {
    setRibbonOpen(false);
    writeRibbonCookie();
  }, []);

  const value = useMemo<HolidayTheme>(
    () => ({
      enabled: active,
      ribbonVisible: active && ribbonOpen,
      dismissRibbon,
    }),
    [active, ribbonOpen, dismissRibbon],
  );

  return (
    <HolidayContext.Provider value={value}>
      {active ? <Snowfall /> : null}
      {children}
    </HolidayContext.Provider>
  );
}

export function useHolidayTheme() {
  return useContext(HolidayContext);
}
