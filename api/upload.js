/**
 * Vercel Serverless Function: /api/upload
 *
 * Handles PDF file uploads, extracts text, and returns it.
 * The frontend injects the extracted text into the conversation
 * so Claude can answer questions about the document.
 */

import { IncomingForm } from "formidable";
import fs from "fs";
import pdf from "pdf-parse";

// Disable Vercel's default body parser so we can handle multipart form data
export const config = {
  api: {
    bodyParser: false,
  },
};

function parseForm(req) {
  return new Promise((resolve, reject) => {
    const form = new IncomingForm({
      maxFileSize: 20 * 1024 * 1024, // 20MB limit
      keepExtensions: true,
    });

    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")
    return res.status(405).json({ error: "Method not allowed" });

  // Optional password check
  const authPassword = process.env.AUTH_PASSWORD;
  if (authPassword) {
    const provided = req.headers.authorization?.replace("Bearer ", "");
    if (provided !== authPassword) {
      return res.status(401).json({ error: "Invalid password" });
    }
  }

  try {
    const { files } = await parseForm(req);

    // formidable v3 returns files as arrays
    const fileArray = files.file;
    const file = Array.isArray(fileArray) ? fileArray[0] : fileArray;

    if (!file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const fileName = file.originalFilename || "document.pdf";
    const mimeType = file.mimetype || "";

    if (!mimeType.includes("pdf")) {
      return res.status(400).json({
        error: "Only PDF files are supported. Please upload a .pdf file.",
      });
    }

    // Read and parse the PDF
    const fileBuffer = fs.readFileSync(file.filepath);
    const pdfData = await pdf(fileBuffer);

    // Clean up temp file
    try {
      fs.unlinkSync(file.filepath);
    } catch {}

    const textContent = pdfData.text.trim();

    if (!textContent) {
      return res.status(200).json({
        filename: fileName,
        pages: pdfData.numpages,
        text: "",
        warning:
          "No text could be extracted. This PDF may be scanned/image-based. OCR is not yet supported.",
      });
    }

    // Truncate very long PDFs to avoid hitting token limits
    const maxChars = 100000; // ~25k tokens
    const truncated = textContent.length > maxChars;
    const finalText = truncated
      ? textContent.slice(0, maxChars) + "\n\n[... document truncated due to length ...]"
      : textContent;

    return res.status(200).json({
      filename: fileName,
      pages: pdfData.numpages,
      characters: textContent.length,
      truncated,
      text: finalText,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: `Failed to process file: ${err.message}` });
  }
}
