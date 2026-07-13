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
    try {
      const { connectToDatabase } = await import("./mongodb");
      const { db } = await connectToDatabase();
      const collection = db.collection<BlogPost>("blogs");

      // Fetch from MongoDB
      const blogs = await collection.find({}).sort({ publishDate: -1 }).toArray();

      // If database is empty, seed it with default blogs
      if (blogs.length === 0) {
        const { blogsData: defaultBlogs } = await import("./blogs-data");
        const seededBlogs = defaultBlogs as BlogPost[];
        await collection.insertMany(JSON.parse(JSON.stringify(seededBlogs)));
        return seededBlogs;
      }

      // Map back to BlogPost type (excluding MongoDB specific ID properties)
      return blogs.map((b) => ({
        slug: b.slug,
        title: b.title,
        category: b.category,
        excerpt: b.excerpt,
        readTime: b.readTime,
        publishDate: b.publishDate,
        author: b.author,
        content: b.content,
        relatedConditions: b.relatedConditions || [],
        relatedBlogs: b.relatedBlogs || [],
      })) as BlogPost[];
    } catch (error) {
      console.error("Error loading blogs from MongoDB, returning default:", error);
      const { blogsData: defaultBlogs } = await import("./blogs-data");
      return defaultBlogs as BlogPost[];
    }
  });

export const saveBlogFn = createServerFn({ method: "POST" })
  .validator((blog: BlogPost) => blog)
  .handler(async ({ data: newBlog }) => {
    try {
      const { connectToDatabase } = await import("./mongodb");
      const { db } = await connectToDatabase();
      const collection = db.collection<BlogPost>("blogs");

      // Upsert based on slug
      const { _id, ...blogData } = newBlog as any;
      await collection.updateOne(
        { slug: newBlog.slug },
        { $set: blogData },
        { upsert: true }
      );

      // Get updated list to return
      const blogs = await collection.find({}).sort({ publishDate: -1 }).toArray();
      const cleanBlogs = blogs.map((b) => ({
        slug: b.slug,
        title: b.title,
        category: b.category,
        excerpt: b.excerpt,
        readTime: b.readTime,
        publishDate: b.publishDate,
        author: b.author,
        content: b.content,
        relatedConditions: b.relatedConditions || [],
        relatedBlogs: b.relatedBlogs || [],
      })) as BlogPost[];

      return { success: true, blogs: cleanBlogs };
    } catch (error) {
      console.error("Error saving blog to MongoDB:", error);
      throw new Error("Failed to save blog");
    }
  });

export const deleteBlogFn = createServerFn({ method: "POST" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    try {
      const { connectToDatabase } = await import("./mongodb");
      const { db } = await connectToDatabase();
      const collection = db.collection<BlogPost>("blogs");

      // Delete by slug
      await collection.deleteOne({ slug });

      // Get updated list to return
      const blogs = await collection.find({}).sort({ publishDate: -1 }).toArray();
      const cleanBlogs = blogs.map((b) => ({
        slug: b.slug,
        title: b.title,
        category: b.category,
        excerpt: b.excerpt,
        readTime: b.readTime,
        publishDate: b.publishDate,
        author: b.author,
        content: b.content,
        relatedConditions: b.relatedConditions || [],
        relatedBlogs: b.relatedBlogs || [],
      })) as BlogPost[];

      return { success: true, blogs: cleanBlogs };
    } catch (error) {
      console.error("Error deleting blog from MongoDB:", error);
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
