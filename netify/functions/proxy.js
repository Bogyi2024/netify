/**
 * Netlify Function (replaces Cloudflare Worker)
 *
 * This is a GENERIC proxy server for the Google Gemini API, converted
 * to run on Netlify's serverless functions platform (which uses AWS Lambda).
 *
 * How to Deploy:
 * 1. Create a "netlify" folder in the root of your project.
 * 2. Inside that, create a "functions" folder.
 * 3. Create this file and save it as "netlify/functions/proxy.js".
 * 4. Deploy your site to Netlify (e.g., 'netlify deploy --prod' or via Git).
 * 5. Your new endpoint will be:
 * https://your-site-name.netlify.app/.netlify/functions/proxy
 * 6. Paste this URL into your application's "Master Worker URL" input.
 */

// Define your single allowed origin for CORS.
// The original script had "https://bssgsrtchecker.web.app" in one helper
// and "*" in others. Using a single, specific origin is more secure.
const ALLOWED_ORIGIN = "*";

/**
 * Main handler for the Netlify Function.
 * @param {object} event The Netlify event object
 * @param {object} context The Netlify context object
 * @returns {object} The Lambda-compatible response object
 */
exports.handler = async (event, context) => {
  // 1. Handle CORS Preflight (OPTIONS) requests
  if (event.httpMethod === "OPTIONS") {
    return handleOptions();
  }

  // 2. Handle POST requests (the actual prompt)
  if (event.httpMethod === "POST") {
    try {
      return await handlePost(event);
    } catch (e) {
      // Catch any unexpected errors
      return makeErrorResponse(`Function Error: ${e.message}`, 500);
    }
  }

  // 3. Handle other methods (GET, etc.)
  return makeErrorResponse(`Method ${event.httpMethod} Not Allowed`, 405);
};

/**
 * Handles the main POST request with the user's prompt.
 * @param {object} event
 */
async function handlePost(event) {
  let body;
  try {
    // Get the JSON payload from the event.body
    body = JSON.parse(event.body);
  } catch (e) {
    return makeErrorResponse(
      "Invalid JSON in request body. The function could not parse the data from the frontend.",
      400
    );
  }

  // 1. Extract the data from the frontend payload
  // (This logic is identical to your worker)
  const userApiKey = body.apiKey;
  const model = body.model;
  const geminiPayload = body.geminiPayload;

  // 2. Validate the incoming data
  // (This logic is identical to your worker)
  if (userApiKey === undefined || userApiKey === null) {
    return makeErrorResponse("Function Error: Missing 'apiKey' in request body.", 400);
  }
  if (!model) {
    return makeErrorResponse("Function Error: Missing 'model' in request body.", 400);
  }
  if (!geminiPayload) {
    return makeErrorResponse("Function Error: Missing 'geminiPayload' in request body.", 400);
  }

  // 3. Construct the real Gemini API URL
  // (This logic is identical to your worker)
  const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${userApiKey}`;

  // 4. Make the request to the Google Gemini API
  // (This logic is identical, 'fetch' is available in Netlify Functions)
  const apiResponse = await fetch(geminiApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(geminiPayload), // Pass the original payload
  });

  // 5. Check if the API call itself was successful
  if (!apiResponse.ok) {
    const errorBody = await apiResponse.text();
    // Forward the original error from Gemini
    return makeErrorResponse(
      `Gemini API Error: ${apiResponse.status} ${apiResponse.statusText}. Response: ${errorBody}`,
      apiResponse.status // Forward the original error code
    );
  }

  // 6. Get the raw response from Gemini
  const geminiData = await apiResponse.json();

  // 7. Send the successful Gemini response back to the frontend
  return makeJsonResponse(geminiData);
}

// --- NETLIFY-SPECIFIC HELPER FUNCTIONS ---
// These are modified to return Lambda-compatible objects
// instead of standard 'Response' objects.

/**
 * Handles CORS Preflight (OPTIONS) requests.
 * @returns {object}
 */
function handleOptions() {
  return {
    statusCode: 204, // 204 No Content
    headers: {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
    body: "", // Empty body
  };
}

/**
 * Helper function to create a JSON error response with CORS.
 * @param {string} message The error message
 * @param {number} status The HTTP status code
 * @returns {object}
 */
function makeErrorResponse(message, status) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    },
    body: JSON.stringify({ error: message }),
  };
}

/**
 * Helper function to create a JSON success response with CORS.
 * @param {object} data The data to stringify
 * @param {number} status The HTTP status code (default 200)
 * @returns {object}
 */
function makeJsonResponse(data, status = 200) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    },
    body: JSON.stringify(data),
  };
}