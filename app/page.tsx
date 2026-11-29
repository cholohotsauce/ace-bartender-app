import { DrinksApp } from "./DrinksApp";
import { ServiceWorker } from "./components/ServiceWorker";

// The menu ships with the page, so the app works with no signal once it has loaded.
export default function Page() {
  return (
    <>
      <DrinksApp />
      <ServiceWorker />
    </>
  );
}
