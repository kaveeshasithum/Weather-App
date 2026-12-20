// ==========================================================
// CONSTANTS & STATE
// ==========================================================
const RECENT_KEY = "atmosphere_pro_recent_cities_full_v1";
const FAVORITES_KEY = "atmosphere_pro_favorite_cities_full_v1";
const DEFAULT_CITY = "Colombo";

const SRI_LANKA_CENTER = [7.8731, 80.7718];
const SRI_LANKA_ZOOM = 7;

const SL_MAJOR_CITIES = [
    { name: "Colombo", lat: 6.9271, lon: 79.8612 },
    { name: "Kandy", lat: 7.2906, lon: 80.6337 },
    { name: "Galle", lat: 6.0535, lon: 80.2210 },
    { name: "Jaffna", lat: 9.6615, lon: 80.0255 },
    { name: "Nuwara Eliya", lat: 6.9497, lon: 80.7891 },
    { name: "Trincomalee", lat: 8.5874, lon: 81.2152 }
];

let currentUnit = "C"; // "C" or "F"
let lastWeatherPayload = null;
let leafletMap = null;
let activeMarker = null;

// ==========================================================
// WEATHER CODE MAPPING (DYNAMIC PICTURES & OVERLAY TINTS)
// ==========================================================
function getWeatherInfo(code) {
    if (code === 0) {
        return {
            condition: "Clear Sky",
            description: "Clear skies with bright sunshine and good visibility.",
            icon: "fa-sun",
            background: "sunny.jpg",
            overlay: "linear-gradient(180deg, rgba(28, 18, 4, 0.32), rgba(7, 15, 28, 0.86))"
        };
    }

    if (code === 1 || code === 2) {
        return {
            condition: "Partly Cloudy",
            description: "Scattered clouds with pleasant intervals of sunlight.",
            icon: "fa-cloud-sun",
            background: "cloudy.jpg",
            overlay: "linear-gradient(180deg, rgba(6, 24, 46, 0.42), rgba(5, 13, 25, 0.86))"
        };
    }

    if (code === 3) {
        return {
            condition: "Cloudy",
            description: "Overcast skies with dense cloud cover.",
            icon: "fa-cloud",
            background: "cloudy.jpg",
            overlay: "linear-gradient(180deg, rgba(15, 23, 42, 0.55), rgba(4, 10, 20, 0.90))"
        };
    }

    if ([45, 48].includes(code)) {
        return {
            condition: "Fog",
            description: "Reduced visibility due to mist or fog patches.",
            icon: "fa-smog",
            background: "cloudy.jpg",
            overlay: "linear-gradient(180deg, rgba(30, 41, 59, 0.55), rgba(6, 12, 22, 0.90))"
        };
    }

    if ([51, 53, 55, 56, 57].includes(code)) {
        return {
            condition: "Drizzle",
            description: "Light, intermittent drizzle across the area.",
            icon: "fa-cloud-rain",
            background: "rain.jpg",
            overlay: "linear-gradient(180deg, rgba(8, 35, 54, 0.45), rgba(4, 12, 24, 0.88))"
        };
    }

    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
        return {
            condition: "Rain",
            description: "Steady or showery rain expected; carry an umbrella.",
            icon: "fa-cloud-showers-heavy",
            background: "rain.jpg",
            overlay: "linear-gradient(180deg, rgba(4, 24, 42, 0.52), rgba(3, 9, 18, 0.90))"
        };
    }

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return {
            condition: "Snow",
            description: "Snowfall and cold wintry conditions.",
            icon: "fa-snowflake",
            background: "cloudy.jpg",
            overlay: "linear-gradient(180deg, rgba(15, 40, 65, 0.45), rgba(5, 13, 25, 0.86))"
        };
    }

    if ([95, 96, 99].includes(code)) {
        return {
            condition: "Thunderstorm",
            description: "Thunderstorms with heavy rain and gusty winds.",
            icon: "fa-cloud-bolt",
            background: "rain.jpg",
            overlay: "linear-gradient(180deg, rgba(18, 12, 42, 0.58), rgba(4, 8, 18, 0.92))"
        };
    }

    return {
        condition: "Unknown",
        description: "Weather details are currently unavailable.",
        icon: "fa-cloud",
        background: "cloudy.jpg",
        overlay: "linear-gradient(180deg, rgba(4, 15, 28, 0.48), rgba(4, 10, 20, 0.88))"
    };
}

// ==========================================================
// UNIT, AQI, SMART TIP & UI HELPERS
// ==========================================================
function formatTemp(tempC) {
    if (typeof tempC !== "number" || Number.isNaN(tempC)) return "--";
    if (currentUnit === "F") {
        return `${Math.round((tempC * 9) / 5 + 32)}°F`;
    }
    return `${Math.round(tempC)}°C`;
}

function formatSunTime(isoStr, timeZone) {
    if (!isoStr) return "--:--";
    const dateObj = new Date(isoStr);
    if (Number.isNaN(dateObj.getTime())) return isoStr.split("T")[1]?.slice(0, 5) || "--:--";
    return dateObj.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        ...(timeZone ? { timeZone } : {})
    });
}

function formatAqi(aqiVal) {
    if (typeof aqiVal !== "number" || Number.isNaN(aqiVal)) return "--";
    const rounded = Math.round(aqiVal);
    if (rounded <= 50) return `${rounded} (Good)`;
    if (rounded <= 100) return `${rounded} (Moderate)`;
    return `${rounded} (Fair)`;
}

function buildSmartTip(current, uvMax, rainMax) {
    const code = current.weather_code;
    const isDay = current.is_day === 1;

    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) || (rainMax ?? 0) >= 60) {
        return "Carry an umbrella or raincoat and allow extra travel time.";
    }
    if (isDay && typeof uvMax === "number" && uvMax >= 7) {
        return "High UV today — wear sunglasses, a hat, and sunscreen outdoors.";
    }
    if (current.temperature_2m >= 32) {
        return "Warm conditions — stay hydrated and seek shade during midday hours.";
    }
    if (current.temperature_2m <= 16) {
        return "Cooler temperatures — a light jacket or hoodie is recommended.";
    }
    if (!isDay) {
        return "Calm evening/night conditions — pleasant for a relaxed walk or indoor rest.";
    }
    return "Comfortable weather conditions for outdoor plans and commuting.";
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
            : '<i class="fa-solid fa-arrow-right"></i>';
    }

    if (locationButton) locationButton.disabled = isLoading;

    if (statusLabel) {
        statusLabel.innerHTML = isLoading
            ? '<i class="fa-solid fa-spinner fa-spin me-1"></i>Updating...'
            : '<i class="fa-solid fa-circle-dot me-1"></i>Live Weather';
    }
}

// ==========================================================
// STORAGE HELPERS (RECENT & FAVORITES)
// ==========================================================
function readList(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeList(key, list) {
    try {
        localStorage.setItem(key, JSON.stringify(list));
    } catch {}
}

function saveRecentCity(cityName) {
    const cleaned = cityName.trim();
    if (!cleaned) return;
    const existing = readList(RECENT_KEY).filter(
        (c) => c.toLowerCase() !== cleaned.toLowerCase()
    );
    writeList(RECENT_KEY, [cleaned, ...existing].slice(0, 6));
    renderRecentCities();
}

function toggleFavoriteCity(cityName) {
    const cleaned = cityName.trim();
    if (!cleaned) return;
    const favs = readList(FAVORITES_KEY);
    const exists = favs.some((c) => c.toLowerCase() === cleaned.toLowerCase());
    const updated = exists
        ? favs.filter((c) => c.toLowerCase() !== cleaned.toLowerCase())
        : [cleaned, ...favs].slice(0, 8);
    writeList(FAVORITES_KEY, updated);
    renderFavoriteCities();
    syncFavoriteButtonState();
}

function getActiveBaseCity() {
    if (!lastWeatherPayload?.city) return "";
    return lastWeatherPayload.city.split(",")[0].trim();
}

function syncFavoriteButtonState() {
    const btn = document.getElementById("favoriteToggleBtn");
    const icon = document.getElementById("favoriteHeartIcon");
    const label = document.getElementById("favoriteBtnText");
    if (!btn || !icon || !label) return;

    const baseCity = getActiveBaseCity();
    const isFav = readList(FAVORITES_KEY).some(
        (c) => c.toLowerCase() === baseCity.toLowerCase()
    );

    btn.classList.toggle("favorited", isFav);
    icon.className = isFav ? "fa-solid fa-heart me-1" : "fa-regular fa-heart me-1";
    label.textContent = isFav ? "Saved" : "Save Favorite";
}

function renderRecentCities() {
    const container = document.getElementById("recentSearchesContainer");
    const chipsEl = document.getElementById("recentChips");
    if (!container || !chipsEl) return;

    const cities = readList(RECENT_KEY);
    container.style.display = cities.length ? "flex" : "none";
    chipsEl.innerHTML = "";

    cities.forEach((city) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-btn";
        btn.textContent = city;
        btn.addEventListener("click", () => {
            const input = document.getElementById("cityInput");
            if (input) input.value = city;
            searchCity(city);
        });
        chipsEl.appendChild(btn);
    });
}

function renderFavoriteCities() {
    const container = document.getElementById("favoriteCitiesContainer");
    const chipsEl = document.getElementById("favoriteChips");
    if (!container || !chipsEl) return;

    const favs = readList(FAVORITES_KEY);
    container.style.display = favs.length ? "flex" : "none";
    chipsEl.innerHTML = "";

    favs.forEach((city) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-btn fav-chip";
        btn.innerHTML = `<i class="fa-solid fa-heart me-1"></i>${city}`;
        btn.addEventListener("click", () => {
            const input = document.getElementById("cityInput");
            if (input) input.value = city;
            searchCity(city);
        });
        chipsEl.appendChild(btn);
    });
}

function renderQuickSriLankaCities(activeName = "") {
    const box = document.getElementById("slQuickCities");
    if (!box) return;

    box.innerHTML = "";
    SL_MAJOR_CITIES.forEach((city) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isActive = activeName.toLowerCase().includes(city.name.toLowerCase());
        btn.className = `sl-city-btn${isActive ? " active-sl" : ""}`;
        btn.textContent = city.name;
        btn.addEventListener("click", () => {
            getWeatherByCoords(city.lat, city.lon, city.name, "Sri Lanka", true);
        });
        box.appendChild(btn);
    });
}

// ==========================================================
// SRI LANKA & WORLD INTERACTIVE MAP (LEAFLET)
// ==========================================================
function initWeatherMap() {
    const mapEl = document.getElementById("weatherMap");
    if (!mapEl || typeof L === "undefined" || leafletMap) return;

    leafletMap = L.map("weatherMap", {
        center: SRI_LANKA_CENTER,
        zoom: SRI_LANKA_ZOOM,
        zoomControl: true
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap"
    }).addTo(leafletMap);

    // Quick pins for major Sri Lankan cities
    SL_MAJOR_CITIES.forEach((city) => {
        const pin = L.circleMarker([city.lat, city.lon], {
            radius: 6,
            fillColor: "#00d2ff",
            color: "#ffffff",
            weight: 1.5,
            opacity: 1,
            fillOpacity: 0.92
        }).addTo(leafletMap);

        pin.bindTooltip(city.name, { direction: "top", offset: [0, -4] });
        pin.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            getWeatherByCoords(city.lat, city.lon, city.name, "Sri Lanka", true);
        });
    });

    // Click anywhere on the map to fetch weather for that location
    leafletMap.on("click", async (e) => {
        const { lat, lng } = e.latlng;
        const resolved = await reverseGeocodePlace(lat, lng);
        await getWeatherByCoords(lat, lng, resolved.name, resolved.country, false);
    });

    const resetBtn = document.getElementById("resetSriLankaBtn");
    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            leafletMap.setView(SRI_LANKA_CENTER, SRI_LANKA_ZOOM, { animate: true });
        });
    }

    renderQuickSriLankaCities(DEFAULT_CITY);
}

async function reverseGeocodePlace(lat, lon) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10`;
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const place =
                addr.city ||
                addr.town ||
                addr.municipality ||
                addr.county ||
                addr.state ||
                "Selected Area";
            const country = addr.country || "";
            return { name: place, country };
        }
    } catch {}
    return {
        name: `Location (${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)})`,
        country: ""
    };
}

function updateMapMarker(lat, lon, titleText, tempText) {
    if (!leafletMap || typeof L === "undefined") return;

    const coords = [Number(lat), Number(lon)];
    if (!activeMarker) {
        activeMarker = L.marker(coords).addTo(leafletMap);
    } else {
        activeMarker.setLatLng(coords);
    }

    activeMarker.bindPopup(
        `<div style="font-size:12px;line-height:1.4"><strong>${titleText}</strong><br><span style="color:#00d2ff;font-weight:600">${tempText}</span></div>`
    );
    leafletMap.flyTo(coords, Math.max(leafletMap.getZoom(), 8), { duration: 0.85 });
}

// ==========================================================
// GEOCODING, FORECAST & AIR QUALITY FETCHING
// ==========================================================
async function searchCity(city) {
    setLoadingState(true);

    try {
        const geoURL =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const geoResponse = await fetch(geoURL);
        if (!geoResponse.ok) throw new Error("City search failed. Please try again.");

        const geoData = await geoResponse.json();
        if (!geoData.results || geoData.results.length === 0) {
            throw new Error(`No city found matching "${city}".`);
        }

        const loc = geoData.results[0];
        const formattedCity = loc.admin1 ? `${loc.name}, ${loc.admin1}` : loc.name;

        await getWeatherByCoords(
            loc.latitude,
            loc.longitude,
            formattedCity,
            loc.country || "",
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

async function fetchAirQuality(latitude, longitude) {
    try {
        const aqURL =
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi`;
        const res = await fetch(aqURL);
        if (!res.ok) return null;
        const json = await res.json();
        return json?.current?.us_aqi ?? null;
    } catch {
        return null;
    }
}

async function getWeatherByCoords(latitude, longitude, city, country, saveHistory = false) {
    setLoadingState(true);

    try {
        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_gusts_10m,visibility,is_day` +
            `&hourly=temperature_2m,weather_code,precipitation_probability` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
            `&timezone=auto&wind_speed_unit=kmh&forecast_days=7`;

        const [response, usAqi] = await Promise.all([
            fetch(weatherURL),
            fetchAirQuality(latitude, longitude)
        ]);

        if (!response.ok) throw new Error("Unable to fetch weather forecast data.");

        const data = await response.json();
        lastWeatherPayload = { data, city, country, latitude, longitude, usAqi };

        renderWeather();
        syncFavoriteButtonState();
        renderQuickSriLankaCities(city);

        const fullLabel = country ? `${city}, ${country}` : city;
        updateMapMarker(latitude, longitude, fullLabel, formatTemp(data.current.temperature_2m));

        if (saveHistory) {
            saveRecentCity(city.split(",")[0]);
        }
    } catch (error) {
        console.error(error);
        setText("condition", "Unable to Load");
        setText("weatherDescription", "Weather data could not be loaded. Please check your connection.");
    } finally {
        setLoadingState(false);
    }
}

// ==========================================================
// RENDERING
// ==========================================================
function renderWeather() {
    if (!lastWeatherPayload) return;

    const { data, city, country, latitude, longitude, usAqi } = lastWeatherPayload;
    const current = data.current;
    const daily = data.daily;
    const weather = getWeatherInfo(current.weather_code);
    const fullCity = country ? `${city}, ${country}` : city;

    setText("cityName", fullCity);
    setText("temperature", formatTemp(current.temperature_2m));
    setText("condition", weather.condition);
    setText("feelsLike", formatTemp(current.apparent_temperature));
    setText("dewPoint", formatTemp(current.dew_point_2m));
    setText("humidity", `${current.relative_humidity_2m}%`);
    setText("windSpeed", `${current.wind_speed_10m} km/h`);
    setText("windGusts", typeof current.wind_gusts_10m === "number" ? `${current.wind_gusts_10m} km/h` : "--");
    setText("pressure", `${Math.round(current.pressure_msl)} hPa`);
    setText("precipitation", `${current.precipitation ?? 0} mm`);
    setText("visibility", typeof current.visibility === "number" ? `${(current.visibility / 1000).toFixed(1)} km` : "--");
    setText("airQuality", formatAqi(usAqi));
    setText("weatherDescription", weather.description);
    setText("coordsLabel", `${Number(latitude).toFixed(2)}°, ${Number(longitude).toFixed(2)}°`);

    const uvMax = daily?.uv_index_max?.[0];
    const rainMax = daily?.precipitation_probability_max?.[0];
    setText("uvIndex", typeof uvMax === "number" ? uvMax.toFixed(1) : "--");
    setText("sunriseTime", formatSunTime(daily?.sunrise?.[0], data.timezone));
    setText("sunsetTime", formatSunTime(daily?.sunset?.[0], data.timezone));

    const tipEl = document.getElementById("smartTip");
    if (tipEl) {
        tipEl.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles mt-1"></i><span>${buildSmartTip(current, uvMax, rainMax)}</span>`;
    }

    const mainIcon = document.getElementById("mainIcon");
    if (mainIcon) {
        mainIcon.className = `fa-solid ${weather.icon} main-weather-icon`;
    }

    const now = new Date();
    setText(
        "localTime",
        now.toLocaleString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
            weekday: "short",
            ...(data.timezone ? { timeZone: data.timezone } : {})
        })
    );

    const bgEl = document.getElementById("weatherBackground");
    if (bgEl) {
        bgEl.style.backgroundImage = `${weather.overlay}, url("${weather.background}")`;
    }

    // Sync whole-page background atmosphere with current weather condition
    let bodyTheme = "cloudy";
    if (current.weather_code === 0) {
        bodyTheme = "sunny";
    } else if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(current.weather_code)) {
        bodyTheme = "rain";
    }
    document.body.dataset.weatherTheme = bodyTheme;

    renderHourlyForecast(data.hourly, current.time);
    renderDailyForecast(daily);
}

function renderHourlyForecast(hourly, currentTimeStr) {
    const container = document.getElementById("hourlyList");
    if (!container) return;

    if (!hourly || !Array.isArray(hourly.time)) {
        container.innerHTML = '<div class="text-secondary small">Hourly forecast unavailable.</div>';
        drawTempChart([], []);
        return;
    }

    const startIdx = Math.max(0, hourly.time.findIndex((t) => t >= currentTimeStr));
    const endIdx = Math.min(hourly.time.length, startIdx + 8);

    const items = [];
    const labels = [];
    const tempsC = [];

    for (let i = startIdx; i < endIdx; i++) {
        const timeStr = hourly.time[i].split("T")[1]?.slice(0, 5) || "--:--";
        const rawTempC = hourly.temperature_2m[i];
        const info = getWeatherInfo(hourly.weather_code[i]);
        const pop = hourly.precipitation_probability?.[i] ?? 0;

        labels.push(timeStr);
        tempsC.push(rawTempC);

        items.push(`
            <div class="hourly-item">
                <div class="hourly-time">${timeStr}</div>
                <i class="fa-solid ${info.icon} hourly-icon"></i>
                <div class="hourly-temp">${formatTemp(rawTempC)}</div>
                <div class="hourly-pop"><i class="fa-solid fa-droplet me-1"></i>${pop}%</div>
            </div>
        `);
    }

    container.innerHTML = items.join("");
    drawTempChart(labels, tempsC);
}

function drawTempChart(labels, tempsC) {
    const canvas = document.getElementById("tempChart");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const width = canvas.parentElement.clientWidth - 24;
    const height = 95;
    canvas.width = Math.max(260, width);
    canvas.height = height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!tempsC || tempsC.length < 2) return;

    const values = tempsC.map((t) => (currentUnit === "F" ? (t * 9) / 5 + 32 : t));
    const minVal = Math.min(...values) - 1.5;
    const maxVal = Math.max(...values) + 1.5;
    const span = Math.max(1, maxVal - minVal);

    const padX = 28;
    const padTop = 20;
    const padBottom = 14;
    const plotW = canvas.width - padX * 2;
    const plotH = height - padTop - padBottom;

    const points = values.map((val, idx) => {
        const x = padX + (idx / (values.length - 1)) * plotW;
        const y = padTop + (1 - (val - minVal) / span) * plotH;
        return { x, y, val };
    });

    const grad = ctx.createLinearGradient(0, padTop, 0, height);
    grad.addColorStop(0, "rgba(0, 210, 255, 0.32)");
    grad.addColorStop(1, "rgba(0, 210, 255, 0.0)");

    ctx.beginPath();
    ctx.moveTo(points[0].x, height - padBottom);
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, height - padBottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = "#00d2ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = "600 11px Poppins, sans-serif";
    ctx.textAlign = "center";

    points.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#00d2ff";
        ctx.stroke();

        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(`${Math.round(p.val)}°`, p.x, p.y - 7);
    });
}

function renderDailyForecast(daily) {
    const container = document.getElementById("dailyList");
    if (!container) return;

    if (!daily || !Array.isArray(daily.time)) {
        container.innerHTML = '<div class="text-secondary small">7-day forecast unavailable.</div>';
        return;
    }

    const rows = daily.time.map((dateStr, idx) => {
        const dateObj = new Date(`${dateStr}T12:00:00`);
        const dayLabel = idx === 0
            ? "Today"
            : dateObj.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

        const info = getWeatherInfo(daily.weather_code[idx]);
        const highStr = formatTemp(daily.temperature_2m_max[idx]);
        const lowStr = formatTemp(daily.temperature_2m_min[idx]);
        const rainMax = daily.precipitation_probability_max?.[idx] ?? 0;

        return `
            <div class="daily-row">
                <div class="daily-day">${dayLabel}</div>
                <i class="fa-solid ${info.icon} daily-icon"></i>
                <div class="daily-cond">${info.condition} &bull; ${rainMax}% rain</div>
                <div class="daily-temps">
                    <span>${highStr}</span>
                    <span class="daily-low">${lowStr}</span>
                </div>
            </div>
        `;
    });

    container.innerHTML = rows.join("");
}

// ==========================================================
// EVENT LISTENERS & INITIALIZATION
// ==========================================================
document.addEventListener("DOMContentLoaded", () => {
    initWeatherMap();

    const searchForm = document.getElementById("searchForm");
    if (searchForm) {
        searchForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const cityInput = document.getElementById("cityInput");
            const city = cityInput ? cityInput.value.trim() : "";
            if (!city) return;
            searchCity(city);
        });
    }

    const favBtn = document.getElementById("favoriteToggleBtn");
    if (favBtn) {
        favBtn.addEventListener("click", () => {
            const baseCity = getActiveBaseCity();
            if (baseCity) toggleFavoriteCity(baseCity);
        });
    }

    document.querySelectorAll(".unit-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const unit = btn.dataset.unit;
            if (!unit || unit === currentUnit) return;
            currentUnit = unit;
            document.querySelectorAll(".unit-btn").forEach((b) => {
                b.classList.toggle("active", b.dataset.unit === currentUnit);
            });
            renderWeather();
            if (lastWeatherPayload) {
                const { city, country, latitude, longitude, data } = lastWeatherPayload;
                const fullLabel = country ? `${city}, ${country}` : city;
                updateMapMarker(latitude, longitude, fullLabel, formatTemp(data.current.temperature_2m));
            }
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
                    setText("weatherDescription", "Location permission denied. Search for a city manually.");
                }
            );
        });
    }

    window.addEventListener("resize", () => {
        if (leafletMap) leafletMap.invalidateSize();
        if (lastWeatherPayload?.data?.hourly) {
            renderHourlyForecast(lastWeatherPayload.data.hourly, lastWeatherPayload.data.current.time);
        }
    });

    renderFavoriteCities();
    renderRecentCities();
    searchCity(DEFAULT_CITY);
});