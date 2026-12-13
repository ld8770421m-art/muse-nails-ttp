import { SiteNav } from "@/components/site/nav";
import { Hero } from "@/components/site/hero";
import { Intro } from "@/components/site/intro";
import { Services } from "@/components/site/services";
import { Gallery } from "@/components/site/gallery";
import { About } from "@/components/site/about";
import { Contact } from "@/components/site/contact";
import { SiteFooter } from "@/components/site/footer";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "NailSalon",
  name: "Muse Nails TTP",
  description:
    "Artisan nail studio at Tea Tree Plus, Modbury offering natural, hand-crafted manicures, pedicures and nail art.",
  email: "musenailsttp@gmail.com",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Shop 22, Tea Tree Plus (TTP)",
    addressLocality: "Modbury",
    addressRegion: "SA",
    postalCode: "5092",
    addressCountry: "AU",
  },
  areaServed: "Adelaide, South Australia",
  priceRange: "$$",
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      opens: "09:30",
      closes: "18:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Sunday",
      opens: "10:00",
      closes: "16:00",
    },
  ],
  url: "https://musenailsttp.com",
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteNav />
      <main className="flex min-h-screen flex-col">
        <Hero />
        <Intro />
        <Services />
        <Gallery />
        <About />
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
