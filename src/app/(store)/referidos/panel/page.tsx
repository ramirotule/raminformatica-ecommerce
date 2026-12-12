import type { Metadata } from "next";
import { PanelClient } from "./PanelClient";

export const metadata: Metadata = {
  title: "Mi panel de referidos — RAM Informatica",
};

export default function PanelPage() {
  return <PanelClient />;
}
