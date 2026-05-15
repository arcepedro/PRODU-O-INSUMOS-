import express from "express";
import path from "path";
import cors from "cors";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());

  // Proxy for fetching stock/dosage data from Google Sheets
  app.get("/api/data", async (req, res) => {
    console.log("Servindo requisição /api/data...");
    try {
      // Use standard fetch (Node 18+)
      const scriptUrl = "https://script.google.com/macros/s/AKfycbytWArH9xtxuLg9RJl6mZKvYS_72XK_49hYERps8JBwhURrc3GZvp7ccqk8UxIusH1rog/exec";
      console.log(`Buscando dados de: ${scriptUrl}`);
      
      const response = await fetch(scriptUrl, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      console.log(`Resposta da API Google: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        throw new Error(`Erro na API Google: ${response.statusText} (${response.status})`);
      }
      
      const data = await response.json();
      console.log("Dados recebidos com sucesso da planilha.");
      res.json(data);
    } catch (error) {
      console.error("Erro detalhado ao buscar dados da planilha:", error);
      res.status(500).json({ 
        error: "Erro ao buscar dados", 
        message: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  // Test route to verify API is working
  app.get("/api/test", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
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
