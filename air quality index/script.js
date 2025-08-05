const API_KEY = "a39fb5f384b4f2eba06c0fc493814f47"; // Replace with your real API key

async function getAQI() {
  const city = document.getElementById("cityInput").value.trim();
  const resultDiv = document.getElementById("result");

  if (!city) {
    resultDiv.innerHTML = `<span style="color:red;">Please enter a city name.</span>`;
    return;
  }

  resultDiv.innerHTML = "Loading...";

  try {
    // 1. Get city coordinates
    const geoResponse = await fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${API_KEY}`
    );
    const geoData = await geoResponse.json();
    if (!geoData.length) throw new Error("City not found.");

    const { lat, lon } = geoData[0];

    // 2. Get AQI data
    const aqiResponse = await fetch(
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`
    );
    const aqiData = await aqiResponse.json();
    const aqiLevel = aqiData.list[0].main.aqi;
    const pollutants = aqiData.list[0].components;

    // 3. Estimate AQI from PM2.5
    const pm25 = pollutants.pm2_5;
    const estimatedAQI = calculatePM25AQI(pm25);
    const mappedAQI = mapEstimatedAQI(estimatedAQI);

    // 4. Display results
    resultDiv.innerHTML = `
      <div class="aqi-value">
        AQI for ${city}: <strong>${estimatedAQI}</strong> (estimated from PM2.5)<br>
        ${mappedAQI.color} ${mappedAQI.label}
      </div><br>
      ${getHealthImpact(aqiLevel)}
    `;

    renderPollutantChart(pollutants);
  } catch (err) {
    resultDiv.innerHTML = `<span style="color:red;">Error: ${err.message}</span>`;
  }
}

// Estimate AQI from PM2.5 concentration
function calculatePM25AQI(pm25) {
  const breakpoints = [
    { cLow: 0.0, cHigh: 12.0, iLow: 0, iHigh: 50 },
    { cLow: 12.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
    { cLow: 55.5, cHigh: 150.4, iLow: 151, iHigh: 200 },
    { cLow: 150.5, cHigh: 250.4, iLow: 201, iHigh: 300 },
    { cLow: 250.5, cHigh: 350.4, iLow: 301, iHigh: 400 },
    { cLow: 350.5, cHigh: 500.4, iLow: 401, iHigh: 500 },
  ];

  for (const bp of breakpoints) {
    if (pm25 >= bp.cLow && pm25 <= bp.cHigh) {
      return Math.round(
        ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (pm25 - bp.cLow) +
          bp.iLow
      );
    }
  }
  return -1; // Out of range
}

// Map OWM AQI scale (1–5) to general category
function mapEstimatedAQI(aqi) {
  if (aqi <= 50) return { label: "Good (0–50)", color: "🟢" };
  else if (aqi <= 100) return { label: "Fair (51–100)", color: "🟡" };
  else if (aqi <= 150) return { label: "Moderate (101–150)", color: "🟠" };
  else if (aqi <= 200) return { label: "Poor (151–200)", color: "🔴" };
  else if (aqi <= 300) return { label: "Very Poor (201–300)", color: "🟣" };
  else return { label: "Hazardous (301+)", color: "⚫" };
}

// Show pollutant pie chart using Chart.js
function renderPollutantChart(pollutants) {
  const ctx = document.getElementById("pollutantChart").getContext("2d");

  if (window.pollutantChart && window.pollutantChart.destroy) {
    window.pollutantChart.destroy();
  }

  const labels = Object.keys(pollutants);
  const values = Object.values(pollutants);

  window.pollutantChart = new Chart(ctx, {
    type: "pie",
    data: {
      labels: labels,
      datasets: [
        {
          label: "µg/m³",
          data: values,
          backgroundColor: [
            "#FF6384",
            "#36A2EB",
            "#FFCE56",
            "#66BB6A",
            "#BA68C8",
            "#FFA726",
            "#8D6E63",
            "#78909C",
          ],
          hoverOffset: 6,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: function (tooltipItem) {
              return `${tooltipItem.label}: ${tooltipItem.raw.toFixed(
                2
              )} µg/m³`;
            },
          },
        },
      },
    },
  });
}

// Show health impact based on AQI level (1–5)
function getHealthImpact(aqiLevel) {
  switch (aqiLevel) {
    case 1:
      return `
        <strong>Good (AQI 1)</strong><br>
        Air quality is considered satisfactory, and air pollution poses little or no risk.
        It's a great time for outdoor activities. No precautions are needed for anyone.
        Children, the elderly, and sensitive groups can go outside freely.
      `;
    case 2:
      return `
        <strong>Fair (AQI 2)</strong><br>
        Air quality is acceptable, but there may be a moderate health concern for people
        who are unusually sensitive to air pollution. Most people can go outside normally.
        Sensitive individuals should consider limiting prolonged outdoor exertion.
      `;
    case 3:
      return `
         <strong>Moderate (AQI 3)</strong><br>
        Members of sensitive groups (e.g., people with asthma, children, and elderly)
        may experience health effects. The general public is unlikely to be affected.
        It's recommended to reduce outdoor activity if symptoms like coughing occur.
      `;
    case 4:
      return `
         <strong>Poor (AQI 4)</strong><br>
        Everyone may begin to experience health effects; members of sensitive groups may
        experience more serious effects. Avoid strenuous outdoor activities.
        People with heart or lung conditions should stay indoors and keep medications nearby.
      `;
    case 5:
      return `
         <strong>Very Poor (AQI 5)</strong><br>
        Health warnings of emergency conditions. The entire population is more likely
        to be affected. Avoid going outdoors unless absolutely necessary.
        Close windows, use air purifiers if available, and wear a mask if you must go out.
      `;
    default:
      return "⚠️ Unknown AQI level. Data may be missing or invalid.";
  }
}
