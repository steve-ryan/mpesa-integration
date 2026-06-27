const axios = require("axios");

const generateToken = async (req, res, next) => {
  const consumerKey = process.env.CONSUMER_KEY;
  const consumerSecret = process.env.CONSUMER_SECRET;
  

  // Encode credentials as Base64
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

  try {
    const response = await axios.get(
      "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      }
    );

    // Attach the token to the request object for the next handler
    req.access_token = response.data.access_token;
    next();
  } catch (error) {
    console.error("Token generation failed:", error.message);
    res.status(500).json({ error: "Failed to generate access token" });
  }
};

module.exports = generateToken;