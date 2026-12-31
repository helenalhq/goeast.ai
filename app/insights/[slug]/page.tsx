import { notFound } from "next/navigation";
import Link from "next/link";
import { itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import { getInsightWithHtml, getInsightSlugs, getInsightBySlug } from "@/lib/insights";
import { PHILOSOPHER_SLUGS } from "@/lib/types";
import TravelGuideEntryTracker from "@/components/TravelGuideEntryTracker";
import BackupKitFeature from "@/components/BackupKitFeature";
import TravelArticleEntry, { DIDI_GUIDE_SLUG, ESIM_GUIDE_SLUG, TRANSLATION_GUIDE_SLUG } from "@/components/TravelArticleEntry";
import OracleCta from "@/components/OracleCta";
import ZiWeiToolCTA from "@/components/ZiWeiToolCTA";
import ArticleConsultCTA from "@/components/ArticleConsultCTA";
import JsonLd from "@/components/JsonLd";
import CitationSnippet from "@/components/CitationSnippet";
import EmailCapture from "@/components/EmailCapture";
import { generateCitationSnippet } from "@/lib/citation-snippets";
import FAQ from "@/components/FAQ";
import { generateFAQs, generateFAQJsonLd } from "@/lib/faq-templates";
import RelatedContent from "@/components/RelatedContent";
import { getRelatedContent } from "@/lib/cross-references";
import type { Metadata } from "next";
import { TRAVEL_SOCIAL_ALT, TRAVEL_SOCIAL_IMAGE } from "@/lib/travel-social";
import { clipText } from "@/lib/text";

const RAIL_GUIDE_SLUG = "china-high-speed-rail-12306-guide";
const RAIL_SEARCH_DESCRIPTION = "Book China high-speed rail on 12306 with a passport. Check ticket release times, sold-out train waitlists, station changes and transfer planning.";

const FOOD_GUIDE_SLUG = "china-food-delivery-foreigner-guide";
const FOOD_SEARCH_DESCRIPTION = "Order food delivery in China with Meituan or Taobao Flash Shopping (formerly Ele.me). Set your hotel address, check payment options and meet the rider.";

const TRANSLATION_SEARCH_DESCRIPTION = "Compare Apple Translate, Microsoft Translator, WeChat and Google Translate for China. Download offline Chinese packs and check camera and voice limits.";

const updatedTravelSlugs = new Set([RAIL_GUIDE_SLUG, FOOD_GUIDE_SLUG, TRANSLATION_GUIDE_SLUG, DIDI_GUIDE_SLUG, "best-time-to-visit-china", "top-10-apps-for-china-travel", "china-esim-foreigner-guide"]);
const travelSocialSlugs = new Set([...updatedTravelSlugs, "google-maps-in-china-alternatives"]);

export async function generateStaticParams() {
  return getInsightSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const insight = getInsightBySlug(slug);
  if (!insight) return {};
  const philosopher = insight.philosopher_slug ? PHILOSOPHER_SLUGS[insight.philosopher_slug] : null;
  // Meta description: prefer the first takeaway as a standalone summary when it
  // fits; prepend the title only when the combined length stays within budget.
  const description = slug === RAIL_GUIDE_SLUG ? RAIL_SEARCH_DESCRIPTION : slug === FOOD_GUIDE_SLUG ? FOOD_SEARCH_DESCRIPTION : slug === TRANSLATION_GUIDE_SLUG ? TRANSLATION_SEARCH_DESCRIPTION : insight.takeaways?.length
    ? clipText(insight.takeaways[0], 155)
    : `${insight.title}. ${philosopher?.name ? `Learn about ${philosopher.name}'s philosophy and its modern applications.` : 'Explore Chinese philosophy concepts and their modern applications.'}`;
  const travel = travelSocialSlugs.has(slug);
  const ogImageUrl = travel ? TRAVEL_SOCIAL_IMAGE : "https://www.goeast.ai/insights/opengraph-image";
  return {
    title: `${insight.title} | GoEast.ai`,
    description,
    alternates: { canonical: `/insights/${slug}` },
    openGraph: {
      title: `${insight.title} | GoEast.ai`,
      url: `https://www.goeast.ai/insights/${slug}`,
      description: travel ? description : `${philosopher?.name || 'Chinese philosophy'} meets modern life: ${insight.title}`,
      type: "article",
      images: [{ url: ogImageUrl, width: 1200, height: 630, ...(travel ? { alt: TRAVEL_SOCIAL_ALT } : {}) }],
      publishedTime: insight.published_at || undefined,
      modifiedTime: insight.updated_at || insight.published_at || undefined,
      siteName: "GoEast.ai",
    },
    twitter: {
      card: "summary_large_image",
      title: `${insight.title} | GoEast.ai`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function InsightDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const insight = await getInsightWithHtml(slug);
  if (!insight) notFound();

  const philosopher = insight.philosopher_slug ? PHILOSOPHER_SLUGS[insight.philosopher_slug] : null;
  const isRailGuide = slug === RAIL_GUIDE_SLUG;
  // This review branch has its own Vercel URL. The existing authenticated
  // itinerary test flow stays on preview.goeast.ai, not on that branch URL.
  const railItineraryPreview = isRailGuide && process.env.VERCEL_ENV === "preview" &&
    ["preview/pudong-rail-decision-dec12", "preview/rail-waitlist-dec26"].includes(process.env.VERCEL_GIT_COMMIT_REF ?? "");
  const railFollowOn = isRailGuide ? insight.content.indexOf('<h2 id="hangzhou-pudong-flight">') : -1;
  const isEsimGuide = slug === ESIM_GUIDE_SLUG;
  const isTranslationGuide = slug === TRANSLATION_GUIDE_SLUG;
  const isDidiGuide = slug === DIDI_GUIDE_SLUG;
  const geoPreview = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feat/chatgpt-geo-intent-20261229";
  const guideSource = isRailGuide ? "rail_guide" : isTranslationGuide ? "translation_guide" : isDidiGuide ? "didi_guide" : null;
  const translationItineraryPreview = isTranslationGuide && process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "preview/translation-guide-dec29";
  const followOn = isEsimGuide || isTranslationGuide || isDidiGuide ? insight.content.indexOf("<h2>Related guides</h2>") : railFollowOn;
  const articleLead = followOn >= 0 ? insight.content.slice(0, followOn) : insight.content;
  const showsUpdatedDate = updatedTravelSlugs.has(slug);
  const displayDate = showsUpdatedDate ? insight.updated_at || insight.published_at : insight.published_at;

  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: insight.title,
          description: slug === RAIL_GUIDE_SLUG ? RAIL_SEARCH_DESCRIPTION : slug === FOOD_GUIDE_SLUG ? FOOD_SEARCH_DESCRIPTION : slug === TRANSLATION_GUIDE_SLUG ? TRANSLATION_SEARCH_DESCRIPTION : insight.takeaways?.length
            ? clipText(`${insight.title}. ${insight.takeaways[0]}`, 155)
            : `Explore ${philosopher?.name || 'Chinese philosophy'} in the modern world.`,
          url: `https://www.goeast.ai/insights/${insight.slug}`,
          image: travelSocialSlugs.has(slug) ? TRAVEL_SOCIAL_IMAGE : "https://www.goeast.ai/insights/opengraph-image",
          datePublished: insight.published_at || undefined,
          dateModified: insight.updated_at || insight.published_at || undefined,
          author: { "@type": "Organization", name: "GoEast Editorial Team", url: "https://www.goeast.ai/about" },
          publisher: {
            "@type": "Organization",
            name: "GoEast.ai",
            url: "https://www.goeast.ai",
            logo: { "@type": "ImageObject", url: "https://www.goeast.ai/images/logo.png" },
          },
          mainEntityOfPage: {
            "@type": "WebPage",
            "@id": `https://www.goeast.ai/insights/${insight.slug}`,
          },
        }}
      />
      {insight.how_to && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "HowTo",
            name: insight.how_to.name,
            description: insight.how_to.description,
            step: insight.how_to.steps.map((step, index) => ({
              "@type": "HowToStep",
              position: index + 1,
              name: step.name,
              text: step.text,
            })),
          }}
        />
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://www.goeast.ai" },
            { "@type": "ListItem", position: 2, name: "Insights", item: "https://www.goeast.ai/insights" },
            { "@type": "ListItem", position: 3, name: insight.title, item: `https://www.goeast.ai/insights/${insight.slug}` },
          ],
        }}
      />

      {/* Hero */}
      <section className="bg-cream py-12 px-4">
        <div className="max-w-3xl mx-auto text-center">
          {philosopher && (
            <span className="text-xs text-warm/60 mb-4 block">
              {philosopher.name} · {philosopher.name_zh}
            </span>
          )}
          <h1 className="text-3xl md:text-4xl font-bold text-ink mb-2">{insight.title}</h1>
          {insight.title_zh && (
            <p className="text-lg text-warm">{insight.title_zh}</p>
          )}
          <p className="text-xs text-warm/60 mt-4">
            By <span className="text-ink/70">GoEast Editorial Team</span>
            {displayDate && (
              <> · {showsUpdatedDate ? (insight.updated_at ? "Updated" : "Published") : "Last reviewed"} <time dateTime={displayDate}>{new Date(displayDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", ...(showsUpdatedDate ? { timeZone: "UTC" } : {}) })}</time></>
            )}
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 py-12">
        {/* Breadcrumb */}
        <nav className="text-sm text-warm mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-china-red transition-colors">Home</Link>
          <span>/</span>
          <Link href="/insights" className="hover:text-china-red transition-colors">Insights</Link>
          <span>/</span>
          <span className="text-ink">{insight.title}</span>
        </nav>

        {guideSource && <TravelGuideEntryTracker source={guideSource} />}
        <CitationSnippet text={generateCitationSnippet({ type: "insight", data: insight })} />

        {/* Key Takeaways */}
        {insight.takeaways && insight.takeaways.length > 0 && (
          <section className="mb-10 p-5 bg-cream rounded-lg border border-sand">
            <h2 className="text-sm font-semibold text-ink mb-3 uppercase tracking-wide">Key Takeaways</h2>
            <ul className="space-y-2">
              {insight.takeaways.map((item, i) => (
                <li key={i} className="flex gap-3 text-sm text-ink/80 leading-relaxed">
                  <span className="text-china-red font-serif font-bold">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isRailGuide && <div className="mb-10"><BackupKitFeature source="rail_guide" /></div>}

        {!isRailGuide && !isEsimGuide && !isTranslationGuide && !isDidiGuide && <TravelArticleEntry slug={slug} />}

        {/* Content */}
        <div className="prose prose-warm max-w-none mb-10" dangerouslySetInnerHTML={{ __html: articleLead }} />

        {isRailGuide && <TravelArticleEntry slug={slug} itineraryOpen={itineraryDiscoveryOpen()} itineraryPreview={railItineraryPreview || geoPreview} />}


        {isEsimGuide && <TravelArticleEntry slug={slug} />}
        {isTranslationGuide && <TravelArticleEntry slug={slug} itineraryOpen={itineraryDiscoveryOpen()} itineraryPreview={translationItineraryPreview || geoPreview} />}

        {isDidiGuide && <TravelArticleEntry slug={slug} itineraryOpen={itineraryDiscoveryOpen()} itineraryPreview={geoPreview} />}

        {followOn >= 0 && (
          <div className="prose prose-warm max-w-none mb-10" dangerouslySetInnerHTML={{ __html: insight.content.slice(followOn) }} />
        )}

        {/* In-article consultation CTA — only on high-traffic philosophy articles */}
        {(insight.slug === "confucius-leadership" || insight.slug === "taoism-vs-confucianism") && (
          <ArticleConsultCTA
            sourceArticle={`/insights/${insight.slug}`}
            title={
              insight.slug === "confucius-leadership"
                ? "Facing a leadership decision right now?"
                : "Wondering how these philosophies apply to your life?"
            }
            subtitle={
              insight.slug === "confucius-leadership"
                ? "Bring a real challenge to the I Ching Oracle. Get a classical teaching, an AI interpretation, and two perspectives — in about two minutes."
                : "Bring a real question about balance, timing, or a decision you're weighing. Get a structured I Ching reading with classical text and AI interpretation."
            }
          />
        )}

        {/* Philosopher link */}
        {philosopher && (
          <section className="mb-10 p-4 bg-cream rounded-lg border border-sand">
            <p className="text-sm text-warm/70 mb-3">
              This article draws on the philosophy of {philosopher.name}.
            </p>
            <Link
              href={`/philosophers/${philosopher.slug}`}
              className="inline-block px-4 py-2 rounded-full text-white font-medium text-sm hover:opacity-90 transition-opacity bg-ink"
            >
              Read about {philosopher.name} →
            </Link>
          </section>
        )}

        {/* Related concepts */}
        {insight.concept_slugs && insight.concept_slugs.length > 0 && (
          <section className="mb-10">
            <h2 className="text-lg font-semibold text-ink mb-3">Key Concepts</h2>
            <div className="flex flex-wrap gap-3">
              {insight.concept_slugs.map((slug) => (
                <Link
                  key={slug}
                  href={`/glossary/${slug}`}
                  className="px-3 py-1.5 rounded-full bg-cream border border-sand text-sm text-ink hover:border-warm/40 hover:text-china-red transition-colors"
                >
                  {slug.charAt(0).toUpperCase() + slug.slice(1)}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Related Content */}
        <RelatedContent
          items={getRelatedContent({
            type: "insight",
            slug: insight.slug,
            philosopherSlug: insight.philosopher_slug,
            conceptSlugs: insight.concept_slugs,
          })}
        />
        {(() => {
          const faqs = generateFAQs({ type: "insight", data: insight });
          return <FAQ items={faqs} jsonLd={generateFAQJsonLd(faqs)} />;
        })()}

        {/* Experience CTA — matches the article's topic */}
        {insight.philosopher_slug ? (
          <OracleCta
            philosopherSlug={insight.philosopher_slug}
            philosopherName={philosopher?.name}
            philosopherNameZh={philosopher?.name_zh}
            schoolId={philosopher?.school}
          />
        ) : insight.slug === "chinese-horoscope-vs-western-astrology" ? (
          <ZiWeiToolCTA
            sourceArticle={`/insights/${insight.slug}`}
            message="Curious what your own Zi Wei chart looks like? Generate one free — it takes less than a minute."
          />
        ) : (
          <div className="mt-12 p-6 bg-cream/60 rounded-sm text-center">
            <p className="font-serif text-ink text-lg mb-4">Explore more China guides</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/china-travel-guide"
                className="inline-block px-7 py-3 rounded-sm bg-ink text-white font-medium text-sm transition-colors hover:opacity-90 no-underline"
              >
                China Travel Guide →
              </Link>
              <Link
                href="/insights"
                className="inline-block px-7 py-3 rounded-sm border border-sand text-ink font-medium text-sm hover:border-china-red hover:text-china-red transition-colors no-underline"
              >
                More Practical Guides
              </Link>
            </div>
          </div>
        )}

        {/* Email Capture */}
        <div className="mt-10">
          <EmailCapture
            title="Explore More of GoEast"
            subtitle="New guides on Chinese philosophy, I Ching, and practical life in China."
            source={`insight_${insight.slug}`}
          />
        </div>
      </div>
    </article>
  );
}
