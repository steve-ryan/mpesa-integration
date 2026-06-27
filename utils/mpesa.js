const axios = require("axios");

/**
 * Generate the timestamp in the format required by Daraja: yyyyMMddHHmmss
 */
const getTimestamp = () => {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");

  return `${year}${month}${day}${hours}${minutes}${seconds}`;
};

/**
 * Generate the Base64 password required by STK Push
 * Formula: Base64(BusinessShortCode + Passkey + Timestamp)
 */
const generatePassword = (timestamp) => {
  const shortcode = process.env.BUSINESS_SHORTCODE;
  const passkey = process.env.PASSKEY;

  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
};

/**
 * Format a phone number to the 2547XXXXXXXX format Daraja requires.
 * Accepts: 07XXXXXXXX, 7XXXXXXXX, +2547XXXXXXXX, 2547XXXXXXXX
 */
const formatPhoneNumber = (phone) => {
  // Remove any spaces or dashes
  const cleaned = phone.toString().replace(/[\s-]/g, "");

  if (cleaned.startsWith("254")) return cleaned;
  if (cleaned.startsWith("0")) return `254${cleaned.slice(1)}`;
  if (cleaned.startsWith("+254")) return cleaned.slice(1);
  if (cleaned.startsWith("7") || cleaned.startsWith("1")) return `254${cleaned}`;

  throw new Error(`Invalid phone number format: ${phone}`);
};

/**
 * Initiate an STK Push request
 * @param {string} phone - Customer phone number (any common Kenyan format)
 * @param {number} amount - Amount in KES (must be a whole number)
 * @param {string} accountReference - Your order ID or reference
 * @param {string} description - Short description of the transaction
 * @param {string} accessToken - OAuth token from the auth middleware
 */
const initiateSTKPush = async (phone, amount, accountReference, description, accessToken) => {
  const timestamp = getTimestamp();
  const password = generatePassword(timestamp);
  const formattedPhone = formatPhoneNumber(phone);
  const shortcode = process.env.BUSINESS_SHORTCODE;
  const callbackUrl = process.env.CALLBACK_URL;

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: Math.round(amount), // Must be a whole number — no decimals
    PartyA: formattedPhone,     // Customer's phone number
    PartyB: shortcode,          // Your business shortcode
    PhoneNumber: formattedPhone,
    CallBackURL: callbackUrl,
    AccountReference: accountReference,
    TransactionDesc: description,
  };

  const response = await axios.post(
    "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
    payload,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data;
};

module.exports = { initiateSTKPush, formatPhoneNumber };