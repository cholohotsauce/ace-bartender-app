import Link from "next/link";
import { redirect } from "next/navigation";
import { currentEditor } from "@/lib/auth";
import { Icon } from "../../components/Icon";
import { DrinkEditor } from "../DrinkEditor";

export default async function NewDrink() {
  if (!(await currentEditor())) redirect("/edit");
  return (
    <div className="ed-view wide">
      <header className="ed-bar">
        <Link href="/edit" className="ed-back">
          <Icon name="chevronLeft" /> Menu
        </Link>
      </header>
      <h1 className="ed-title">New drink</h1>
      <DrinkEditor drink={null} />
    </div>
  );
}
