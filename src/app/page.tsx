import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AlbumArt3D from "@/components/AlbumArt3D";
import NewsletterForm from "@/components/NewsletterForm";
import { album, members, site } from "@/lib/site";
import { formatShowDate, formatShowTime, getShows } from "@/lib/shows";

// Title, description and share card come from the root layout.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const nextShow = (await getShows())[0];

  return (
    <>
      {/* Hero — band against the yellow wall, lockup over the left player's knee.
          Sizes and offsets use container-width units (cqw) so the lockup stays
          pinned to the same spot in the photo at every screen width; clamp()
          floors keep it readable on phones. */}
      <section className="@container relative w-full bg-[#c9b25a]">
        <div className="relative aspect-[1910/1234] w-full">
          <Image
            src="/hero-band.jpg"
            alt="The five members of Golden Flower standing against a yellow wall"
            fill
            sizes="100vw"
            preload
            className="object-cover"
          />
          {/* Soft shade behind the lockup so it reads over the wall and jeans. */}
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_12%_82%,rgba(0,0,0,0.55),rgba(0,0,0,0.2)_30%,transparent_55%)]"
          />
          <div className="absolute bottom-[max(14px,8cqw)] left-[max(16px,3.5cqw)] w-[max(140px,25cqw)]">
            <h1>
              <Image
                src="/logo.png"
                alt={site.name}
                width={960}
                height={354}
                preload
                sizes="(max-width: 600px) 140px, 25vw"
                className="h-auto w-full brightness-0 invert drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
              />
            </h1>
            <p className="mt-[max(6px,0.9cqw)] text-[max(8.5px,1.15cqw)] font-semibold uppercase tracking-[0.2em] whitespace-nowrap sm:tracking-[0.3em] text-paper drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              {site.tagline}
            </p>
          </div>
        </div>
      </section>

      {/* Press quote banner */}
      <figure className="bg-ink px-5 py-7 text-center text-paper sm:px-8 sm:py-9">
        <blockquote className="mx-auto max-w-3xl font-serif text-xl italic leading-snug sm:text-3xl">
          “A truly unique entity in the modern jazz landscape.”
        </blockquote>
        <figcaption className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-gold sm:text-sm">
          Dave King <span className="text-paper/50">·</span> The Bad Plus
        </figcaption>
      </figure>

      {/* Album feature */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div className="order-2 md:order-1">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-rose">
              Debut Studio Album
            </p>
            <h2 className="mt-3 font-serif text-4xl font-semibold text-blue sm:text-5xl">
              {album.title}
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              Our first studio album is here. Order your physical or digital copy
              today.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={album.buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep"
              >
                Buy Now
              </a>
              <a
                href={site.appleMusic}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-blue transition-colors hover:bg-blue hover:text-paper"
              >
                Listen
              </a>
            </div>
          </div>
          <div className="order-1 flex justify-center md:order-2">
            <AlbumArt3D
              src="/album-cover.png"
              alt={`${album.title} album cover`}
              className="w-full max-w-md"
            />
          </div>
        </div>
      </section>

      {/* Album press quote */}
      <figure className="border-t border-line/70 px-5 py-14 text-center sm:px-8 sm:py-20">
        <blockquote className="mx-auto max-w-3xl font-serif text-xl italic leading-snug text-blue sm:text-2xl">
          “With this album, Golden Flower claim their niche with a sense of
          vivacity and adventure. Sonic novelty and free spirit converge to
          push boundaries without academic baggage…if you want jazz for the
          soul, go with Golden Flower.”
        </blockquote>
        <figcaption className="mt-4 text-xs font-semibold uppercase tracking-[0.25em] text-rose sm:text-sm">
          Bao Le-Huu <span className="text-ink-soft/60">·</span>{" "}
          <a
            href="https://www.orlandoweekly.com/music/this-little-underground/young-orlando-jazz-supergroup-golden-flower-release-debut-album-at-last/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-rose/40 underline-offset-4 transition-colors hover:text-blue hover:decoration-blue"
          >
            Orlando Weekly
          </a>
        </figcaption>
      </figure>

      {/* Upcoming shows — highlight the next one, link to the full list */}
      {nextShow && (
        <section className="border-t border-line/70 bg-paper-alt">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-serif text-4xl font-semibold text-blue sm:text-5xl">
                Upcoming Shows
              </h2>
              <Link
                href="/shows"
                className="rounded-full border border-blue px-6 py-2.5 text-sm font-semibold uppercase tracking-[0.15em] text-blue transition-colors hover:bg-blue hover:text-paper"
              >
                See All
              </Link>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-line bg-paper md:grid md:grid-cols-2">
              {/* Plain <img>: Airtable URLs are dynamic/expiring, so next/image optimization isn't a fit. */}
              {nextShow.imageUrl && (
                <img
                  src={nextShow.imageUrl}
                  alt=""
                  className="h-56 w-full object-cover md:h-full"
                />
              )}
              <div className="p-6 sm:p-8">
                <h3 className="font-serif text-2xl font-semibold text-blue sm:text-3xl">
                  {nextShow.title}
                </h3>
                <p className="mt-2 text-sm font-semibold uppercase tracking-[0.15em] text-teal">
                  {formatShowDate(nextShow.date)}
                  {formatShowTime(nextShow.startTime) &&
                    ` · ${formatShowTime(nextShow.startTime)}`}
                  {formatShowTime(nextShow.endTime) &&
                    ` – ${formatShowTime(nextShow.endTime)}`}
                </p>
                {nextShow.address && (
                  <p className="mt-1 text-ink-soft">
                    {nextShow.mapUrl ? (
                      <a
                        href={nextShow.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue"
                      >
                        {nextShow.address}
                      </a>
                    ) : (
                      nextShow.address
                    )}
                  </p>
                )}
                {nextShow.description && (
                  <p className="mt-4 leading-relaxed text-ink-soft">
                    {nextShow.description}
                  </p>
                )}
                {nextShow.ticketLink && (
                  <a
                    href={nextShow.ticketLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-block rounded-full bg-blue px-6 py-2.5 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep"
                  >
                    Tickets & Info
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Band photo */}
      <div className="relative aspect-[3/2] w-full sm:aspect-[16/9] lg:aspect-[21/9]">
        <Image
          src="/band-photo.jpg"
          alt="The five members of Golden Flower, an Orlando progressive jazz band"
          fill
          sizes="100vw"
          className="object-cover object-[center_30%]"
        />
      </div>

      {/* Bio */}
      <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="space-y-6 text-lg leading-relaxed text-ink-soft">
          <p>
            Forged in the heat of Florida comes one of the most exciting new
            voices in progressive jazz — Golden Flower is a progressive jazz band
            based in Orlando. The group focuses on the heartbeat of rhythm in
            each of their songs, intricately crafting compositions that explore
            international musical influences and are full of adventurous
            improvisation and deep emotional energy. Blending eclectic styles of
            progressive rock, jazz, funk, South American musics, South Asian
            musics, and electronic dance music, Golden Flower finds a sound and
            genre all of its own.
          </p>
          <p>
            Golden Flower has a residency at The Nook on Robinson in Orlando and
            has performed at the Dr. Phillips Center, City Arts for the In-Between
            Series, the Orlando Fringe Festival, and with Bobby Callender for the
            50th anniversary of The Way: First Book of Experiences at the Timucua
            Arts Foundation. Its members have also performed with other acclaimed
            acts on national and international tours.
          </p>
        </div>
        <Link
          href="/shows"
          className="mt-8 inline-block text-sm font-semibold uppercase tracking-[0.2em] text-blue hover:text-blue-deep"
        >
          See upcoming shows →
        </Link>
      </section>

      {/* Video */}
      <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="relative aspect-video overflow-hidden rounded-2xl border border-line bg-black shadow-lg">
          <iframe
            className="absolute inset-0 h-full w-full"
            src="https://www.youtube-nocookie.com/embed/5Ktoz_LW96s"
            title="Golden Flower — live performance"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </section>

      {/* Meet the band */}
      <section className="border-t border-line/70 bg-paper-alt">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 className="font-serif text-4xl font-semibold text-blue sm:text-5xl">
            Meet the Band
          </h2>
          <div className="mt-10 max-w-3xl border-t border-line">
            {members.map((m) => (
              <div key={m.name} className="border-b border-line py-5">
                <span className="text-lg font-semibold text-ink">
                  {m.name}
                </span>
                <span className="mt-1 block text-sm uppercase tracking-[0.15em] text-teal">
                  {m.role}
                </span>
              </div>
            ))}
            {/* Bio accordions hidden until real member bios are written.
                Restore the <details>/<summary> version (git history) to bring
                back the expandable "+" bios. */}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section
        id="newsletter"
        className="border-t border-line/70 bg-blue text-paper"
      >
        <div className="mx-auto max-w-2xl px-5 py-16 text-center sm:px-8 sm:py-20">
          <h2 className="font-serif text-3xl font-semibold sm:text-4xl">
            Join our newsletter
          </h2>
          <p className="mx-auto mt-4 max-w-md text-paper/80">
            Sign up with your email address to receive news and updates, show and
            album release announcements, and more.
          </p>
          <div className="mt-8">
            <NewsletterForm />
          </div>
        </div>
      </section>
    </>
  );
}
