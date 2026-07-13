import { Reveal } from "./Reveal";
import { motion } from "framer-motion";
import { ArrowUpRight, Clock, FileText } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { blogsData } from "@/lib/blogs-data";
import type { BlogPost } from "@/lib/blogs-service";
import { getFirstImageUrl } from "@/lib/utils";

export function Blog({ posts }: { posts?: BlogPost[] }) {
  // Show the latest 3 posts
  const activePosts = (posts ?? blogsData).slice(0, 3);

  return (
    <section id="blog" className="relative py-32 px-6">
      <div className="container mx-auto max-w-7xl">
        <div className="flex items-end justify-between flex-wrap gap-6">
          <Reveal>
            <p className="text-sm uppercase tracking-[0.3em] text-primary/90 mb-4">— Journal</p>
            <h2 className="font-display text-5xl md:text-7xl leading-[0.95] max-w-3xl">
              From the <span className="italic text-gradient">blog.</span>
            </h2>
          </Reveal>
          <Link
            to="/blogs"
            className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-2"
          >
            View all articles <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-16">
          {activePosts.map((p, i) => {
            const imageUrl = getFirstImageUrl(p.content);

            return (
              <motion.div
                key={p.slug}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.1 }}
                whileHover={{ y: -6 }}
                className="h-full"
              >
                <Link
                  to="/blogs/$slug"
                  params={{ slug: p.slug }}
                  className="group glass rounded-[2rem] overflow-hidden hover:border-primary/40 transition flex flex-col h-full block"
                >
                  {/* Card Image */}
                  <div className="h-48 md:h-52 w-full bg-gradient-primary/5 relative overflow-hidden flex items-center justify-center border-b border-border/40 shrink-0">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="flex items-center justify-center w-full h-full bg-muted/30">
                        <FileText className="w-12 h-12 text-primary/30 group-hover:scale-110 transition-transform duration-300" />
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-6 md:p-8 flex flex-col justify-between flex-1">
                    <div>
                      <span className="text-xs uppercase tracking-widest text-primary font-semibold">
                        {p.category}
                      </span>
                      <h3 className="font-display text-2xl mt-4 leading-tight group-hover:text-primary transition line-clamp-2">
                        {p.title}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
                        {p.excerpt}
                      </p>
                    </div>
                    <div className="mt-8 flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border/20">
                      <span className="flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3 text-primary" /> {p.readTime} min read
                      </span>
                      <div className="flex items-center gap-1 font-semibold text-primary">
                        <span>Read</span>
                        <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
