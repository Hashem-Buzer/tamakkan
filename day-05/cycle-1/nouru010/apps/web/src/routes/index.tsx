import { buttonVariants } from "@my-better-t-app/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useTRPC } from "@/utils/trpc";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

const MENU = [
  { name: "Gahwa (dallah)", note: "Light roast, cardamom, saffron", price: 18 },
  { name: "Spanish latte", note: "Espresso, condensed milk", price: 19 },
  { name: "V60 pour-over", note: "Single origin, Ethiopia", price: 22 },
  { name: "Karak tea", note: "Black tea, milk, spices", price: 12 },
  { name: "Kunafa", note: "Warm, with Nabulsi cheese", price: 24 },
  { name: "Khalas dates", note: "Plate of six", price: 10 },
];

const HOURS = [
  { days: "Sat – Thu", time: "07:00 – 23:00" },
  { days: "Friday", time: "16:00 – 00:00 (midnight)" },
];

function HomeComponent() {
  return (
    <>
      <main id="main" className="flex-1">
        <Hero />
        <MenuSection />
        <VisitSection />
      </main>
      <Footer />
    </>
  );
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="bg-secondary">
      <div className="mx-auto grid max-w-page items-center gap-8 px-4 py-10 md:grid-cols-5 md:py-18">
        <div className="md:col-span-3">
          <h1 id="hero-title" className="mb-4 max-w-2xl text-4xl font-bold md:text-5xl">
            Cardamom coffee, fresh dates, and a quiet table.
          </h1>
          <p className="mb-7 max-w-xl text-lg text-muted-foreground">
            A small neighborhood coffee house serving Arabic coffee brewed the slow way, specialty
            espresso, and homemade sweets every day.
          </p>
          <a
            href="#menu"
            className={buttonVariants({
              size: "lg",
              className:
                "h-auto px-5 py-3 text-base font-semibold motion-safe:hover:-translate-y-0.5",
            })}
          >
            See the menu
          </a>
        </div>
        <CoffeeCup />
      </div>
    </section>
  );
}

function CoffeeCup() {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className="w-full max-w-56 justify-self-center text-primary md:col-span-2 md:max-w-76"
    >
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M80 30c-8 10 8 18 0 30" />
        <path d="M100 22c-8 12 8 22 0 38" />
        <path d="M120 30c-8 10 8 18 0 30" />
      </g>
      <path d="M45 80h110v40a55 55 0 0 1-110 0z" fill="currentColor" />
      <path
        d="M155 92h10a18 18 0 0 1 0 36h-14"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
      />
      <ellipse cx="100" cy="182" rx="80" ry="8" fill="currentColor" opacity=".25" />
    </svg>
  );
}

function SectionHeading({ title, sub }: { title: string; sub: string }) {
  return (
    <>
      <h2 className="mb-2 text-2xl font-bold">{title}</h2>
      <p className="mb-7 text-muted-foreground">{sub}</p>
    </>
  );
}

function MenuSection() {
  return (
    <section id="menu" className="scroll-mt-4">
      <div className="mx-auto max-w-page px-4 py-14">
        <SectionHeading title="Menu" sub="Prices in SAR. Ask about today's dessert." />
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {MENU.map((item) => (
            <li key={item.name} className="flex justify-between gap-4 border-b py-3.5">
              <div className="min-w-0">
                <b className="block font-semibold">{item.name}</b>
                <span className="text-sm text-muted-foreground">{item.note}</span>
              </div>
              <span className="font-semibold whitespace-nowrap text-primary tabular-nums">
                {item.price}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function VisitSection() {
  return (
    <section id="visit" className="scroll-mt-4">
      <div className="mx-auto max-w-page px-4 py-14">
        <SectionHeading title="Visit us" sub="Walk in any time. No booking needed." />
        <div className="grid gap-8 sm:grid-cols-2">
          <InfoCard title="Opening hours">
            <table className="w-full tabular-nums">
              <tbody>
                {HOURS.map((row) => (
                  <tr key={row.days}>
                    <th scope="row" className="py-1.5 text-left font-normal">
                      {row.days}
                    </th>
                    <td className="py-1.5 text-right">{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </InfoCard>
          <InfoCard title="Address">
            <p>
              King Fahd Road, Building 12
              <br />
              Ground floor, next to the bookshop
            </p>
          </InfoCard>
        </div>
      </div>
    </section>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-6 text-card-foreground">
      <h3 className="mb-3 font-sans text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Footer() {
  const trpc = useTRPC();
  const healthCheck = useQuery(trpc.healthCheck.queryOptions());
  const status = healthCheck.isLoading
    ? "Checking API…"
    : healthCheck.data
      ? "API connected"
      : "API disconnected";

  return (
    <footer className="mx-auto w-full max-w-page px-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t py-7 text-sm text-muted-foreground">
        <span>© 2026 Bayt Al Qahwa · Sample website</span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${healthCheck.data ? "bg-success" : "bg-destructive"}`}
          />
          {status}
        </span>
      </div>
    </footer>
  );
}
