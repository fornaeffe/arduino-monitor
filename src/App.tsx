import { useEffect, useRef, useState } from "react";
import { Chart, LineController, LineElement, PointElement, LinearScale, Title, CategoryScale } from "chart.js";

// Registriamo i componenti base di Chart.js
Chart.register(LineController, LineElement, PointElement, LinearScale, Title, CategoryScale);

function App() {
  const [port, setPort] = useState<SerialPort | null>(null);
  const [lastValue, setLastValue] = useState<string>("N/A");
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstance = useRef<Chart | null>(null);

  // Inizializziamo il grafico
  useEffect(() => {
    if (chartRef.current) {
      // Se esiste già un grafico su questo canvas → distruggilo
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }

      chartInstance.current = new Chart(chartRef.current, {
        type: "line",
        data: {
          labels: [],
          datasets: [
            {
              label: "Valore",
              data: [],
              borderColor: "blue",
              tension: 0.2,
            },
          ],
        },
        options: {
          animation: false,
          responsive: true,
          scales: {
            x: {
              type: "category",
              title: { display: true, text: "Tempo" },
            },
            y: {
              title: { display: true, text: "Valore" },
            },
          },
        },
      });
    }
    // opzionale: cleanup quando il componente viene smontato
    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
        chartInstance.current = null;
      }
    };
  }, []);

  async function connect() {
    try {
      const selectedPort = await navigator.serial.requestPort();
      await selectedPort.open({ baudRate: 9600 });
      setPort(selectedPort);

      const decoder = new TextDecoderStream();
      const reader = decoder.readable.getReader();

      let startTime = Date.now();

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          console.log("Connessione seriale terminata");
          break;
        }
        if (value) {
          const cleaned = value.trim();
          setLastValue(cleaned);

          // Se il valore è un numero → aggiorniamo grafico
          const num = parseFloat(cleaned);
          if (!isNaN(num) && chartInstance.current) {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            const labels = chartInstance.current.data.labels as string[];
            const data = chartInstance.current.data.datasets[0].data as number[];

            labels.push(elapsed);
            data.push(num);

            // Manteniamo massimo, ad esempio, 50 punti (scorrimento)
            if (labels.length > 50) {
              labels.shift();
              data.shift();
            }

            chartInstance.current.update("none");
          }
        }
      }
    } catch (err) {
      console.error("Errore:", err);
    }
  }

  return (
    <div style={{ padding: "1rem" }}>
      <h1>Arduino Web Serial Monitor</h1>
      <button onClick={connect} disabled={!!port}>Connetti</button>
      <p>Ultimo valore: <strong>{lastValue}</strong></p>
      <canvas ref={chartRef} style={{ maxWidth: "600px", maxHeight: "400px" }} />
    </div>
  );
}

export default App;
