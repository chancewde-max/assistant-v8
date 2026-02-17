import { useState, useCallback } from "react";
import { sendMessage, uploadPDF } from "../services/api";

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const send = useCallback(async (text, file) => {
    setIsLoading(true);
    setError(null);

    try {
      let userContent = text;
      let displayContent = text;
      let fileInfo = null;

      if (file) {
        const uploadResult = await uploadPDF(file);
        if (uploadResult.warning) { setError(uploadResult.warning); setIsLoading(false); return; }
        fileInfo = { name: file.name, size: file.size };
        displayContent = text || `Uploaded: ${uploadResult.filename}`;
        userContent = `[PDF: "${uploadResult.filename}" (${uploadResult.pages} pages)]\n\n---\n${uploadResult.text}\n---\n\n${text || "What can you tell me about this document?"}`;
      }

      const userMessage = { role: "user", content: userContent, displayContent, timestamp: Date.now(), file: fileInfo };
      const updated = [...messages, userMessage];
      setMessages(updated);

      const result = await sendMessage(updated);
      setMessages((prev) => [...prev, {
        role: "assistant", content: result.text, displayContent: result.text,
        toolsUsed: result.toolsUsed, usage: result.usage, timestamp: Date.now(),
      }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [messages]);

  const clearChat = useCallback(() => { setMessages([]); setError(null); }, []);

  return { messages, isLoading, error, send, clearChat };
}
