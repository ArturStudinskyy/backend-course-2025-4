const http = require("http");
const fs = require("fs").promises;
const { Command } = require("commander");
const { XMLBuilder } = require("fast-xml-parser");

const program = new Command();
program
  .requiredOption("-i, --input <path>", "path to input JSON file")
  .requiredOption("-h, --host <host>", "server host")
  .requiredOption("-p, --port <port>", "server port");
program.parse(process.argv);

const { input, host, port } = program.opts();

// Перевірка наявності файлу
fs.access(input)
  .catch(() => {
    console.error("Cannot find input file");
    process.exit(1);
  })
  .then(() => {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, `http://${host}:${port}`);
        const humidity = url.searchParams.get("humidity") === "true";
        const minRain = parseFloat(url.searchParams.get("min_rainfall")) || 0;

        const jsonData = JSON.parse(await fs.readFile(input, "utf8"));

        // Фільтрація даних
        const filtered = jsonData.filter(r => r.Rainfall > minRain);

        // Формування результату
        const result = {
          weather_data: {
            record: filtered.map(r => {
              const record = {
                rainfall: r.Rainfall,
                pressure3pm: r.Pressure3pm
            };
            if (humidity) record.humidity = r.Humidity3pm;
            return record;
          })
         }
        };

        // Перетворення в XML
        const xml = new XMLBuilder().build(result);

        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(xml);
      } catch {
        res.writeHead(500);
        res.end("Server error");
      }
    });

    server.listen(port, host, () =>
      console.log(`Server running at http://${host}:${port}/`)
    );
  });
