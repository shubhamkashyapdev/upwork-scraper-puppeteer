import { connect } from "puppeteer-real-browser";

// Helper function to add random delay
const delay = (min, max) => {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise((resolve) => setTimeout(resolve, delay));
};

// Function to check if Cloudflare has been bypassed
const waitForCloudflareComplete = async (page) => {
  console.log("🔄 Waiting for Cloudflare to complete...");
  let attempts = 0;
  const maxAttempts = 20;

  while (attempts < maxAttempts) {
    attempts++;
    const title = await page.title();
    const url = await page.url();
    console.log(`Attempt ${attempts}/${maxAttempts} - ${title}`);

    if (
      url.includes("upwork.com") &&
      !title.toLowerCase().includes("cloudflare") &&
      !title.toLowerCase().includes("checking")
    ) {
      console.log("✅ Cloudflare completely bypassed!");
      return true;
    }

    await delay(3000, 5000);
  }

  return false;
};

// Function to handle Cloudflare and page navigation
async function navigateAndBypassCloudflare(page, url) {
  await page.goto(url, { waitUntil: "networkidle0" });

  const cleared = await waitForCloudflareComplete(page);

  if (!cleared) {
    throw new Error("Failed to bypass Cloudflare after maximum attempts");
  }

  // Wait a bit more after Cloudflare is cleared to ensure page is fully loaded
  await delay(2000, 3000);
}

// Function to find job elements on the page
async function findJobElements(page) {
  console.log("🔍 Looking for job elements...");

  const selectors = [
    'article[data-test="job-tile"]',
    ".job-tile",
    ".air3-card.job-tile",
  ];

  for (const selector of selectors) {
    try {
      await page.waitForSelector(selector, { timeout: 10000 });
      const elements = await page.$$(selector);

      if (elements.length > 0) {
        console.log(`✅ Found ${elements.length} elements with: ${selector}`);
        return { elements, selector };
      }
    } catch (error) {
      console.log(`❌ Selector failed: ${selector}`);
    }
  }

  throw new Error("Could not find any job elements with available selectors");
}

// Main function to scrape job details
async function scrapeJobs(url) {
  const { browser, page } = await connect({
    headless: false,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ],
  });

  try {
    // ADD THIS BLOCK OF CODE
    page.on("console", (msg) => {
      if (msg.type() === "log") {
        console.log(`BROWSER LOG: ${msg.text()}`);
      }
    });

    // Minimize the browser window using CDP
    try {
      const session = await page.target().createCDPSession();
      const { windowId } = await session.send("Browser.getWindowForTarget");
      await session.send("Browser.setWindowBounds", {
        windowId,
        bounds: { windowState: "minimized" },
      });
      console.log("✅ Browser window minimized");
    } catch (error) {
      console.log("⚠️ Could not minimize browser window:", error.message);
    }

    // The browser is already configured with proper user agent and JavaScript settings

    // Navigate and wait for Cloudflare clearance
    await navigateAndBypassCloudflare(page, url);

    // Find all job elements
    const { elements: jobElements, selector } = await findJobElements(page);
    console.log(`Processing ${jobElements.length} jobs...`);

    console.log("📝 Starting job scraping...");
    const jobs = [];

    if (jobElements.length === 0) {
      console.log("❌ No job elements found to scrape.");
      return jobs;
    }

    const maxJobsToProcess = Math.min(jobElements.length, 20);

    for (let i = 0; i < maxJobsToProcess; i++) {
      try {
        const jobData = await jobElements[i].evaluate((element) => {
          const getText = (selector) => {
            const el = element.querySelector(selector);
            return el?.textContent?.trim() || null;
          };

          // Helper function to safely get href
          const getHref = (selector) => {
            const el = element.querySelector(selector);
            return el?.href || null;
          };

          // Get Job ID from article attribute
          const job_id = element.getAttribute("data-ev-job-uid") || null;
          console.log(`Job ID: ${job_id}`);

          // Title and URL - CORRECTED SELECTORS
          const title =
            getText('[data-test*="job-tile-title-link"]') || "No title";
          const url = getHref('[data-test*="job-tile-title-link"]') || "No URL";
          console.log(`Title: ${title}`);
          console.log(`URL: ${url}`);

          // Full Description - CORRECTED SELECTOR
          const description =
            getText('[data-test="UpCLineClamp JobDescription"] p') ||
            "No description";
          console.log(`Description: ${description.substring(0, 100)}...`);

          // Budget, Experience, and Posted Time - CORRECTED SELECTORS
          let budget = "Not specified";
          let experienceLevel = "Not specified";
          console.log(
            `Initial Budget: ${budget}, Experience: ${experienceLevel}`
          );

          const jobInfoItems = element.querySelectorAll(
            '[data-test="JobInfo"] li'
          );

          jobInfoItems.forEach((item) => {
            const text = item.textContent.trim();
            console.log(`Job Info Item: ${text}`);
            if (text.includes("Hourly:") || text.includes("Fixed-price")) {
              budget = text;
            }
            if (
              text.includes("Entry") ||
              text.includes("Intermediate") ||
              text.includes("Expert")
            ) {
              experienceLevel = text;
            }
          });
          console.log(
            `Final Budget: ${budget}, Experience: ${experienceLevel}`
          );

          // Posted Time - CORRECTED SELECTOR (note the typo in Upwork's code)
          const posted =
            getText('[data-test="job-pubilshed-date"]')
              ?.replace("Posted", "")
              ?.trim() || "Unknown";
          console.log(`Posted: ${posted}`);

          // Skills - CORRECTED SELECTOR
          const skills = Array.from(
            element.querySelectorAll('[data-test="token"] span')
          ).map((el) => el.textContent.trim());
          console.log(`Skills: ${skills.join(", ")}`);

          // Payment Verified - CORRECTED SELECTOR
          const paymentVerified = element.querySelector(
            '[data-test="payment-verified"]'
          )
            ? "Verified"
            : "Unverified";
          console.log(`Payment Verified: ${paymentVerified}`);

          // Rating - CORRECTED SELECTOR
          const rating = getText(".air3-rating-value-text") || "No rating";
          console.log(`Rating: ${rating}`);

          // Total Spent - CORRECTED SELECTOR
          const totalSpent =
            getText('[data-test="total-spent"] strong') || "No spent";
          console.log(`Total Spent: ${totalSpent}`);

          // Location - CORRECTED SELECTOR
          const location =
            getText('[data-test="location"] span:last-child') || "No location";
          console.log(`Location: ${location}`);

          const clientInfo = `${paymentVerified} | ${rating} | ${totalSpent} | ${location}`;
          console.log(`Client Info: ${clientInfo}`);

          // Return the complete object
          const jobResult = {
            job_id,
            title,
            url,
            description,
            budget,
            experienceLevel,
            posted,
            skills,
            paymentVerified,
            rating,
            totalSpent,
            location,
            clientInfo,
          };
          console.log("Extracted Job Data:", jobResult);
          return jobResult;
        });

        if (jobData.title && jobData.title !== "No title") {
          jobs.push(jobData);
          console.log(
            `✅ Scraped job ${
              i + 1
            }/${maxJobsToProcess}: ${jobData.title.substring(0, 50)}...`
          );
        }
      } catch (error) {
        console.error(`❌ Error scraping job ${i + 1}:`, error);
      }

      // Add random delay between scraping jobs
      await delay(1000, 2000);
    }

    console.log("Scraped Jobs:", jobs);
    return jobs;
  } catch (error) {
    console.error("Scraping error:", error);
    throw error;
  } finally {
    await browser.close();
  }
}

// Export the scraping function for use in other modules
export { scrapeJobs };

// Run the scraper only if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const targetUrl =
    "https://www.upwork.com/nx/search/jobs/?payment_verified=1&q=AI%20sales%20system&sort=recency";

  scrapeJobs(targetUrl)
    .then((jobs) => {
      console.log("Scraping completed successfully!");
      console.log(`Total jobs scraped: ${jobs.length}`);
      console.log(jobs);
    })
    .catch((error) => {
      console.error("Scraping failed:", error);
    });
}
