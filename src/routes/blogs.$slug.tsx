import { createFileRoute, Link } from "@tanstack/react-router";
import { Nav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Footer";
import { SmoothScroll } from "@/lib/smooth-scroll";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { motion } from "framer-motion";
import { Clock, ArrowRight, ArrowLeft, FileText, Calendar, Phone } from "lucide-react";
import { getBlogsFn, type BlogPost } from "@/lib/blogs-service";
import { treatmentsData } from "@/lib/treatments-data";

export const Route = createFileRoute("/blogs/$slug")({
  loader: async ({ params }) => {
    const blogs = await getBlogsFn();
    const blog = blogs.find((d) => d.slug === params.slug);
    return { blogs, blog };
  },
  component: BlogDetail,
  head: ({ loaderData }) => {
    const b = loaderData?.blog;
    return {
      meta: [
        { title: b ? `${b.title} | Shree Neuro Clinic Blog` : "Blog | Shree Neuro Clinic" },
        {
          name: "description",
          content: b ? b.excerpt : "Expert neurology insights from Shree Neuro Clinic.",
        },
      ],
    };
  },
});

function BlogDetail() {
  const { blogs, blog: b } = Route.useLoaderData();

  if (!b) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <SmoothScroll />
        <Nav />
        <div className="text-center">
          <h1 className="font-display text-4xl mb-4">Article not found</h1>
          <Link to="/blogs" className="text-primary hover:underline">
            Back to all articles
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const idx = blogs.findIndex((d) => d.slug === b.slug);
  const prev = idx > 0 ? blogs[idx - 1] : null;
  const next = idx < blogs.length - 1 ? blogs[idx + 1] : null;

  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: b.title,
    description: b.excerpt,
    author: { "@type": "Person", name: b.author },
    datePublished: b.publishDate,
    publisher: {
      "@type": "MedicalOrganization",
      name: "Shree Neuro Clinic",
      url: "https://shreeneuro.in",
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://shreeneuro.in/blogs/${b.slug}` },
  };

  // Enhanced Markdown parser to HTML
  const htmlContent = b.content
    .split("\n\n")
    .map((block, index) => {
      const trimmedBlock = block.trim();
      if (!trimmedBlock) return "";

      // H2 Heading
      if (trimmedBlock.startsWith("## ")) {
        return `<h2 class="font-display text-2xl md:text-3xl mt-10 mb-4 text-foreground font-semibold">${trimmedBlock.slice(3)}</h2>`;
      }

      // H3 Heading
      if (trimmedBlock.startsWith("### ")) {
        return `<h3 class="font-display text-xl md:text-2xl mt-8 mb-3 text-foreground font-semibold">${trimmedBlock.slice(4)}</h3>`;
      }

      // Bullet List
      if (trimmedBlock.startsWith("- ")) {
        const items = trimmedBlock
          .split("\n")
          .filter((l) => l.trim().startsWith("- "))
          .map((l) => `<li class="mb-1.5">${l.trim().slice(2)}</li>`)
          .join("");
        return `<ul class="list-disc pl-5 space-y-1.5 text-muted-foreground mb-6">${items}</ul>`;
      }

      // Callout Box (Special styling for Key Takeaways)
      if (trimmedBlock.startsWith("> ")) {
        const text = trimmedBlock
          .split("\n")
          .map((line) => line.replace(/^>\s?/, ""))
          .join("<br />");
        
        const isKeyTakeaway = trimmedBlock.toLowerCase().includes("takeaway") || trimmedBlock.toLowerCase().includes("key");
        const cleanText = text.replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, "");
        
        if (isKeyTakeaway) {
          // Format as a premium Key Takeaways block
          const bulletListText = cleanText
            .split("<br />")
            .filter((l) => l.trim() !== "" && !l.toLowerCase().includes("takeaway"))
            .map((l) => {
              const cleanedLine = l.replace(/^-\s?/, "").replace(/^\*\s?/, "");
              return `<li class="mb-1 flex items-start gap-2">
                <span class="text-primary mt-1 shrink-0">•</span>
                <span>${cleanedLine}</span>
              </li>`;
            })
            .join("");

          return `<div class="my-6 p-6 rounded-2xl bg-muted/40 border-l-4 border-primary text-foreground/90 leading-relaxed">
            <div class="flex items-center gap-2 font-display font-semibold mb-3 text-foreground text-sm uppercase tracking-wider">
              <span>💡</span> Key Takeaways
            </div>
            <ul class="text-sm space-y-1.5 text-muted-foreground">${bulletListText}</ul>
          </div>`;
        }
        
        return `<div class="my-6 p-6 rounded-2xl bg-primary/5 border-l-4 border-primary text-foreground/90 leading-relaxed italic">${cleanText}</div>`;
      }

      // Replace image markdown anywhere in the block: ![alt](url)
      let processedBlock = trimmedBlock.replace(/!\[(.*?)\]\((.*?)\)/g, (match, alt, src) => {
        return `<div class="my-8 overflow-hidden rounded-2xl border border-border bg-muted/20">
          <img src="${src}" alt="${alt}" class="w-full h-auto object-cover max-h-[450px] mx-auto" />
          ${alt ? `<p class="text-xs text-center text-muted-foreground mt-2 px-4 py-2 border-t border-border bg-muted/10">${alt}</p>` : ""}
        </div>`;
      });

      // Handle inline bold **text** and links [text](url)
      const formattedText = processedBlock
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" class="text-primary hover:underline" target="_blank" rel="noopener noreferrer">$1</a>');

      // First paragraph can be styled as a Lead/Introduction paragraph
      const isIntroText = index === 0 && 
        !trimmedBlock.startsWith("##") && 
        !trimmedBlock.startsWith("-") && 
        !trimmedBlock.startsWith(">") && 
        !trimmedBlock.startsWith("![");

      if (isIntroText) {
        return `<p class="text-foreground text-lg md:text-xl font-medium leading-relaxed mb-6">${formattedText}</p>`;
      }

      return `<p class="text-muted-foreground leading-relaxed mb-4">${formattedText}</p>`;
    })
    .join("");

  const disclaimerHtml = `
    <div class="mt-10 p-5 rounded-2xl bg-muted/20 border border-border/40 text-[11px] text-muted-foreground leading-relaxed">
      <strong>Medical Disclaimer:</strong> The information provided in this article is for educational purposes only and does not substitute professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition.
    </div>
  `;

  // Determine Related Conditions
  const relatedConditions = (b.relatedConditions ?? [])
    .map((slug) => treatmentsData.find((t) => t.slug === slug))
    .filter((t): t is typeof treatmentsData[0] => !!t);

  // If none specified, select up to 3 default related ones matching titles/keywords
  const finalRelatedConditions = relatedConditions.length > 0
    ? relatedConditions
    : treatmentsData
        .filter(
          (t) =>
            b.title.toLowerCase().includes(t.title.split(" ")[0].toLowerCase()) ||
            b.category.toLowerCase().includes(t.category.toLowerCase())
        )
        .slice(0, 3);

  // If still empty, fall back to first 3 treatments
  if (finalRelatedConditions.length === 0 && treatmentsData.length > 0) {
    finalRelatedConditions.push(...treatmentsData.slice(0, 3));
  }

  // Determine Related Articles
  const relatedBlogs = (b.relatedBlogs ?? [])
    .map((slug) => blogs.find((x) => x.slug === slug))
    .filter((x): x is BlogPost => !!x);

  const finalRelatedBlogs =
    relatedBlogs.length >= 3
      ? relatedBlogs
      : [
          ...relatedBlogs,
          ...blogs.filter(
            (x) =>
              x.slug !== b.slug &&
              x.category === b.category &&
              !relatedBlogs.some((r) => r.slug === x.slug)
          ),
        ].slice(0, 3);

  // Fill up with any other blogs if still less than 3
  if (finalRelatedBlogs.length < 3) {
    const extra = blogs.filter(
      (x) => x.slug !== b.slug && !finalRelatedBlogs.some((r) => r.slug === x.slug)
    );
    finalRelatedBlogs.push(...extra);
  }
  const finalRelatedBlogsToRender = finalRelatedBlogs.slice(0, 3);

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <SmoothScroll />
      <Nav />

      {/* Hero Section */}
      <section className="pt-36 pb-12 px-4 sm:px-6 relative overflow-hidden bg-background">
        <div className="absolute top-0 right-1/4 w-[500px] h-[300px] rounded-full bg-primary/4 blur-3xl -z-10" />
        <div className="w-full max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="flex flex-col items-center"
          >
            {/* Category / Breadcrumb */}
            <span className="text-xs uppercase tracking-[0.25em] text-primary font-bold mb-4 bg-primary/8 px-3 py-1 rounded-full">
              {b.category}
            </span>

            {/* Blog Title / H1 */}
            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-[1.1] max-w-4xl text-foreground font-bold mb-6">
              {b.title}
            </h1>

            {/* Published Date */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/40 px-3.5 py-1.5 rounded-full">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span>
                {new Date(b.publishDate).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
              <span className="text-border mx-1">|</span>
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>{b.readTime} min read</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Content Section (Two Column Layout) */}
      <section className="pb-20 px-4 sm:px-6">
        <div className="w-full max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-3 gap-8 items-start">
            
            {/* Left Column: Article Body (takes 2 cols on lg) */}
            <div className="lg:col-span-2 space-y-6">
              <motion.article
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="glass rounded-[2rem] p-6 md:p-10"
              >
                <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
                <div dangerouslySetInnerHTML={{ __html: disclaimerHtml }} />
              </motion.article>

              {/* Prev/Next Navigation */}
              <div className="flex justify-between gap-4 mt-6">
                {prev ? (
                  <Link
                    to="/blogs/$slug"
                    params={{ slug: prev.slug }}
                    className="group glass rounded-2xl px-5 py-4 flex items-center gap-3 hover:border-primary/40 transition max-w-[48%] block"
                  >
                    <ArrowLeft className="w-4 h-4 text-primary shrink-0 group-hover:-translate-x-1 transition" />
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                        Previous
                      </div>
                      <div className="font-display text-xs sm:text-sm leading-tight line-clamp-2 text-left">
                        {prev.title}
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div />
                )}
                {next ? (
                  <Link
                    to="/blogs/$slug"
                    params={{ slug: next.slug }}
                    className="group glass rounded-2xl px-5 py-4 flex items-center gap-3 hover:border-primary/40 transition max-w-[48%] ml-auto text-right block"
                  >
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                        Next
                      </div>
                      <div className="font-display text-xs sm:text-sm leading-tight line-clamp-2 text-right">
                        {next.title}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-primary shrink-0 group-hover:translate-x-1 transition" />
                  </Link>
                ) : (
                  <div />
                )}
              </div>
            </div>

            {/* Right Column: Sidebar (takes 1 col on lg) */}
            <div className="space-y-6 lg:sticky lg:top-24">
              
              {/* Consultation Card */}
              <div className="bg-primary/95 text-primary-foreground rounded-3xl p-8 shadow-elegant text-center relative overflow-hidden border border-primary/20">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                <h3 className="font-display text-2xl font-bold mb-3 text-white">Need a Consultation?</h3>
                <p className="text-white/80 text-sm mb-6 leading-relaxed">
                  Schedule a comprehensive neurological evaluation with Dr. Behuria today.
                </p>
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center w-full bg-white text-primary font-semibold px-6 py-3.5 rounded-2xl hover:opacity-90 transition text-sm mb-4"
                >
                  Book Appointment
                </Link>
                <p className="text-white/60 text-xs">Available Mon - Sat, 10AM - 6PM</p>
              </div>

              {/* Related Conditions List */}
              {finalRelatedConditions.length > 0 && (
                <div className="glass rounded-3xl p-6 border border-border/60">
                  <h3 className="font-display text-lg font-bold mb-4 border-b border-border/40 pb-2">
                    Related Conditions
                  </h3>
                  <div className="space-y-2">
                    {finalRelatedConditions.map((cond) => (
                      <Link
                        key={cond.slug}
                        to="/treatments/$slug"
                        params={{ slug: cond.slug }}
                        className="flex items-center justify-between p-3.5 rounded-xl border border-border/40 bg-white/50 hover:bg-primary/5 hover:border-primary/40 transition group text-xs font-semibold"
                      >
                        <span className="text-foreground group-hover:text-primary transition-colors">
                          {cond.title}
                        </span>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Related Articles Section (Spanning full width at the bottom) */}
          {finalRelatedBlogsToRender.length > 0 && (
            <div className="mt-20 pt-10 border-t border-border/40">
              <h2 className="font-display text-3xl text-center mb-10 text-foreground font-bold">
                Related Articles
              </h2>
              <div className="grid md:grid-cols-3 gap-6">
                {finalRelatedBlogsToRender.map((post) => (
                  <Link
                    key={post.slug}
                    to="/blogs/$slug"
                    params={{ slug: post.slug }}
                    className="group glass rounded-3xl overflow-hidden hover:border-primary/40 transition flex flex-col h-full"
                  >
                    {/* Nice card image placeholder/background */}
                    <div className="h-44 w-full bg-gradient-primary/5 relative overflow-hidden flex items-center justify-center border-b border-border/40">
                      <div className="absolute inset-0 bg-gradient-primary opacity-0 group-hover:opacity-10 transition-opacity duration-300" />
                      <FileText className="w-12 h-12 text-primary/30 group-hover:scale-110 transition-transform duration-300" />
                    </div>
                    <div className="p-6 flex flex-col justify-between flex-1">
                      <div>
                        <span className="text-[10px] uppercase tracking-widest text-primary font-bold bg-primary/8 px-2.5 py-0.5 rounded-full inline-block mb-3">
                          {post.category}
                        </span>
                        <h3 className="font-display text-lg font-bold mb-2 leading-snug group-hover:text-primary transition-colors line-clamp-2">
                          {post.title}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-4">
                          {post.excerpt}
                        </p>
                      </div>
                      <div className="flex justify-between items-center text-[10px] font-semibold text-primary mt-2">
                        <span>Read Article</span>
                        <span className="text-muted-foreground font-normal">{post.readTime} min read</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

        </div>
      </section>

      <Footer />
    </div>
  );
}
