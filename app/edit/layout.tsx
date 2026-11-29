import type { Metadata } from "next";
import "./edit.css";

export const metadata: Metadata = {
  title: "Menu editor · The Ace",
  robots: { index: false, follow: false },
};

export default function EditLayout({ children }: LayoutProps<"/edit">) {
  return <main className="ed-screen">{children}</main>;
}
