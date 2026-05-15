import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Proxy for fetching stock/dosage data from Google Sheets
  app.get("/api/data", async (req, res) => {
    try {
      const response = await fetch("https://script.google.com/macros/s/AKfycbytWArH9xtxuLg9RJl6mZKvYS_72XK_49hYERps8JBwhURrc3GZvp7ccqk8UxIusH1rog/exec");
      if (!response.ok) {
        throw new Error(`Erro na API Google: ${response.statusText}`);
      }
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Erro ao buscar dados da planilha:", error);
      res.status(500).json({ error: "Erro ao buscar dados", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
