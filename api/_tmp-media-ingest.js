import { storage } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const INGEST_TOKEN = "5f8cdf80ad23f532788add7049abf2b68cac4a2b39d5e19682058ac44f953e0d";
const MAX_BYTES = 8 * 1024 * 1024;

export default async function (req, res) {
  const authorization = req.headers?.authorization || "";
  if (authorization !== "Bearer " + INGEST_TOKEN) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const file = (req.files || []).find(item => item.field === "file");
  if (!file?.buffer || !file.contentType) {
    return res.status(400).json({ error: "A media file is required." });
  }
  if (file.buffer.length > MAX_BYTES) {
    return res.status(413).json({ error: "Media file exceeds the 8 MB limit." });
  }

  const bytes = file.buffer;
  let key = "";
  let contentType = "";

  if (file.contentType === "video/mp4" &&
      bytes.length > 12 &&
      bytes.toString("ascii", 4, 8) === "ftyp") {
    key = "public-assets/hero/earth-network-loop-v1.mp4";
    contentType = "video/mp4";
  } else if (file.contentType === "image/webp" &&
      bytes.length > 16 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP") {
    key = "public-assets/hero/earth-network-poster-v1.webp";
    contentType = "image/webp";
  } else {
    return res.status(415).json({ error: "Unsupported or invalid media format." });
  }

  try {
    await storage.put(key, bytes, contentType, {
      metadata: { purpose: "tripascle-homepage-hero", version: "v1" }
    });
    const url = await storage.urlPermanent(key);
    return res.status(201).json({ ok: true, key, url, bytes: bytes.length, contentType });
  } catch (error) {
    return res.status(500).json({ error: "Media storage failed." });
  }
}