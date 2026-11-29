import { getMenu } from "@/lib/menu";
import { DrinksApp } from "./DrinksApp";
import { ServiceWorker } from "./components/ServiceWorker";

// The page is built ahead of time with the whole menu inside it, so search is instant and works
// with no signal. Saving a drink in the editor rebuilds it (revalidatePath in app/edit/actions.ts).
export default async function Page() {
  const cocktails = await getMenu();
  return (
    <>
      <DrinksApp cocktails={cocktails} />
      <ServiceWorker />
    </>
  );
}
