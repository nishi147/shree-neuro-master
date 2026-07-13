import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { Nav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Footer";
import { SmoothScroll } from "@/lib/smooth-scroll";
import { motion, AnimatePresence } from "framer-motion";
import { 
  getBlogsFn, 
  saveBlogFn, 
  deleteBlogFn, 
  uploadImageLocalFn, 
  type BlogPost 
} from "@/lib/blogs-service";
import { treatmentsData } from "@/lib/treatments-data";
import { 
  Lock, 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  LogOut, 
  Heading2, 
  Heading3, 
  List, 
  Quote, 
  Link2, 
  Image as ImageIcon, 
  ArrowLeft, 
  Eye, 
  FileText, 
  Check, 
  Loader2, 
  ExternalLink 
} from "lucide-react";
import { Toaster, toast } from "sonner";

export const Route = createFileRoute("/admin")({
  loader: async () => {
    const blogs = await getBlogsFn();
    return { blogs };
  },
  component: AdminPanel,
  head: () => ({
    meta: [
      { title: "Admin Portal | Shree Neuro Clinic" },
      { name: "robots", content: "noindex, nofollow" }
    ]
  })
});

function AdminPanel() {
  const { blogs: initialBlogs } = Route.useLoaderData();
  const router = useRouter();

  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Blog management state
  const [blogs, setBlogs] = useState<BlogPost[]>(initialBlogs);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBlog, setSelectedBlog] = useState<BlogPost | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);

  // Form inputs state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("Patient Education");
  const [customCategory, setCustomCategory] = useState("");
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [author, setAuthor] = useState("Dr. Pitamber Behuria");
  const [publishDate, setPublishDate] = useState(new Date().toISOString().split("T")[0]);
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [readTime, setReadTime] = useState(5);
  const [relatedConditions, setRelatedConditions] = useState<string[]>([]);
  const [relatedBlogs, setRelatedBlogs] = useState<string[]>([]);

  // Editor states
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [autoSlug, setAutoSlug] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ slug: string; title: string } | null>(null);

  // Cloudinary credentials status
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  const isCloudinaryConfigured = 
    cloudName && 
    uploadPreset && 
    cloudName !== "dummy_cloud_name" && 
    uploadPreset !== "dummy_upload_preset";

  // Check authentication on mount
  useEffect(() => {
    const sessionToken = localStorage.getItem("snc_admin_auth");
    if (sessionToken === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  // Update dynamic read time when content changes
  useEffect(() => {
    const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
    const computedReadTime = Math.max(1, Math.ceil(wordCount / 200));
    setReadTime(computedReadTime);
  }, [content]);

  // Handle auto-slugification
  useEffect(() => {
    if (autoSlug && isNew) {
      const slugified = title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
      setSlug(slugified);
    }
  }, [title, autoSlug, isNew]);

  // Login handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const envPassword = import.meta.env.ADMIN_PASSWORD || "admin123";
    if (password === envPassword) {
      setIsAuthenticated(true);
      localStorage.setItem("snc_admin_auth", "true");
      toast.success("Successfully logged in!");
      setLoginError("");
    } else {
      setLoginError("Invalid password. Please try again.");
      toast.error("Login failed.");
    }
  };

  // Logout handler
  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem("snc_admin_auth");
    toast.info("Logged out successfully.");
  };

  // Open edit / create form
  const handleEdit = (blog: BlogPost) => {
    setSelectedBlog(blog);
    setTitle(blog.title);
    setSlug(blog.slug);
    
    const categoriesList = ["Patient Education", "Emergency Awareness", "Early Detection", "Brain Wellness"];
    if (categoriesList.includes(blog.category)) {
      setCategory(blog.category);
      setShowCustomCategory(false);
    } else {
      setCategory("Custom");
      setCustomCategory(blog.category);
      setShowCustomCategory(true);
    }

    setAuthor(blog.author);
    setPublishDate(blog.publishDate);
    setExcerpt(blog.excerpt);
    setContent(blog.content);
    setReadTime(blog.readTime);
    setRelatedConditions(blog.relatedConditions ?? []);
    setRelatedBlogs(blog.relatedBlogs ?? []);
    
    setIsEditing(true);
    setIsNew(false);
    setAutoSlug(false);
    setActiveTab("edit");
  };

  const handleCreateNew = () => {
    setSelectedBlog(null);
    setTitle("");
    setSlug("");
    setCategory("Patient Education");
    setCustomCategory("");
    setShowCustomCategory(false);
    setAuthor("Dr. Pitamber Behuria");
    setPublishDate(new Date().toISOString().split("T")[0]);
    setExcerpt("");
    setContent("");
    setReadTime(1);
    setRelatedConditions([]);
    setRelatedBlogs([]);
    
    setIsEditing(true);
    setIsNew(true);
    setAutoSlug(true);
    setActiveTab("edit");
  };

  // Delete handler
  const handleDelete = (blogSlug: string, blogTitle: string) => {
    setDeleteTarget({ slug: blogSlug, title: blogTitle });
  };

  // Insert markdown tag helper
  const insertAtCursor = (before: string, after: string = "") => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = before + (selected || "text") + after;

    setContent(
      text.substring(0, start) + replacement + text.substring(end)
    );

    // Refocus & reset cursor position after state updates
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + (selected || "text").length
      );
    }, 50);
  };

  // File Upload handler (Cloudinary API or Local Node Storage fallback)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    toast.info(`Uploading image: ${file.name}...`);

    try {
      // Upload via server function (handles Cloudinary securely or local fallback)
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
          const dataUrl = reader.result as string;
          // Get base64 payload only
          const base64String = dataUrl.split(",")[1];
          resolve(base64String);
        };
        reader.onerror = (error) => reject(error);
      });

      const uploadRes = await uploadImageLocalFn({ data: { fileName: file.name, base64 } });
      const imageUrl = uploadRes.url;

      if (imageUrl.startsWith("http")) {
        toast.success("Uploaded successfully to Cloudinary!");
      } else {
        toast.success("Image saved locally in public/uploads!");
      }

      // Insert image markdown tag at cursor
      insertAtCursor(`![${file.name.split(".")[0]}](${imageUrl})`);
    } catch (error) {
      console.error(error);
      toast.error("Failed to upload image.");
    } finally {
      setIsUploading(false);
      // Reset input element
      e.target.value = "";
    }
  };

  // Save Blog handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim() || !excerpt.trim() || !content.trim()) {
      toast.error("Please fill in all required fields (Title, Slug, Excerpt, Content).");
      return;
    }

    const finalCategory = category === "Custom" ? customCategory.trim() : category;
    if (!finalCategory) {
      toast.error("Please specify a category.");
      return;
    }

    setIsSaving(true);
    toast.loading("Saving blog post...");

    const blogPost: BlogPost = {
      slug: slug.trim(),
      title: title.trim(),
      category: finalCategory,
      excerpt: excerpt.trim(),
      readTime,
      publishDate,
      author: author.trim(),
      content: content.trim(),
      relatedConditions,
      relatedBlogs
    };

    try {
      const response = await saveBlogFn({ data: blogPost });
      if (response.success) {
        setBlogs(response.blogs);
        setIsEditing(false);
        toast.dismiss();
        toast.success(`Successfully saved blog post "${title}"!`);
        router.invalidate();
      }
    } catch (err) {
      toast.dismiss();
      toast.error("Failed to save blog post. Make sure the slug is unique.");
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  // Live preview HTML renderer
  const renderPreviewHTML = () => {
    if (!content.trim()) {
      return '<p class="text-muted-foreground italic">Start writing in the Edit tab to see a live preview here.</p>';
    }

    return content
      .split("\n\n")
      .map((block, index) => {
        const trimmedBlock = block.trim();
        if (!trimmedBlock) return "";

        // H2 Heading
        if (trimmedBlock.startsWith("## ")) {
          return `<h2 class="font-display text-2xl md:text-3xl mt-8 mb-4 text-foreground font-semibold">${trimmedBlock.slice(3)}</h2>`;
        }

        // H3 Heading
        if (trimmedBlock.startsWith("### ")) {
          return `<h3 class="font-display text-xl md:text-2xl mt-6 mb-3 text-foreground font-semibold">${trimmedBlock.slice(4)}</h3>`;
        }

        // Bullet List
        if (trimmedBlock.startsWith("- ")) {
          const items = trimmedBlock
            .split("\n")
            .filter((l) => l.trim().startsWith("- "))
            .map((l) => `<li class="mb-1">${l.trim().slice(2)}</li>`)
            .join("");
          return `<ul class="list-disc pl-5 space-y-1 text-muted-foreground mb-4">${items}</ul>`;
        }

        // Callout Box
        if (trimmedBlock.startsWith("> ")) {
          const text = trimmedBlock
            .split("\n")
            .map((line) => line.replace(/^>\s?/, ""))
            .join("<br />");
          const cleanText = text.replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, "<strong>$1:</strong>");
          return `<div class="my-6 p-5 rounded-2xl bg-primary/5 border-l-4 border-primary text-foreground/90 leading-relaxed italic">${cleanText}</div>`;
        }

        // Replace image markdown anywhere in the block: ![alt](url)
        let processedBlock = trimmedBlock.replace(/!\[(.*?)\]\((.*?)\)/g, (match, alt, src) => {
          return `<div class="my-6 overflow-hidden rounded-2xl border border-border bg-muted/20">
            <img src="${src}" alt="${alt}" class="w-full h-auto object-cover max-h-[300px] mx-auto" />
            ${alt ? `<p class="text-xs text-center text-muted-foreground mt-2 px-4 py-1.5 border-t border-border bg-muted/10">${alt}</p>` : ""}
          </div>`;
        });

        const formattedText = processedBlock
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" class="text-primary hover:underline" target="_blank" rel="noopener noreferrer">$1</a>');

        const isIntroText = index === 0 && 
          !trimmedBlock.startsWith("##") && 
          !trimmedBlock.startsWith("-") && 
          !trimmedBlock.startsWith(">") && 
          !trimmedBlock.startsWith("![");

        if (isIntroText) {
          return `<p class="text-foreground text-lg font-medium leading-relaxed mb-4">${formattedText}</p>`;
        }

        return `<p class="text-muted-foreground leading-relaxed mb-4">${formattedText}</p>`;
      })
      .join("");
  };

  const filteredBlogs = blogs.filter(
    (b) =>
      b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.excerpt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // If not authenticated, render Login Screen
  if (!isAuthenticated) {
    return (
      <div className="relative min-h-screen bg-background text-foreground flex flex-col justify-between">
        <SmoothScroll />
        <Nav />
        <Toaster position="top-right" richColors />

        <div className="flex-1 flex items-center justify-center pt-36 pb-20 px-4 sm:px-6">
          <div className="absolute top-0 right-1/4 w-[400px] h-[400px] rounded-full bg-primary/6 blur-3xl -z-10" />
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-md glass rounded-3xl p-8 border border-border/80 shadow-elegant"
          >
            <div className="text-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-gradient-primary grid place-items-center mx-auto mb-4 shadow-glow">
                <Lock className="w-6 h-6 text-white" />
              </div>
              <h1 className="font-display text-3xl leading-tight font-bold">Admin Portal</h1>
              <p className="text-sm text-muted-foreground mt-2">
                Enter your administrative password to access the blog panel.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-muted/30 border border-border/60 rounded-2xl px-5 py-3.5 text-sm outline-none focus:border-primary transition"
                  required
                />
              </div>

              {loginError && (
                <p className="text-xs text-destructive text-center font-medium bg-destructive/10 py-2.5 rounded-xl border border-destructive/20">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                className="w-full bg-gradient-primary text-white font-semibold py-3.5 rounded-2xl hover:opacity-95 transition shadow-glow text-sm uppercase tracking-wider font-semibold cursor-pointer"
              >
                Authenticate
              </button>
            </form>
          </motion.div>
        </div>

        <Footer />
      </div>
    );
  }

  // Edit / Create Blog View
  if (isEditing) {
    return (
      <div className="relative min-h-screen bg-background text-foreground">
        <SmoothScroll />
        <Nav />
        <Toaster position="top-right" richColors />

        <div className="container mx-auto max-w-6xl px-4 sm:px-6 pt-32 pb-20">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 pb-6 mb-8 flex-wrap gap-4">
            <button
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
            <h1 className="font-display text-2xl md:text-3xl font-bold">
              {isNew ? "Create New Blog Post" : "Edit Blog Post"}
            </h1>
            <div className="flex gap-3">
              <button
                onClick={() => setIsEditing(false)}
                className="px-5 py-2.5 rounded-full border border-border/80 text-xs font-semibold uppercase tracking-wider hover:bg-muted transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-6 py-2.5 rounded-full bg-gradient-primary text-white text-xs font-semibold uppercase tracking-wider hover:opacity-95 transition shadow-glow inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Blog
              </button>
            </div>
          </div>

          <form onSubmit={handleSave} className="grid lg:grid-cols-3 gap-8">
            {/* Left/Middle Column - Content Editor */}
            <div className="lg:col-span-2 space-y-6">
              <div className="glass rounded-3xl p-6 md:p-8 space-y-5 border border-border/60">
                <h2 className="font-display text-lg font-semibold border-b border-border/40 pb-3 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" /> Blog Content
                </h2>

                {/* Form fields */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Blog Title <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Understanding Migraine Triggers"
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2 flex items-center justify-between">
                      Blog Slug <span className="text-destructive">*</span>
                      {isNew && (
                        <button
                          type="button"
                          onClick={() => setAutoSlug(!autoSlug)}
                          className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
                            autoSlug ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {autoSlug ? "Auto-Sync" : "Manual"}
                        </button>
                      )}
                    </label>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                        setAutoSlug(false);
                      }}
                      placeholder="e.g. understanding-migraine-triggers"
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                      required
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setShowCustomCategory(e.target.value === "Custom");
                      }}
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                    >
                      <option value="Patient Education">Patient Education</option>
                      <option value="Emergency Awareness">Emergency Awareness</option>
                      <option value="Early Detection">Early Detection</option>
                      <option value="Brain Wellness">Brain Wellness</option>
                      <option value="Custom">Custom / Add New...</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Author
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="e.g. Dr. Pitamber Behuria"
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                    />
                  </div>
                </div>

                {showCustomCategory && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="mt-1"
                  >
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Custom Category Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="e.g. Pediatric Neurology"
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                      required
                    />
                  </motion.div>
                )}

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Publish Date
                    </label>
                    <input
                      type="date"
                      value={publishDate}
                      onChange={(e) => setPublishDate(e.target.value)}
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Read Time (Minutes)
                    </label>
                    <input
                      type="number"
                      value={readTime}
                      onChange={(e) => setReadTime(Number(e.target.value))}
                      min="1"
                      className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition"
                    />
                  </div>
                  <div className="relative">
                    <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                      Image Upload (Cloudinary/Local)
                    </label>
                    <label className="w-full flex items-center justify-center gap-2 bg-primary/10 border border-primary/20 hover:bg-primary/20 transition rounded-xl px-4 py-3 text-sm font-semibold text-primary cursor-pointer">
                      {isUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ImageIcon className="w-4 h-4" />
                      )}
                      {isUploading ? "Uploading..." : "Upload File"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={isUploading}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
                    Excerpt / Short Summary <span className="text-destructive">*</span> (Shown in cards)
                  </label>
                  <textarea
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Provide a compelling 2-sentence summary of the article..."
                    rows={2}
                    className="w-full bg-muted/20 border border-border/60 rounded-xl px-4 py-3 text-sm outline-none focus:border-primary transition resize-y"
                    required
                  />
                </div>

                {/* Markdown editor & Preview tabs */}
                <div className="mt-6 border border-border/60 rounded-2xl overflow-hidden bg-background">
                  {/* Editor tab headers */}
                  <div className="flex bg-muted/30 border-b border-border/40 justify-between items-center px-4 py-2 flex-wrap gap-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("edit")}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                          activeTab === "edit"
                            ? "bg-white text-primary border border-border/50 shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Edit Content
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("preview")}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                          activeTab === "preview"
                            ? "bg-white text-primary border border-border/50 shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Live Preview
                      </button>
                    </div>

                    {/* Toolbar (Only show in edit tab) */}
                    {activeTab === "edit" && (
                      <div className="flex items-center gap-1 border-l border-border/40 pl-2">
                        <button
                          type="button"
                          title="Insert Heading 2"
                          onClick={() => insertAtCursor("## ", "\n")}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <Heading2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Insert Heading 3"
                          onClick={() => insertAtCursor("### ", "\n")}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <Heading3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Insert Bullet List"
                          onClick={() => insertAtCursor("- ", "\n")}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <List className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Insert Callout Box"
                          onClick={() => insertAtCursor("> [!NOTE]\n> ", "\n")}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <Quote className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Insert Link"
                          onClick={() => insertAtCursor("[Link Text](", ")")}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <Link2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Tab contents */}
                  <div className="p-4">
                    {activeTab === "edit" ? (
                      <div className="relative">
                        <textarea
                          ref={textareaRef}
                          value={content}
                          onChange={(e) => setContent(e.target.value)}
                          placeholder="Write your article in markdown. Use ## for Headings, - for bullets, > for callouts, etc. Click 'Live Preview' to see how it looks."
                          rows={14}
                          className="w-full bg-transparent border-0 outline-none text-sm font-sans leading-relaxed resize-y focus:ring-0 p-1"
                          required
                        />
                      </div>
                    ) : (
                      <div 
                        className="prose prose-sm max-w-none min-h-[300px] overflow-y-auto px-1 leading-relaxed text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: renderPreviewHTML() }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Relations / Config */}
            <div className="space-y-6">
              {/* Media status helper */}
              <div className="glass rounded-3xl p-6 border border-border/60">
                <h3 className="font-display text-sm font-semibold mb-3">Upload Configuration</h3>
                <div className="flex items-center gap-2.5">
                  <div className={`w-3 h-3 rounded-full ${isCloudinaryConfigured ? "bg-emerald-500 animate-pulse" : "bg-blue-500"}`} />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {isCloudinaryConfigured ? "Cloudinary Active" : "Local Mode Fallback"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                  {isCloudinaryConfigured 
                    ? "Images will be uploaded directly to your Cloudinary cloud." 
                    : "No Cloudinary credentials found in .env. Images are automatically saved locally in public/uploads and loaded instantly!"}
                </p>
              </div>

              {/* Related Conditions selection */}
              <div className="glass rounded-3xl p-6 border border-border/60 space-y-4">
                <h2 className="font-display text-lg font-semibold border-b border-border/40 pb-3 flex items-center gap-2">
                  <Check className="w-5 h-5 text-primary" /> Related Conditions
                </h2>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-2">
                  {treatmentsData.map((t) => {
                    const isSelected = relatedConditions.includes(t.slug);
                    return (
                      <button
                        key={t.slug}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setRelatedConditions(relatedConditions.filter((slug) => slug !== t.slug));
                          } else {
                            setRelatedConditions([...relatedConditions, t.slug]);
                          }
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-medium text-left transition ${
                          isSelected
                            ? "bg-primary/8 border-primary text-primary"
                            : "bg-muted/10 border-border/60 text-muted-foreground hover:bg-muted/20"
                        }`}
                      >
                        {t.title}
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-muted-foreground italic mt-2 leading-relaxed">
                  Select neurological conditions related to this post. They will show up as premium cards below the article.
                </p>
              </div>

              {/* Related Articles selection */}
              <div className="glass rounded-3xl p-6 border border-border/60 space-y-4">
                <h2 className="font-display text-lg font-semibold border-b border-border/40 pb-3 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" /> Related Articles
                </h2>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-2">
                  {blogs
                    .filter((item) => item.slug !== slug) // Avoid relating to itself
                    .map((item) => {
                      const isSelected = relatedBlogs.includes(item.slug);
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setRelatedBlogs(relatedBlogs.filter((slug) => slug !== item.slug));
                            } else {
                              setRelatedBlogs([...relatedBlogs, item.slug]);
                            }
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-medium text-left transition ${
                            isSelected
                              ? "bg-primary/8 border-primary text-primary"
                              : "bg-muted/10 border-border/60 text-muted-foreground hover:bg-muted/20"
                          }`}
                        >
                          <span className="truncate pr-2">{item.title}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  {blogs.filter((item) => item.slug !== slug).length === 0 && (
                    <p className="text-xs text-muted-foreground italic py-4 text-center">No other blogs available yet.</p>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground italic mt-2 leading-relaxed">
                  Manually link other blog posts. If empty, the website automatically selects matching category articles!
                </p>
              </div>
            </div>
          </form>
        </div>

        <Footer />
      </div>
    );
  }

  // Dashboard / Blog list View
  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col justify-between">
      <SmoothScroll />
      <Nav />
      <Toaster position="top-right" richColors />

      {/* Main dashboard content */}
      <div className="flex-1 container mx-auto max-w-6xl px-4 sm:px-6 pt-36 pb-20">
        <div className="absolute top-0 right-1/4 w-[400px] h-[400px] rounded-full bg-primary/6 blur-3xl -z-10" />

        {/* Dashboard Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-6 mb-8 gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-primary/95 mb-1.5">— Administrative control</p>
            <h1 className="font-display text-4xl font-bold">Blog Dashboard</h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCreateNew}
              className="inline-flex items-center gap-2 bg-gradient-primary text-white text-xs font-semibold uppercase tracking-wider px-5 py-3 rounded-full hover:opacity-95 transition shadow-glow cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create New Post
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 border border-border/80 text-xs font-semibold uppercase tracking-wider px-5 py-3 rounded-full hover:bg-muted transition cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-3.5 h-3.5" /> Log Out
            </button>
          </div>
        </div>

        {/* Search bar & statistics */}
        <div className="glass rounded-3xl p-6 mb-8 border border-border/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search blogs by title or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-muted/40 border border-border/60 rounded-full pl-10 pr-4 py-2.5 text-xs outline-none focus:border-primary transition"
            />
          </div>

          <div className="text-xs text-muted-foreground flex gap-4">
            <div>Total posts: <span className="font-semibold text-foreground">{blogs.length}</span></div>
            <div>Showing: <span className="font-semibold text-foreground">{filteredBlogs.length}</span></div>
          </div>
        </div>

        {/* Blog Table / Grid */}
        {filteredBlogs.length === 0 ? (
          <div className="glass rounded-3xl border border-border/60 py-20 text-center text-muted-foreground">
            <Search className="w-10 h-10 mx-auto mb-4 text-muted-foreground/60" />
            <h3 className="font-display text-xl font-semibold">No articles found</h3>
            <p className="text-sm mt-1">Try resetting your search query or create a new blog post.</p>
          </div>
        ) : (
          <div className="glass rounded-3xl border border-border/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/30 border-b border-border/40 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
                    <th className="py-4 px-6">Blog Title</th>
                    <th className="py-4 px-6">Category</th>
                    <th className="py-4 px-6">Date</th>
                    <th className="py-4 px-6">Author</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 text-sm">
                  {filteredBlogs.map((b) => (
                    <tr key={b.slug} className="hover:bg-muted/10 transition">
                      <td className="py-4 px-6 font-semibold max-w-xs sm:max-w-sm truncate text-foreground">
                        <span className="block truncate" title={b.title}>{b.title}</span>
                        <span className="text-[10px] text-muted-foreground font-normal font-mono block mt-0.5 truncate">
                          slug: {b.slug}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-[10px] uppercase tracking-wider text-primary/80 font-semibold bg-primary/8 px-2.5 py-0.5 rounded-full inline-block">
                          {b.category}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-muted-foreground font-medium text-xs">
                        {new Date(b.publishDate).toLocaleDateString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric"
                        })}
                      </td>
                      <td className="py-4 px-6 text-muted-foreground text-xs font-medium">
                        {b.author}
                      </td>
                      <td className="py-4 px-6 text-right space-x-1.5 shrink-0 whitespace-nowrap">
                        <a
                          href={`/blogs/${b.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border/80 hover:bg-muted transition text-muted-foreground hover:text-foreground"
                          title="View Live Article"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => handleEdit(b)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border/80 hover:bg-muted transition text-muted-foreground hover:text-primary cursor-pointer"
                          title="Edit Article"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(b.slug, b.title)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border/80 hover:bg-muted transition text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Delete Article"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Custom Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="absolute inset-0 bg-background/85 backdrop-blur-sm"
            />
            
            {/* Modal Content */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md bg-white border border-border/80 shadow-2xl rounded-3xl p-6 overflow-hidden z-10"
            >
              <h3 className="font-display text-xl font-bold text-foreground mb-2">Delete Blog Post</h3>
              <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                Are you sure you want to delete the blog <strong className="text-foreground">"{deleteTarget.title}"</strong>? This action is permanent and cannot be undone.
              </p>
              
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:bg-muted transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = deleteTarget;
                    setDeleteTarget(null);
                    try {
                      const response = await deleteBlogFn({ data: target.slug });
                      if (response.success) {
                        setBlogs(response.blogs);
                        toast.success("Blog deleted successfully!");
                        router.invalidate();
                      }
                    } catch (err) {
                      toast.error("Failed to delete blog.");
                      console.error(err);
                    }
                  }}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-semibold uppercase tracking-wider transition shadow-sm shadow-red-600/10 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}
