import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getSessionUser } from "@/lib/auth";
import { buttonClass, cn, Logo, NightBlock } from "@/components/ui";
import { Sparkle } from "@/components/drawings";
import { CompareSlider } from "@/components/landing/compare-slider";
import {
  BrushVisual,
  GridVisual,
  HangerVisual,
  LocalVisual,
} from "@/components/landing/feature-visuals";
import { RevealOnScroll } from "@/components/landing/reveal";

export const metadata: Metadata = {
  title: { absolute: "Threadshot: clean product cutouts for thrift resellers" },
  description:
    "Turn photos of your thrift finds (tees, jeans, jackets, sneakers, bags) into clean, square product cutouts for every listing. Free, open source, runs on your own computer.",
};

const REPO = "https://github.com/seiyanndev/threadshot";

export default function Home() {
  return (
    <div
      id="top"
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:p-5"
    >
      <RevealOnScroll />
      <Hero />
      <Showcase />
      <HowItWorks />
      <Features />
      <Faq />
      <Close />
      <Footer />
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* The main action: "sign in" for visitors, "open your pieces" for  */
/* anyone already signed in. Read per request, so it sits in a      */
/* Suspense boundary; the static fallback is the visitor's version. */
/* ---------------------------------------------------------------- */

async function SessionAction({ variant, size, signedOut }: ActionProps) {
  const user = await getSessionUser();
  return user ? (
    <Link href="/products" className={buttonClass(variant, size)}>
      open your pieces
    </Link>
  ) : (
    <Link href={signedOut.href} className={buttonClass(variant, size)}>
      {signedOut.label}
    </Link>
  );
}

type ActionProps = {
  variant: "inverse" | "primary";
  size: "sm" | "md";
  signedOut: { href: string; label: string };
};

function Action(props: ActionProps) {
  return (
    <Suspense
      fallback={
        <Link
          href={props.signedOut.href}
          className={buttonClass(props.variant, props.size)}
        >
          {props.signedOut.label}
        </Link>
      }
    >
      <SessionAction {...props} />
    </Suspense>
  );
}

/* ------------------------------ hero ------------------------------ */

function Hero() {
  return (
    <NightBlock className="relative flex min-h-[calc(100svh-1.5rem)] flex-col overflow-hidden sm:min-h-[calc(100svh-2rem)]">
      <header className="relative z-20 flex items-center gap-6 px-5 pt-5 sm:px-8 sm:pt-7">
        <Logo className="text-white" />
        <nav
          className="mx-auto hidden gap-1 text-[16px] md:flex"
          aria-label="Page"
        >
          {[
            ["how it works", "#how"],
            ["questions", "#faq"],
            ["code", REPO],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="rounded-full px-3.5 py-2 text-night-muted transition-colors hover:text-white"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto md:ml-0">
          <Action
            variant="inverse"
            size="sm"
            signedOut={{ href: "/sign-in", label: "sign in" }}
          />
        </div>
      </header>

      <div className="flex flex-1 flex-col px-5 pt-[8svh] pb-6 sm:px-8 sm:pb-8">
        <h1 className="display mt-auto text-[10.5vw] sm:text-[clamp(3.5rem,10vw,11.5rem)]">
          <span className="block whitespace-nowrap">thrift finds in,</span>
          <span className="block whitespace-nowrap">clean cutouts out</span>
        </h1>

        <div className="mt-8 flex flex-col gap-6 sm:mt-10 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[44ch] text-[18px] leading-relaxed text-white/85">
            Threadshot turns photos of your thrift finds, from tees and jeans to
            sneakers and bags, into clean, square cutouts for every listing.
          </p>
          <div className="flex flex-wrap gap-3">
            <Action
              variant="inverse"
              size="md"
              signedOut={{ href: "/sign-up", label: "create an account" }}
            />
            <a href="#showcase" className={buttonClass("inverse-outline", "md")}>
              see it work ↓
            </a>
          </div>
        </div>
      </div>
    </NightBlock>
  );
}

/* ---------------------------- showcase ---------------------------- */

function Showcase() {
  return (
    <section
      id="showcase"
      className="scroll-mt-4 overflow-hidden rounded-[28px] bg-surface px-5 py-16 sm:px-10 lg:py-28"
      aria-labelledby="showcase-title"
    >
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-0">
        <div className="lg:col-span-7 lg:pt-10">
          <h2
            id="showcase-title"
            className="display text-[clamp(4rem,9vw,9.5rem)]"
            data-reveal
          >
            <span className="block">
              <span className="text-muted">drag</span> the
            </span>
            <span className="block">wall away</span>
          </h2>
          <div
            className="mt-12 grid max-w-xl gap-6 text-[18px] leading-relaxed sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 xl:max-w-2xl xl:pr-10"
            data-reveal="1"
          >
            <p>
              This hoodie hung on a wire hanger in front of a graffiti brick
              wall. Threadshot cut it out in 46 seconds on an 8 GB laptop, with
              no settings touched, and kept the hanger.
            </p>
            <p>
              The right side is the engine&rsquo;s own result, set on a light grey
              ground. No brush, no retouching.
            </p>
          </div>
        </div>
        <div
          className="relative z-10 lg:col-span-5 lg:-rotate-2"
          data-reveal="2"
        >
          <CompareSlider />
        </div>
      </div>
    </section>
  );
}

/* -------------------------- how it works -------------------------- */

const STEPS: Array<{ verb: string; dark: boolean; text: string }> = [
  {
    verb: "place",
    dark: true,
    text: "Hang tops on a slim hanger, lay jeans flat, stand shoes and bags on the floor. Any plain background works.",
  },
  {
    verb: "shoot",
    dark: false,
    text: "Shoot it straight on in soft daylight and drop the photos into Threadshot. There are no settings.",
  },
  {
    verb: "inspect",
    dark: true,
    text: "About a minute later the background is gone. Hover over a cutout to zoom in on the print, the seams and the edges.",
  },
  {
    verb: "post",
    dark: false,
    text: "Download a square, centred cutout for Depop, Vinted, eBay, Poshmark, your own shop or Instagram.",
  },
];

function HowItWorks() {
  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className="flex scroll-mt-4 flex-col gap-3 sm:gap-4"
    >
      <h2 id="how-title" className="sr-only">
        How it works
      </h2>
      {STEPS.map((step) => (
        <div
          key={step.verb}
          className={cn(
            "relative flex min-h-[72svh] flex-col justify-center gap-16 overflow-clip rounded-[28px] px-5 py-6 sm:px-8 sm:py-8",
            step.dark ? "bg-night text-white" : "bg-surface text-foreground",
          )}
        >
          <h3
            className="display text-center text-[clamp(5.5rem,17vw,18rem)]"
            data-reveal
          >
            {step.verb}
          </h3>
          <p
            className={cn(
              "absolute right-5 bottom-6 left-5 max-w-sm text-[18px] leading-snug sm:right-8 sm:bottom-8 sm:left-8",
              step.dark ? "text-night-muted" : "text-foreground",
            )}
          >
            {step.text}
          </p>
        </div>
      ))}
    </section>
  );
}

/* ---------------------------- features ---------------------------- */

const CARD = "#232323";

const FEATURES: Array<{
  title: string;
  text: string;
  Visual: () => React.ReactNode;
  span: string;
  light?: boolean;
}> = [
  {
    title: "the hanger stays",
    text: "Shoot a top on a hanger and Threadshot keeps the hanger but removes the hook it hangs from. Flat lays, shoes and bags come out just as clean.",
    Visual: HangerVisual,
    span: "lg:col-span-7",
  },
  {
    title: "square and centred",
    text: "Every cutout is cropped to the item and centred on a square with an even margin, so a tee, a pair of jeans and a sneaker line up in one shop grid.",
    Visual: GridVisual,
    span: "lg:col-span-5",
    light: true,
  },
  {
    title: "a brush for the last bit",
    text: "Erase a leftover speck of wall or bring back a lost stripe by hand, with undo, zoom and the original photo shown underneath.",
    Visual: BrushVisual,
    span: "lg:col-span-5",
  },
  {
    title: "nothing leaves your computer",
    text: "The background-removal model runs on your own machine. No uploads to a service, no fee per photo, no account with anyone else.",
    Visual: LocalVisual,
    span: "lg:col-span-7",
  },
];

function Features() {
  return (
    <NightBlock className="px-3 pt-16 pb-3 sm:px-4 sm:pb-4 lg:pt-24">
      <section aria-labelledby="features-title">
        <div className="grid gap-6 px-2 sm:px-6 lg:grid-cols-12 lg:items-end">
          <h2
            id="features-title"
            className="display text-[clamp(3.5rem,8vw,8rem)] lg:col-span-8"
            data-reveal
          >
            what comes
            <br />
            back out
          </h2>
          <p
            className="max-w-[34ch] text-[18px] leading-relaxed text-night-muted lg:col-span-4 lg:justify-self-end lg:pb-3"
            data-reveal="1"
          >
            Every photo you drop in comes back with these four things,
            whatever the background behind it was.
          </p>
        </div>
        <ul className="mt-12 grid gap-3 sm:gap-4 lg:mt-20 lg:grid-cols-12">
          {FEATURES.map(({ Visual, ...f }, i) => (
            <li
              key={f.title}
              className={cn(
                "group flex flex-col rounded-[22px] p-6 sm:p-8 lg:min-h-[34rem]",
                f.span,
                f.light ? "bg-surface text-foreground" : "text-white",
              )}
              style={f.light ? undefined : { backgroundColor: CARD }}
              data-reveal={String(i % 2)}
            >
              <div className="flex flex-1 items-center justify-center py-2 sm:py-6">
                <Visual />
              </div>
              <div className="mt-8 grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:gap-8">
                <h3 className="display text-[clamp(1.75rem,2.6vw,2.5rem)]">
                  {f.title}
                </h3>
                <p
                  className={cn(
                    "max-w-[40ch] text-[16px] leading-relaxed",
                    f.light ? "text-muted" : "text-night-muted",
                  )}
                >
                  {f.text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </NightBlock>
  );
}

/* ------------------------------- faq ------------------------------- */

const FAQ: Array<[string, string]> = [
  [
    "what can I shoot?",
    "Anything you resell: tees, shirts, hoodies, jackets, jeans, shorts, dresses, sneakers, boots, bags and hats. Hang it, lay it flat or stand it up; a plain background is all it needs.",
  ],
  [
    "what do I need to start?",
    "A computer with about 8 GB of memory, Node.js, and photos of your items against a plain background. Download the code, run a few setup commands and open it in your browser.",
  ],
  [
    "does it cost anything?",
    "No. Threadshot is open source and its background-removal model, BiRefNet, is MIT-licensed. Nothing is sent to a paid service, so there is no fee per photo.",
  ],
  [
    "can I use photos from my phone?",
    "Yes: JPG, PNG or WebP, up to 25 MB each. On an iPhone, set Camera, Formats to Most Compatible so photos save as JPG instead of HEIC.",
  ],
  [
    "how long does a photo take?",
    "About a minute each on an ordinary laptop. Photos queue up and run one at a time, so you can drop in a whole batch and walk away.",
  ],
  [
    "what if a cutout misses something?",
    "Fix it with the touch-up brush. If an item is the same colour as the background behind it, reshoot it against one that contrasts.",
  ],
  [
    "where do my photos go?",
    "Nowhere. The photos, the cutouts and the database all stay in one folder on your computer.",
  ],
];

function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="scroll-mt-4 rounded-[28px] bg-surface px-5 py-20 sm:px-10 lg:py-32"
    >
      <div className="flex flex-col gap-14 lg:gap-20">
        <h2
          id="faq-title"
          className="text-[clamp(1.625rem,2.6vw,2.5rem)] leading-[1.1] font-medium tracking-[-0.03em] text-muted"
          data-reveal
        >
          questions
        </h2>
        {FAQ.map(([q, a]) => (
          <div
            key={q}
            className="grid gap-3 lg:grid-cols-12 lg:gap-8"
            data-reveal
          >
            <h3 className="text-[clamp(1.625rem,2.6vw,2.5rem)] leading-[1.1] font-medium tracking-[-0.03em] lg:col-span-6">
              {q}
            </h3>
            <p className="max-w-[40ch] text-[18px] leading-relaxed lg:col-span-5 lg:col-start-8 lg:pt-1.5">
              {a}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ close ------------------------------ */

function Close() {
  return (
    <NightBlock className="flex flex-col lg:min-h-[80svh] justify-between gap-16 px-5 py-14 sm:px-10 sm:py-16">
      <h2 className="display text-[clamp(3.75rem,9vw,9.5rem)]" data-reveal>
        your haul,
        <br />
        ready to post
      </h2>
      <div
        className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between"
        data-reveal="1"
      >
        <p className="max-w-md text-[18px] leading-relaxed text-night-muted">
          Free, open source, and it runs on the computer you already have.
        </p>
        <Action
          variant="inverse"
          size="md"
          signedOut={{ href: "/sign-up", label: "create an account" }}
        />
      </div>
    </NightBlock>
  );
}

/* ------------------------------ footer ------------------------------ */

function Footer() {
  return (
    <footer className="flex min-h-[70svh] flex-col rounded-[28px] bg-surface px-5 py-8 sm:px-10 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-6 text-[16px]">
        <div className="flex flex-col gap-1">
          <Logo />
          <p className="mt-2 text-muted">
            Clean product cutouts for thrift resellers. Free and open source.
          </p>
        </div>
        <a
          href="#top"
          className="rounded-full underline-offset-4 hover:underline"
        >
          back to top ↑
        </a>
      </div>

      <div className="mt-auto pt-24">
        <p className="text-[16px] text-muted">(get the code)</p>
        <a
          href={REPO}
          className="display mt-3 block text-[clamp(1.9rem,8.2vw,9.5rem)] underline-offset-[0.08em] hover:underline"
        >
          github.com/
          <br />
          seiyanndev/threadshot
        </a>
      </div>

      <div className="mt-12 grid gap-4 text-[14px] text-muted lg:grid-cols-[auto_1fr_auto] lg:gap-10">
        <nav className="flex gap-4" aria-label="Footer">
          <Link href="/sign-in" className="hover:text-foreground">
            sign in
          </Link>
          <a href="#how" className="hover:text-foreground">
            how it works
          </a>
          <a href="#faq" className="hover:text-foreground">
            questions
          </a>
        </nav>
        <p className="max-w-[62ch] leading-relaxed">
          Hoodie photo:{" "}
          <a
            className="underline"
            href="https://commons.wikimedia.org/w/index.php?curid=102904540"
          >
            &ldquo;WPWP Campaign hoodie 01&rdquo;
          </a>{" "}
          by T Cells, CC0, via Wikimedia Commons. The cutout beside it is
          Threadshot&rsquo;s own.
        </p>
        <p className="flex items-center gap-2 lg:justify-end">
          <Sparkle className="size-4" /> 2026
        </p>
      </div>
    </footer>
  );
}
