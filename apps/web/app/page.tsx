import { Journal } from "./journal";

export default function HomePage() {
  return (
    <>
      <noscript>
        <p className="journal-noscript">
          This journal keeps your notes on this device, so it needs JavaScript turned on.
        </p>
      </noscript>
      <Journal />
    </>
  );
}