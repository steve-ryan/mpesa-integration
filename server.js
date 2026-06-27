require("dotenv").config();
const express = require("express");
const generateToken = require("./middleware/auth");
const { initiateSTKPush } = require("./utils/mpesa");

const app = express();
app.use(express.json());

/**
 * POST /stkpush
 * Initiates an M-Pesa STK Push to a customer's phone.
 *
 * Request body:
 * {
 *   "phone": "0712345678",
 *   "amount": 100,
 *   "orderId": "ORDER-001"
 * }
 */
app.post("/stkpush", generateToken, async (req, res) => {
  const { phone, amount, orderId } = req.body;

  // Basic validation
  if (!phone || !amount || !orderId) {
    return res.status(400).json({
      error: "phone, amount, and orderId are required",
    });
  }

  if (amount < 1) {
    return res.status(400).json({
      error: "Amount must be at least KES 1",
    });
  }

  try {
    const result = await initiateSTKPush(
      phone,
      amount,
      orderId,
      `Payment for order ${orderId}`,
      req.access_token
    );

    // MerchantRequestID and CheckoutRequestID identify this specific STK push
    // Save these to your database so you can match the callback to this request
    console.log("STK Push initiated:", result);

    res.status(200).json({
      message: "STK Push sent. Customer should receive a prompt shortly.",
      merchantRequestId: result.MerchantRequestID,
      checkoutRequestId: result.CheckoutRequestID,
    });
  } catch (error) {
    console.error("STK Push failed:", error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to initiate payment",
      details: error.response?.data,
    });
  }
});

/**
 * POST /callback
 * Safaricom calls this endpoint with the transaction result.
 * This is where you confirm payment and update your database.
 */
app.post("/callback", (req, res) => {
  const callbackData = req.body;

  // Always respond with 200 immediately — Safaricom expects a quick acknowledgement
  res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });

  // Now process the callback data
  const { Body } = callbackData;

  if (!Body?.stkCallback) {
    console.error("Unexpected callback structure:", callbackData);
    return;
  }

  const { ResultCode, ResultDesc, MerchantRequestID, CheckoutRequestID, CallbackMetadata } =
    Body.stkCallback;

  if (ResultCode === 0) {
    // Payment was successful
    // Extract transaction details from CallbackMetadata
    const metadata = {};
    CallbackMetadata.Item.forEach((item) => {
      metadata[item.Name] = item.Value;
    });

    console.log("Payment successful:", {
      merchantRequestId: MerchantRequestID,
      checkoutRequestId: CheckoutRequestID,
      amount: metadata.Amount,
      mpesaReceiptNumber: metadata.MpesaReceiptNumber,  // The M-Pesa transaction ID
      transactionDate: metadata.TransactionDate,
      phoneNumber: metadata.PhoneNumber,
    });

    // TODO: Update your database here
    // Match using CheckoutRequestID to find the pending order
    // Mark the order as paid
    // Send confirmation to the customer

  } else {
    // Payment failed or was cancelled
    console.log("Payment failed:", {
      merchantRequestId: MerchantRequestID,
      checkoutRequestId: CheckoutRequestID,
      resultCode: ResultCode,
      resultDesc: ResultDesc,  // Human-readable reason
    });

    // TODO: Update your database — mark the order as failed or pending
    // Common ResultCodes:
    // 1032 - Request cancelled by user
    // 1037 - DS timeout (user did not respond)
    // 2001 - Wrong PIN
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});