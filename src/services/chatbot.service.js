import { logger } from "../utils/index.js";

/**
 * Merapikan string reply dari chatbot agar formatnya bersih saat dikirim via WhatsApp
 * @param {string} rawText - Teks mentah dari response API
 * @returns {string} Teks yang sudah dirapikan
 */
export const formatChatbotReply = (rawText) => {
  if (!rawText || typeof rawText !== "string") return "";

  let cleaned = rawText;

  // 1. Unescape literal \n dan \t jika data ter-escape ganda (double-escaped)
  cleaned = cleaned.replace(/\\n/g, "\n").replace(/\\t/g, "\t");

  // 2. Normalisasi line endings (Windows \r\n / Mac \r -> \n)
  cleaned = cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // 3. Hapus zero-width spaces atau hidden characters jika ada
  cleaned = cleaned.replace(/[\u200B-\u200D\uFEFF]/g, "");

  // 4. Trim spasi di akhir setiap baris
  cleaned = cleaned
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");

  // 5. Batasi maksimal 2 baris kosong berurutan (mencegah spasial berlebih)
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

  // 6. Trim spasi di awal dan akhir teks
  return cleaned.trim();
};

/**
 * Melakukan POST request ke API Chatbot Backend (http://localhost:9642/chatbot/messages)
 * dan mengembalikan reply yang sudah diformat rapi untuk user.
 * 
 * @param {string} userMessage - Pesan pertanyaan dari user
 * @param {object} [metadata=null] - Metadata tambahan (misal: whatsapp_id, pushName, dsb.)
 * @returns {Promise<{ status: boolean, reply: string, rawData?: object, error?: string }>}
 */
export const sendChatMessageToApi = async (userMessage, metadata = null) => {
  const API_URL = process.env.CHATBOT_API_URL || "http://localhost:9642/chatbot/messages";

  try {
    const payload = {
      message: userMessage,
    };

    if (metadata) {
      payload.metadata = metadata;
    }

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
    }

    const resJson = await response.json();

    // Ekstrak data reply dari struktur response
    const rawReply = resJson?.data?.reply;
    
    if (resJson?.status && rawReply) {
      const cleanReply = formatChatbotReply(rawReply);
      return {
        status: true,
        reply: cleanReply,
        rawData: resJson.data,
      };
    } else {
      // Fallback jika status false atau reply kosong
      const fallbackReply = rawReply || resJson?.message || "Maaf, pesan tidak dapat diproses saat ini.";
      return {
        status: false,
        reply: formatChatbotReply(fallbackReply),
        rawData: resJson?.data || null,
      };
    }
  } catch (error) {
    logger.error(`Failed to send message to Chatbot API: ${error.message}`);
    return {
      status: false,
      reply: "Maaf, terjadi kendala saat menghubungkan ke server chatbot. Silakan coba beberapa saat lagi.",
      error: error.message,
    };
  }
};
