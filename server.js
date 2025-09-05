import express from "express";
import cors from "cors";
import { scrapeJobs } from "./scraper.js";

const app = express();
const PORT = process.env.PORT || 3333;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    message: "Upwork Scraper API is running",
  });
});

// Main scraping endpoint
app.post("/api/scrape", async (req, res) => {
  try {
    const { url: targetUrl, limit = 10 } = req.body;

    if (!targetUrl) {
      return res.status(400).json({
        error: "Missing required field: url",
        example: {
          url: "https://www.upwork.com/nx/search/jobs/?payment_verified=1&q=AI%20sales%20system&sort=recency",
          limit: 5,
        },
      });
    }

    // Validate that it's an Upwork URL
    if (!targetUrl.includes("upwork.com")) {
      return res.status(400).json({
        error: "Invalid URL: Must be an Upwork jobs URL",
        example: {
          url: "https://www.upwork.com/nx/search/jobs/?payment_verified=1&q=AI%20sales%20system&sort=recency",
          limit: 5,
        },
      });
    }

    const parsedLimit = parseInt(limit);
    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      return res.status(400).json({
        error: "Invalid limit field. Must be a number between 1 and 50",
      });
    }

    console.log(
      `🚀 API Request: Scraping URL "${targetUrl}" with limit ${parsedLimit}`
    );

    // Use the scrapeJobs function from scraper.js
    const jobs = await scrapeJobs(targetUrl);

    // Limit the results if needed
    const limitedJobs = jobs.slice(0, parsedLimit);

    res.json({
      success: true,
      url: targetUrl,
      limit: parsedLimit,
      count: limitedJobs.length,
      total_found: jobs.length,
      timestamp: new Date().toISOString(),
      jobs: limitedJobs,
    });
  } catch (error) {
    console.error("API Error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    error: "Endpoint not found",
    availableEndpoints: ["GET /health", "POST /api/scrape"],
  });
});

// Error handler
app.use((error, req, res, next) => {
  console.error("Unhandled error:", error);
  res.status(500).json({
    success: false,
    error: "Internal server error",
    timestamp: new Date().toISOString(),
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Upwork Scraper API running on http://localhost:${PORT}`);
  console.log(`📖 Available endpoints:`);
  console.log(`   GET  /health`);
  console.log(`   POST /api/scrape`);
  console.log(`🔍 Example POST request:`);
  console.log(`   curl -X POST http://localhost:${PORT}/api/scrape \\`);
  console.log(`     -H "Content-Type: application/json" \\`);
  console.log(
    `     -d '{"url": "https://www.upwork.com/nx/search/jobs/?q=AI", "limit": 5}'`
  );
});

export default app;
