import { createServerFn } from "@tanstack/react-start";

export interface BlogPost {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  readTime: number;
  publishDate: string;
  author: string;
  content: string;
  relatedConditions?: string[];
  relatedBlogs?: string[];
}

export const getBlogsFn = createServerFn({ method: "GET" })
  .handler(async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { blogsData: defaultBlogs } = await import("./blogs-data");

    const dataDir = path.resolve(process.cwd(), "data");
    const filePath = path.join(dataDir, "blogs.json");

    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify(defaultBlogs, null, 2), "utf-8");
        return defaultBlogs as BlogPost[];
      }

      const fileContent = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(fileContent) as BlogPost[];
    } catch (error) {
      console.error("Error loading blogs from file, returning default:", error);
      return defaultBlogs as BlogPost[];
    }
  });

export const saveBlogFn = createServerFn({ method: "POST" })
  .validator((blog: BlogPost) => blog)
  .handler(async ({ data: newBlog }) => {
    const fs = await import("node:fs");
    const path = await import("node:path");

    const dataDir = path.resolve(process.cwd(), "data");
    const filePath = path.join(dataDir, "blogs.json");

    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      // Load existing blogs
      let blogs: BlogPost[] = [];
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, "utf-8");
        blogs = JSON.parse(fileContent) as BlogPost[];
      } else {
        const { blogsData: defaultBlogs } = await import("./blogs-data");
        blogs = [...defaultBlogs] as BlogPost[];
      }

      // Check if editing or adding
      const existingIdx = blogs.findIndex((b) => b.slug === newBlog.slug);
      if (existingIdx > -1) {
        // Edit existing blog
        blogs[existingIdx] = newBlog;
      } else {
        // Add new blog to the beginning
        blogs.unshift(newBlog);
      }

      fs.writeFileSync(filePath, JSON.stringify(blogs, null, 2), "utf-8");
      return { success: true, blogs };
    } catch (error) {
      console.error("Error saving blog:", error);
      throw new Error("Failed to save blog");
    }
  });

export const deleteBlogFn = createServerFn({ method: "POST" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const fs = await import("node:fs");
    const path = await import("node:path");

    const dataDir = path.resolve(process.cwd(), "data");
    const filePath = path.join(dataDir, "blogs.json");

    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      let blogs: BlogPost[] = [];
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, "utf-8");
        blogs = JSON.parse(fileContent) as BlogPost[];
      } else {
        const { blogsData: defaultBlogs } = await import("./blogs-data");
        blogs = [...defaultBlogs] as BlogPost[];
      }

      const updated = blogs.filter((b) => b.slug !== slug);
      fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), "utf-8");
      return { success: true, blogs: updated };
    } catch (error) {
      console.error("Error deleting blog:", error);
      throw new Error("Failed to delete blog");
    }
  });

export const uploadImageLocalFn = createServerFn({ method: "POST" })
  .validator((data: { fileName: string; base64: string }) => data)
  .handler(async ({ data: { fileName, base64 } }) => {
    const fs = await import("node:fs");
    const path = await import("node:path");

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && apiKey && apiSecret) {
      try {
        const crypto = await import("node:crypto");
        const timestamp = Math.round(new Date().getTime() / 1000);
        
        // Parameter to sign is just timestamp
        const stringToSign = `timestamp=${timestamp}${apiSecret}`;
        const signature = crypto.createHash("sha1").update(stringToSign).digest("hex");

        const ext = path.extname(fileName).toLowerCase() || ".jpg";
        let mime = "image/jpeg";
        if (ext === ".png") mime = "image/png";
        else if (ext === ".gif") mime = "image/gif";
        else if (ext === ".webp") mime = "image/webp";
        else if (ext === ".svg") mime = "image/svg+xml";

        const fileDataUrl = `data:${mime};base64,${base64}`;

        const formData = new URLSearchParams();
        formData.append("file", fileDataUrl);
        formData.append("api_key", apiKey);
        formData.append("timestamp", timestamp.toString());
        formData.append("signature", signature);

        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          {
            method: "POST",
            body: formData,
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
          }
        );

        if (!response.ok) {
          const errText = await response.text();
          console.error("Cloudinary upload failed:", errText);
          throw new Error("Cloudinary upload failed: " + errText);
        }

        const resData = await response.json();
        return { url: resData.secure_url };
      } catch (err) {
        console.error("Failed to upload to Cloudinary, falling back to local:", err);
      }
    }

    // Local fallback
    try {
      // Decode base64
      const buffer = Buffer.from(base64, "base64");

      // Save to public/uploads
      const publicDir = path.resolve(process.cwd(), "public");
      const uploadsDir = path.join(publicDir, "uploads");

      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Generate a unique name to avoid overwrites
      const ext = path.extname(fileName) || ".jpg";
      const baseName = path.basename(fileName, ext).replace(/[^a-zA-Z0-9]/g, "-");
      const uniqueName = `${baseName}-${Date.now()}${ext}`;
      const filePath = path.join(uploadsDir, uniqueName);

      fs.writeFileSync(filePath, buffer);

      return { url: `/uploads/${uniqueName}` };
    } catch (error) {
      console.error("Error saving uploaded image:", error);
      throw new Error("Failed to save image locally");
    }
  });
