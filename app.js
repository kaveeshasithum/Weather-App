// ==========================================================
// STATE & CONSTANTS
// ==========================================================
const STORAGE_KEY = "world_weather_recent_cities_v1";
const DEFAULT_CITY = "Colombo";

let currentUnit = "C"; // "C" or "F"
let lastWeatherPayload = null; // Stores latest API response + location metadata

// ==========================================================
// WEATHER CODE MAPPING
// ==========================================================
function getWeatherInfo(code) {
    if (code === 0) {
        return {
            condition: "Clear Sky",
            description: "Clear skies with bright sunshine and good visibility.",
            icon: "fa-sun",
            background: "sunny.jpg"
        };
    }

    if (code === 1 || code === 2) {
        return {
            condition: "Partly Cloudy",
            description: "Scattered clouds with intervals of sun.",
            icon: "fa-cloud-sun",
            background: "cloudy.jpg"
        };
    }

    if (code === 3) {
        return {
            condition: "Cloudy",
            description: "Overcast skies with dense cloud cover.",
            icon: "fa-cloud",
            background: "cloudy.jpg"
        };
    }

    if ([45, 48].includes(code)) {
        return {
            condition: "Fog",
            description: "Reduced visibility due to mist or fog.",
            icon: "fa-smog",
            background: "cloudy.jpg"
        };
    }

    if ([51, 53, 55, 56, 57].includes(code)) {
        return {
            condition: "Drizzle",
            description: "Light, intermittent drizzle in the area.",
            icon: "fa-cloud-rain",
            background: "rain.jpg"
        };
    }

    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
        return {
            condition: "Rain",
            description: "Steady or showery rain expected.",
            icon: "fa-cloud-showers-heavy",
            background: "rain.jpg"
        };
    }

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return {
            condition: "Snow",
            description: "Snowfall and wintry conditions.",
            icon: "fa-snowflake",
            background: "cloudy.jpg"
        };
    }

    if ([95, 96, 99].includes(code)) {
        return {
            condition: "Thunderstorm",
            description: "Thunderstorms with heavy rain and gusty winds.",
            icon: "fa-cloud-bolt",
            background: "rain.jpg"
        };
    }

    return {
        condition: "Unknown",
        description: "Weather condition details are currently unavailable.",
        icon: "fa-cloud",
        background: "cloudy.jpg"
    };
}

// ==========================================================
// UNIT & FORMATTING HELPERS
// ==========================================================
function formatTemp(tempC) {
    if (typeof tempC !== "number" || Number.isNaN(tempC)) return "--";
    if (currentUnit === "F") {
        return `${Math.round((tempC * 9) / 5 + 32)}°F`;
    }
    return `${Math.round(tempC)}°C`; }  function setLoadingState(isLoading) { const searchButton = document.getElementById("searchButton"); const locationButton = document.getElementById("locationButton"); const statusLabel = document.getElementById("statusLabel");  searchButton.disabled = isLoading; locationButton.disabled = isLoading;  searchButton.innerHTML = isLoading ? '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>' : '<i class="fa-solid fa-magnifying-glass"></i>';  if (isLoading) { statusLabel.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-info me-1"></i>Updating...'; } else { statusLabel.innerHTML = '<i class="fa-solid fa-circle-dot text-info me-1"></i>Live Weather'; } }  // ========================================================== // RECENT SEARCHES (LOCAL STORAGE) // ========================================================== function getRecentCities() { try { const raw = localStorage.getItem(STORAGE_KEY); const parsed = raw ? JSON.parse(raw) : []; return Array.isArray(parsed) ? parsed : []; } catch { return []; } }  function saveRecentCity(cityName) { const cleaned = cityName.trim(); if (!cleaned) return;  const existing = getRecentCities().filter( (item) => item.toLowerCase() !== cleaned.toLowerCase() ); const updated = [cleaned, ...existing].slice(0, 5);  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)); } catch { // Ignore storage quota errors }  renderRecentCities(); }  function renderRecentCities() { const container = document.getElementById("recentSearchesContainer"); const chipsEl = document.getElementById("recentChips"); const cities = getRecentCities();  if (cities.length === 0) { container.style.display = "none"; return; }  container.style.display = "flex"; chipsEl.innerHTML = "";  cities.forEach((city) => { const btn = document.createElement("button"); btn.type = "button"; btn.className = "recent-chip"; btn.textContent = city; btn.addEventListener("click", () => { document.getElementById("cityInput").value = city; searchCity(city); }); chipsEl.appendChild(btn); }); }  // ========================================================== // GEOCODING & WEATHER API CALLS // ========================================================== async function searchCity(city) { setLoadingState(true);  try { const geoURL = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const geoResponse = await fetch(geoURL);
        if (!geoResponse.ok) {
            throw new Error("Unable to search for the city right now.");
        }

        const geoData = await geoResponse.json();
        if (!geoData.results || geoData.results.length === 0) {
            throw new Error(`No matching city found for "${city}".`);
        }

        const location = geoData.results[0];
        const formattedName = location.admin1
            ? `${location.name},${location.admin1}`
            : location.name;

        await getWeatherByCoords(
            location.latitude,
            location.longitude,
            formattedName,
            location.country || "",
            true
        );
    } catch (error) {
        console.error(error);
        document.getElementById("condition").textContent = "Search Failed";
        document.getElementById("weatherDescription").textContent = error.message;
    } finally {
        setLoadingState(false);
    }
}

async function getWeatherByCoords(latitude, longitude, city, country, saveHistory = false) {
    setLoadingState(true);

    try {
        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m` +
            `&hourly=temperature_2m,weather_code,precipitation_probability` +
            `&timezone=auto&wind_speed_unit=kmh&forecast_days=2`;

        const response = await fetch(weatherURL);
        if (!response.ok) {
            throw new Error("Unable to retrieve weather forecast data.");
        }

        const data = await response.json();
        lastWeatherPayload = { data, city, country, latitude, longitude };

        renderWeather();

        if (saveHistory) {
            saveRecentCity(city.split(",")[0]);
        }
    } catch (error) {
        console.error(error);
        document.getElementById("condition").textContent = "Unable to Load";
        document.getElementById("weatherDescription").textContent =
            "Weather information could not be loaded. Please check your connection and try again.";
    } finally {
        setLoadingState(false);
    }
}

// ==========================================================
// RENDERING
// ==========================================================
function renderWeather() {
    if (!lastWeatherPayload) return;

    const { data, city, country, latitude, longitude } = lastWeatherPayload;
    const current = data.current;
    const weather = getWeatherInfo(current.weather_code);

    document.getElementById("cityName").textContent = country ? `${city},${country}` : city;
    document.getElementById("temperature").textContent = formatTemp(current.temperature_2m);
    document.getElementById("condition").textContent = weather.condition;
    document.getElementById("feelsLike").textContent = formatTemp(current.apparent_temperature);
    document.getElementById("humidity").textContent = `${current.relative_humidity_2m}\%`; document.getElementById("windSpeed").textContent = `${current.wind_speed_10m} km/h`;
    document.getElementById("pressure").textContent = `${Math.round(current.pressure_msl)} hPa`; document.getElementById("precipitation").textContent = `${current.precipitation ?? 0} mm`;
    document.getElementById("weatherDescription").textContent = weather.description;
    document.getElementById("mainIcon").className = `fa-solid ${weather.icon} weather-icon`; document.getElementById("coordsLabel").textContent = `${Number(latitude).toFixed(2)}°, ${Number(longitude).toFixed(2)}°`;  // Local time display using location timezone when available const now = new Date(); const timeOptions = { hour: "2-digit", minute: "2-digit", weekday: "short", ...(data.timezone ? { timeZone: data.timezone } : {}) }; document.getElementById("localTime").textContent = now.toLocaleString(undefined, timeOptions);  // Update left panel background image const background = document.getElementById("weatherBackground"); background.style.backgroundImage = `linear-gradient(180deg, rgba(5, 20, 38, 0.52), rgba(4, 16, 32, 0.82)), url("${weather.background}")`;

    renderHourlyForecast(data.hourly, current.time);
}

function renderHourlyForecast(hourly, currentTimeStr) {
    const hourlyList = document.getElementById("hourlyList");
    if (!hourly || !Array.isArray(hourly.time)) {
        hourlyList.innerHTML = '<div class="text-muted small">Hourly data unavailable.</div>';
        return;
    }

    // Start from the current hour index (or 0 if not matched)
    const startIdx = Math.max(
        0,
        hourly.time.findIndex((t) => t >= currentTimeStr)
    );

    const sliceEnd = Math.min(hourly.time.length, startIdx + 6);
    const items = [];

    for (let i = startIdx; i < sliceEnd; i++) {
        const timePart = hourly.time[i].split("T")[1]?.slice(0, 5) || "--:--";
        const tempStr = formatTemp(hourly.temperature_2m[i]);
        const info = getWeatherInfo(hourly.weather_code[i]);
        const pop = hourly.precipitation_probability?.[i] ?? 0;

        items.push(`
            <div class="hourly-item">
                <div class="hourly-time