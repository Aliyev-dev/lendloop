import Link from "next/link";
import { Logo } from "./logo";

/** Full-page message for the 404 and crash screens. */
export function MessagePage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <Link href="/">
        <Logo />
      </Link>
      <h1 className="mt-10 text-3xl leading-tight font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted mt-3 max-w-md">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
