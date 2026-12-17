const STORAGE_KEY = "world_weather_recent_cities_v1";
const DEFAULT_CITY = "Colombo";

let currentUnit = "C";
let lastWeatherPayload = null;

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

function formatTemp(tempC) {
    if (typeof tempC !== "number" || Number.isNaN(tempC)) return "--";
    if (currentUnit === "F") {
        return `${Math.round((tempC * 9) / 5 + 32)}°F`;
    }
    return `${Math.round(tempC)}°C`;
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function setLoadingState(isLoading) {
    const searchButton = document.getElementById("searchButton");
    const locationButton = document.getElementById("locationButton");
    const statusLabel = document.getElementById("statusLabel");

    if (searchButton) {
        searchButton.disabled = isLoading;
        searchButton.innerHTML = isLoading
            ? '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>'
            : '<i class="fa-solid fa-magnifying-glass"></i>';
    }
    if (locationButton) locationButton.disabled = isLoading;
    if (statusLabel) {
        statusLabel.innerHTML = isLoading
            ? '<i class="fa-solid fa-spinner fa-spin text-info me-1"></i>Updating...'
            : '<i class="fa-solid fa-circle-dot text-info me-1"></i>Live Weather';
    }
}

function getRecentCities() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveRecentCity(cityName) {
    const cleaned = cityName.trim();
    if (!cleaned) return;
    const existing = getRecentCities().filter(
        (item) => item.toLowerCase() !== cleaned.toLowerCase()
    );
    const updated = [cleaned, ...existing].slice(0, 5);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    renderRecentCities();
}

function renderRecentCities() {
    const container = document.getElementById("recentSearchesContainer");
    const chipsEl = document.getElementById("recentChips");
    if (!container || !chipsEl) return;

    const cities = getRecentCities();
    if (cities.length === 0) {
        container.style.display = "none";
        return;
    }

    container.style.display = "flex";
    chipsEl.innerHTML = "";

    cities.forEach((city) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "recent-chip";
        btn.textContent = city;
        btn.addEventListener("click", () => {
            const input = document.getElementById("cityInput");
            if (input) input.value = city;
            searchCity(city);
        });
        chipsEl.appendChild(btn);
    });
}

async function searchCity(city) {
    setLoadingState(true);
    try {
        const geoURL = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
        const geoResponse = await fetch(geoURL);
        if (!geoResponse.ok) throw new Error("Unable to search for the city right now.");

        const geoData = await geoResponse.json();
        if (!geoData.results || geoData.results.length === 0) {
            throw new Error(`No matching city found for "${city}".`);
        }

        const location = geoData.results[0];
        const formattedName = location.admin1
            ? `${location.name}, ${location.admin1}`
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
        setText("condition", "Search Failed");
        setText("weatherDescription", error.message);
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
        if (!response.ok) throw new Error("Unable to retrieve weather forecast data.");

        const data = await response.json();
        lastWeatherPayload = { data, city, country, latitude, longitude };
        renderWeather();

        if (saveHistory) saveRecentCity(city.split(",")[0]);
    } catch (error) {
        console.error(error);
        setText("condition", "Unable to Load");
        setText("weatherDescription", "Weather data could not be loaded. Please try again.");
    } finally {
        setLoadingState(false);
    }
}

function renderWeather() {
    if (!lastWeatherPayload) return;
    const { data, city, country, latitude, longitude } = lastWeatherPayload;
    const current = data.current;
    const weather = getWeatherInfo(current.weather_code);

    setText("cityName", country ? `${city}, ${country}` : city);
    setText("temperature", formatTemp(current.temperature_2m));
    setText("condition", weather.condition);
    setText("feelsLike", formatTemp(current.apparent_temperature));
    setText("humidity", `${current.relative_humidity_2m}%`);
    setText("windSpeed", `${current.wind_speed_10m} km/h`);
    setText("pressure", `${Math.round(current.pressure_msl)} hPa`);
    setText("precipitation", `${current.precipitation ?? 0} mm`);
    setText("weatherDescription", weather.description);
    setText("coordsLabel", `${Number(latitude).toFixed(2)}°, ${Number(longitude).toFixed(2)}°`);

    const mainIcon = document.getElementById("mainIcon");
    if (mainIcon) mainIcon.className = `fa-solid ${weather.icon} weather-icon`;

    const now = new Date();
    const timeOptions = {
        hour: "2-digit",
        minute: "2-digit",
        weekday: "short",
        ...(data.timezone ? { timeZone: data.timezone } : {})
    };
    setText("localTime", now.toLocaleString(undefined, timeOptions));

    const background = document.getElementById("weatherBackground");
    if (background) {
        background.style.backgroundImage =
            `linear-gradient(180deg, rgba(5, 20, 38, 0.52), rgba(4, 16, 32, 0.82)), url("${weather.background}")`;
    }

    renderHourlyForecast(data.hourly, current.time);
}

function renderHourlyForecast(hourly, currentTimeStr) {
    const hourlyList = document.getElementById("hourlyList");
    if (!hourlyList) return;

    if (!hourly || !Array.isArray(hourly.time)) {
        hourlyList.innerHTML = '<div class="text-muted small">Hourly data unavailable.</div>';
        return;
    }

    const startIdx = Math.max(0, hourly.time.findIndex((t) => t >= currentTimeStr));
    const sliceEnd = Math.min(hourly.time.length, startIdx + 6);
    const items = [];

    for (let i = startIdx; i < sliceEnd; i++) {
        const timePart = hourly.time[i].split("T")[1]?.slice(0, 5) || "--:--";
        const tempStr = formatTemp(hourly.temperature_2m[i]);
        const info = getWeatherInfo(hourly.weather_code[i]);
        const pop = hourly.precipitation_probability?.[i] ?? 0;

        items.push(`
            <div class="hourly-item">
                <div class="hourly-time">${timePart}</div>
                <i class="fa-solid ${info.icon} hourly-icon"></i>
                <div class="hourly-temp">${tempStr}</div>
                <div class="hourly-pop"><i class="fa-solid fa-droplet me-1"></i>${pop}%</div>
            </div>
        `);
    }

    hourlyList.innerHTML = items.join("");
}

document.addEventListener("DOMContentLoaded", () => {
    const searchForm = document.getElementById("searchForm");
    if (searchForm) {
        searchForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const cityInput = document.getElementById("cityInput");
            const city = cityInput ? cityInput.value.trim() : "";
            if (!city) {
                setText("weatherDescription", "Please enter a city name to search.");
                return;
            }
            searchCity(city);
        });
    }

    document.querySelectorAll(".unit-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const selectedUnit = btn.dataset.unit;
            if (!selectedUnit || selectedUnit === currentUnit) return;
            currentUnit = selectedUnit;
            document.querySelectorAll(".unit-btn").forEach((b) => {
                b.classList.toggle("active", b.dataset.unit === currentUnit);
            });
            renderWeather();
        });
    });

    const locationButton = document.getElementById("locationButton");
    if (locationButton) {
        locationButton.addEventListener("click", () => {
            if (!navigator.geolocation) {
                setText("weatherDescription", "Geolocation is not supported by your browser.");
                return;
            }
            setLoadingState(true);
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    await getWeatherByCoords(latitude, longitude, "Current Location", "", false);
                },
                () => {
                    setLoadingState(false);
                    setText("condition", "Location Denied");
                    setText("weatherDescription", "Location permission was denied. Please search manually.");
                }
            );
        });
    }

    renderRecentCities();
    searchCity(DEFAULT_CITY);
});